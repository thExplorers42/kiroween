/**
 * The nights on this phone: one store for the whole app, opened once, with the recovery of any
 * recording that was cut off (reload, closed tab) done before the first list is read.
 */
import { useEffect, useState } from 'preact/hooks';
import { openLocalStore, type LocalStore } from '@bsk/engine';
import type { Tape } from '../app';
import { activeRecording, recoverAbandoned } from './session';

let store: LocalStore | null = null;
let ready: Promise<LocalStore> | null = null;
/** Nights finished from a checkpoint on this visit (shown once on the first screen). */
let recovered: Tape[] = [];
let version = 0;
const listeners = new Set<() => void>();
const emit = () => { version++; listeners.forEach((f) => f()); };

export function openStore(): Promise<LocalStore> {
  ready ??= openLocalStore('night-watch').then(async (s) => {
    store = s;
    recovered = await recoverAbandoned(s).catch(() => []);
    emit();
    return s;
  });
  return ready;
}

/** Call after saving or deleting a night so every list refreshes. */
export function nightsChanged(): void { emit(); }

export function useStore(): LocalStore | null {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    // The store may have opened between the first render and this effect: re-render once it is ready.
    let alive = true;
    void openStore().then(() => { if (alive) f(); });
    return () => { alive = false; listeners.delete(f); };
  }, []);
  return store;
}

/** Finished nights, newest first. null while loading. */
export function useNights(): Tape[] | null {
  const s = useStore();
  const [nights, setNights] = useState<Tape[] | null>(null);
  useEffect(() => {
    if (!s) return;
    let alive = true;
    s.listSessions<Tape['summary']>('night-watch')
      .then((all) => {
        const live = activeRecording()?.snap.id;
        if (alive) setNights((all as Tape[]).filter((t) => t.id !== live && t.summary.status !== 'recording' && !t.summary.sample));
      })
      .catch(() => alive && setNights([]));
    return () => { alive = false; };
  }, [s, version]);
  return nights;
}

export function takeRecovered(): Tape[] { const r = recovered; recovered = []; return r; }
export function peekRecovered(): Tape[] { return recovered; }

/** One night by id; 'sample' is the bundled example night. */
export async function loadNight(id: string): Promise<Tape | null> {
  if (id === 'sample') return (await import('../sample/sample')).sampleNight().tape;
  const s = await openStore();
  const t = await s.getSession<Tape['summary']>(id).catch(() => undefined);
  return (t as Tape | undefined) ?? null;
}

export async function deleteNight(id: string): Promise<void> {
  const s = await openStore();
  await s.deleteSession(id).catch(() => undefined);
  await s.deleteBlobs(`${id}/`).catch(() => undefined);
  emit();
}

export async function deleteEverything(): Promise<void> {
  const s = await openStore();
  await s.clear().catch(() => undefined);
  try { localStorage.removeItem('night-watch.screening'); } catch { /* storage blocked */ }
  emit();
}
