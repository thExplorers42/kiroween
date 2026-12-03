import { encodeWav, NightSynth, type LocalStore, type NightSegment } from '@bsk/engine';
import type { LoggedEvent, Tape } from '../app';
import type { Spec, Wave } from '../draw/nightDraw';
import { clipVisual, parseWav } from './series';

/** A clip ready to play and draw: audio URL plus its waveform and spectrogram. */
export interface ClipMedia {
  key: string;
  url: string;
  /** Night-timeline span of the clip. */
  start: number;
  end: number;
  wave: Wave;
  spec: Spec;
  /** The quiet stretch inside the clip, clip-relative seconds (pauses only). */
  pause?: { start: number; end: number; duration: number };
}

const cache = new Map<string, ClipMedia>();
const OWNED = new Set<string>();

function remember(m: ClipMedia): ClipMedia {
  cache.set(m.key, m);
  while (cache.size > 12) {
    const [k, old] = cache.entries().next().value as [string, ClipMedia];
    cache.delete(k);
    if (OWNED.has(old.url)) { URL.revokeObjectURL(old.url); OWNED.delete(old.url); }
  }
  return m;
}

function own(blob: Blob): string { const u = URL.createObjectURL(blob); OWNED.add(u); return u; }

function pauseIn(entry: LoggedEvent, start: number): ClipMedia['pause'] {
  const e = entry.event;
  return e.kind === 'pause' ? { start: e.start - start, end: e.end - start, duration: e.duration } : undefined;
}

/** Throws Error('missing') when the clip is no longer on this device. */
export async function loadClip(tape: Tape, entry: LoggedEvent, store: LocalStore | null): Promise<ClipMedia> {
  const key = entry.clipKey;
  if (!key) throw new Error('missing');
  const hit = cache.get(key);
  if (hit) return hit;
  if (tape.summary.sample) return remember(await sampleClip(entry));
  const blob = await store?.getBlob(key).catch(() => undefined);
  if (!blob) throw new Error('missing');
  const { samples, sampleRate } = parseWav(await blob.arrayBuffer());
  const vis = clipVisual(samples, sampleRate);
  const e = entry.event;
  const start = entry.clipStart ?? Math.max(0, e.kind === 'pause' ? e.start - 8 : e.start - 1.5);
  return remember({ key, url: own(blob), start, end: start + samples.length / sampleRate, ...vis, pause: pauseIn(entry, start) });
}

/** Sample clips: the 03:12 clip ships as audio; the rest are made by the same synth on demand. */
async function sampleClip(entry: LoggedEvent): Promise<ClipMedia> {
  const key = entry.clipKey!;
  if (key === 'sample/key') {
    const { sampleNight } = await import('../sample/sample');
    const k = sampleNight().keyClip;
    return { key, url: k.url, start: k.start, end: k.end, wave: k.wave, spec: k.spec, pause: k.pause };
  }
  const e = entry.event;
  const start = entry.clipStart ?? e.start;
  const end = entry.clipEnd ?? e.end;
  let script: NightSegment[];
  if (e.kind === 'pause') script = [{ kind: 'snoring', dur: e.start - start, loud: 1 }, { kind: 'pause', dur: e.duration }, { kind: 'gasp' }, { kind: 'snoring', dur: 3, loud: 1 }];
  else if (e.kind === 'snore') script = [{ kind: 'snoring', dur: end - start, loud: 0.9 }];
  else script = [{ kind: 'breathing', dur: e.start - start, loud: 0.7 }, { kind: 'rustle', dur: e.end - e.start }, { kind: 'breathing', dur: 1.5, loud: 0.7 }];
  const synth = new NightSynth(script, { seed: 1000 + Math.round(e.start) });
  const samples = synth.next(Math.ceil(synth.duration * synth.sampleRate));
  const vis = clipVisual(samples, synth.sampleRate);
  return { key, url: own(encodeWav(samples, synth.sampleRate)), start, end: start + samples.length / synth.sampleRate, ...vis, pause: pauseIn(entry, start) };
}
