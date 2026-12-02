import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { LocalStore, StoredSession } from '@bsk/engine';
import type { TapeSummary } from './app';

export type Tape = StoredSession<TapeSummary>;
export type Screen =
  | { name: 'home' }
  | { name: 'history' }
  | { name: 'setup' }
  | { name: 'watch'; mode: 'live' | 'demo' }
  | { name: 'tape'; tape: Tape }
  | { name: 'printout'; tape: Tape; flip?: boolean }
  | { name: 'screening'; back: Screen }
  | { name: 'about' };
export type Go = (s: Screen) => void;

export function reducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function useClock(): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  return now;
}

export function Bar({ left, title, right }: { left?: ComponentChildren; title?: ComponentChildren; right?: ComponentChildren }) {
  return (
    <header class="bar">
      <div>{left}</div>
      <span class="bar__title">{title}</span>
      <div>{right}</div>
    </header>
  );
}

export function BackLink({ onClick, children = 'Back' }: { onClick(): void; children?: ComponentChildren }) {
  return <button class="link back" onClick={onClick}><span aria-hidden="true">←</span>{children}</button>;
}

export function Mark() {
  // The app mark: an IR lens with its LED ring.
  return (
    <svg class="brand__mark" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.5" />
      <circle cx="12" cy="12" r="4.5" fill="currentColor" />
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <circle key={a} cx={12 + 7.5 * Math.cos((a * Math.PI) / 180)} cy={12 + 7.5 * Math.sin((a * Math.PI) / 180)} r="1" fill="#c2352b" />
      ))}
    </svg>
  );
}

export function PlayIcon({ playing }: { playing: boolean }) {
  return playing
    ? <svg viewBox="0 0 14 14" aria-hidden="true"><rect x="2" y="2" width="10" height="10" rx="1" /></svg>
    : <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M3 1.5v11l9.5-5.5z" /></svg>;
}

export interface ClipPlayer { playing: string | null; error: string | null; toggle(key: string): void; stop(): void }

/** Plays one stored WAV clip at a time. Missing clips report inline, never with alert(). */
export function useClipPlayer(store: LocalStore | null): ClipPlayer {
  const [playing, setPlaying] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const stop = () => {
    audio.current?.pause();
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null; setPlaying(null);
  };
  useEffect(() => stop, []);
  return {
    playing, error, stop,
    async toggle(key) {
      if (playing === key) { stop(); return; }
      stop(); setError(null);
      const blob = await store?.getBlob(key).catch(() => undefined);
      if (!blob) { setError('This clip is no longer on this device.'); return; }
      url.current = URL.createObjectURL(blob);
      audio.current ??= new Audio();
      audio.current.src = url.current;
      audio.current.onended = () => stop();
      setPlaying(key);
      await audio.current.play().catch(() => { stop(); setError('The clip could not play in this browser.'); });
    },
  };
}

/** Announces short status changes once (one polite live region for the whole app). */
let announceEl: HTMLElement | null = null;
export function announce(text: string): void {
  announceEl ??= document.getElementById('announce');
  if (!announceEl) return;
  announceEl.textContent = '';
  setTimeout(() => { if (announceEl) announceEl.textContent = text; }, 60);
}

export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
