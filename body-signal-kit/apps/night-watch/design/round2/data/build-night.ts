/**
 * Round 2 design data: builds a 7 h 12 m synthetic night with the real NightSynth and
 * NightDetector and writes night.json, night-data.js and clip-0312.wav next to this file.
 * Run from apps/night-watch:
 *   ../../node_modules/.bin/vite-node --root . design/round2/data/build-night.ts
 */
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NightSynth, fft, hann, scriptDuration, type NightSegment } from '@bsk/engine';
import { NightDetector, summarise, type NightEvent, type PauseEvent } from '../../../src/detector';

const OUT = dirname(fileURLToPath(import.meta.url));
const FS = 8000;
const HOP = 800;
const T0 = 23 * 3600 + 12 * 60; // 23:12:00 in seconds of the day
const r = (x: number, d: number) => { const m = 10 ** d; return Math.round(x * m) / m; };
const clockOf = (t: number) => {
  const s = Math.floor(T0 + t + 1e-6) % 86400;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
};
/** Clock "HH:MM[:SS]" to night seconds (night time 0 = 23:12:00, crossing midnight). */
const nt = (hhmmss: string) => {
  const [h, m, s = 0] = hhmmss.split(':').map(Number);
  let d = h * 3600 + m * 60 + s - T0;
  if (d < 0) d += 86400;
  return d;
};

// ---------- script builder: durations are computed from clock targets ----------
class Script {
  segs: NightSegment[] = [];
  cur = 0;
  /** Add a segment of kind running up to the clock target. */
  until(kind: 'breathing' | 'snoring', clock: string, loud: number) {
    const dur = r(nt(clock) - this.cur, 3);
    if (dur <= 0) throw new Error(`target ${clock} is behind cursor ${this.cur}`);
    this.segs.push({ kind, dur, loud }); this.cur = r(this.cur + dur, 3);
  }
  add(kind: 'rustle' | 'quiet' | 'pause', dur: number) { this.segs.push({ kind, dur }); this.cur = r(this.cur + dur, 3); }
  /** A pause followed by a gasp. Returns the truth start of the pause. */
  pauseGasp(dur: number) { const s = this.cur; this.add('pause', dur); this.segs.push({ kind: 'gasp' }); this.cur = r(this.cur + 1.2, 3); return s; }
}

// Nudge (seconds) for where the 40 s quiet stretch starts (still "around 02:05"). The synth freezes its
// breath phase during quiet, so this picks a phase where the snoring ends cleanly before the key pause.
const SHIFT = Number(process.env.NW_SHIFT ?? -1);
const clockPlus = (c: string, d: number) => { const s = nt(c) + d + T0; const p = (n: number) => String(n).padStart(2, '0'); const x = s % 86400; return `${p(Math.floor(x / 3600))}:${p(Math.floor((x % 3600) / 60))}:${p(x % 60)}`; };

const S = new Script();
S.until('breathing', '23:25:00', 0.7); S.add('rustle', 3);
S.until('breathing', '00:20:00', 0.7);
S.until('snoring', '01:04:10', 0.8);
const p1 = S.pauseGasp(18);
S.until('snoring', '01:30:00', 0.9);
S.add('rustle', 3);
S.until('breathing', clockPlus('02:04:40', SHIFT), 0.7); S.add('quiet', 40); S.until('breathing', '02:40:00', 0.7);
S.until('snoring', '02:53:00', 0.8); S.until('snoring', '03:03:00', 1.0); S.until('snoring', '03:12:02', 1.1);
const keyStart = S.pauseGasp(27);
if (keyStart !== 14402) throw new Error(`key pause truth start ${keyStart} != 14402`);
S.until('snoring', '03:23:20', 1.1);
const p3 = S.pauseGasp(21);
S.until('snoring', '03:50:00', 1.0);
S.add('rustle', 2);
S.until('breathing', '04:50:00', 0.7);
S.until('snoring', '05:02:00', 0.9);
const p4 = S.pauseGasp(14);
S.until('snoring', '05:15:00', 0.8);
S.add('rustle', 2);
S.until('breathing', '06:24:00', 0.7);
const script = S.segs;
const DURATION = 25920;
if (Math.abs(scriptDuration(script) - DURATION) > 1e-6) throw new Error(`script is ${scriptDuration(script)} s`);
const truthPauses = [p1, keyStart, p3, p4];

// ---------- band helpers (256-point FFT, 31.25 Hz bins) ----------
function bandEdges(n: number, lo = 60, hi = 4000): number[] {
  return Array.from({ length: n + 1 }, (_, i) => r(lo * (hi / lo) ** (i / n), 1));
}
/** Bins whose centre falls in each band; bands narrower than a bin use the nearest bin. */
function bandBins(edges: number[], size: number): number[][] {
  const binHz = FS / size;
  return edges.slice(0, -1).map((lo, i) => {
    const hi = edges[i + 1];
    const bins: number[] = [];
    for (let k = 1; k <= size / 2; k++) if (k * binHz >= lo && k * binHz < hi) bins.push(k);
    if (!bins.length) bins.push(Math.min(size / 2, Math.max(1, Math.round(Math.sqrt(lo * hi) / binHz))));
    return bins;
  });
}
const W256 = hann(256);
const re = new Float64Array(256), im = new Float64Array(256);
function framePower(buf: ArrayLike<number>, off: number, out: Float64Array) {
  for (let i = 0; i < 256; i++) { re[i] = (off + i < buf.length ? buf[off + i] : 0) * W256[i]; im[i] = 0; }
  fft(re, im);
  for (let k = 0; k <= 128; k++) out[k] = re[k] * re[k] + im[k] * im[k];
}
function bandPower(pw: Float64Array, bins: number[][], out: Float64Array) {
  for (let b = 0; b < bins.length; b++) { let s = 0; for (const k of bins[b]) s += pw[k]; out[b] = s / bins[b].length; }
}
const toDb = (p: number) => r(10 * Math.log10(p + 1e-12), 1);

// ---------- run one script through synth + detector ----------
const t0 = Date.now();
const specEdges = bandEdges(32);
const specBins = bandBins(specEdges, 256);
const nCols = DURATION / 30;
const specSum = Array.from({ length: nCols }, () => new Float64Array(32));
const specCnt = new Int32Array(nCols);
const waveN = DURATION / 5;
const wavePeak = new Float64Array(waveN), waveSq = new Float64Array(waveN);
const CLIP_START = 14402 - 10, CLIP_END = 14402 + 27 + 1.2 + 6;
const clipI0 = CLIP_START * FS, clipI1 = Math.round(CLIP_END * FS);
const clipSamples = new Float32Array(clipI1 - clipI0);

const level: [number, number][] = [];
const det = new NightDetector({ sampleRate: FS });
const synth = new NightSynth(script, { seed: 1031 });
const frame = new Float32Array(256); let fill = 0, frameStart = 0;
const pw = new Float64Array(129), bp = new Float64Array(32);
let winStart = 0, winMax = 0, lastT = 0, idx = 0;
while (!synth.done) {
  const t = synth.time;
  const block = synth.next(HOP);
  if (!block.length) break;
  const state = det.push(t, block);
  lastT = t + block.length / FS;
  winMax = Math.max(winMax, state.db - state.floor);
  if (t - winStart >= 10) { level.push([Math.round(winStart), Math.round(Math.max(0, winMax))]); winStart = t; winMax = 0; }
  for (let i = 0; i < block.length; i++, idx++) {
    const x = block[i];
    const w = Math.min(waveN - 1, Math.floor(idx / (5 * FS)));
    const a = Math.abs(x);
    if (a > wavePeak[w]) wavePeak[w] = a;
    waveSq[w] += x * x;
    if (idx >= clipI0 && idx < clipI1) clipSamples[idx - clipI0] = x;
    frame[fill++] = x;
    if (fill === 256) {
      const col = Math.min(nCols - 1, Math.floor(frameStart / (30 * FS)));
      framePower(frame, 0, pw); bandPower(pw, specBins, bp);
      for (let b = 0; b < 32; b++) specSum[col][b] += bp[b];
      specCnt[col]++;
      fill = 0; frameStart = idx + 1;
    }
  }
}
det.finish();
// The synth can run a few samples past the script end (float rounding); allow 10 ms.
if (Math.abs(lastT - DURATION) > 0.01) throw new Error(`streamed ${lastT} s`);

const summary = summarise(det.log, lastT);
const events = det.log.map((e) => ({ ...e, clock: clockOf(e.start) }));
const pauseEvents = det.log.filter((e): e is PauseEvent => e.kind === 'pause');
const pausesOut = pauseEvents.map((e) => ({ ...e, clock: clockOf(e.start) }));
const key = pauseEvents.find((p) => Math.abs(p.start - 14402) < 2);
if (!key || Math.abs(key.duration - 27) > 0.5) {
  console.log('Near key:', det.log.filter((e) => e.end > 14340 && e.start < 14450).map((e) => `${e.kind} ${e.start.toFixed(1)}-${e.end.toFixed(1)} ${'peakExcess' in e ? e.peakExcess : ''}`).join('\n'));
  throw new Error(`03:12 pause not detected at 27 s +/- 0.5 (got ${key ? key.duration : 'none'}); adjust the script`);
}

const wave = {
  step: 5,
  peak: Array.from(wavePeak, (v) => r(v, 4)),
  rms: Array.from(waveSq, (v) => r(Math.sqrt(v / (5 * FS)), 4)),
};
const spec = {
  step: 30,
  bands: specEdges,
  db: specSum.map((s, c) => Array.from(s, (v) => toDb(v / Math.max(1, specCnt[c])))),
};

// ---------- clip ----------
const CH = 160; // 20 ms
const clipFrames = Math.floor(clipSamples.length / CH);
const cPeak: number[] = [], cRms: number[] = [];
for (let f = 0; f < clipFrames; f++) {
  let pk = 0, sq = 0;
  for (let i = f * CH; i < (f + 1) * CH; i++) { const a = Math.abs(clipSamples[i]); if (a > pk) pk = a; sq += a * a; }
  cPeak.push(r(pk, 4)); cRms.push(r(Math.sqrt(sq / CH), 4));
}
const clipEdges = bandEdges(48);
const clipBins = bandBins(clipEdges, 256);
const cdb: number[][] = [];
const cbp = new Float64Array(48);
for (let f = 0; f * CH + 256 <= clipSamples.length; f++) {
  framePower(clipSamples, f * CH, pw); bandPower(pw, clipBins, cbp);
  cdb.push(Array.from(cbp, toDb));
}
let clipPeak = 0; for (const x of clipSamples) clipPeak = Math.max(clipPeak, Math.abs(x));
const targetPeak = 10 ** (-3 / 20);
const gain = targetPeak / clipPeak;
const pcm = Buffer.alloc(44 + clipSamples.length * 2);
pcm.write('RIFF', 0); pcm.writeUInt32LE(36 + clipSamples.length * 2, 4); pcm.write('WAVE', 8);
pcm.write('fmt ', 12); pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22);
pcm.writeUInt32LE(FS, 24); pcm.writeUInt32LE(FS * 2, 28); pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34);
pcm.write('data', 36); pcm.writeUInt32LE(clipSamples.length * 2, 40);
for (let i = 0; i < clipSamples.length; i++) pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(clipSamples[i] * gain * 32767))), 44 + i * 2);
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'clip-0312.wav'), pcm);

const clip = {
  start: CLIP_START, end: r(CLIP_END, 1), clockStart: clockOf(CLIP_START), step: 0.02,
  peak: cPeak, rms: cRms,
  spec: { step: 0.02, bands: clipEdges, db: cdb },
  wav: 'clip-0312.wav', gain: r(gain, 4),
  pause: { start: r(key.start - CLIP_START, 1), end: r(key.end - CLIP_START, 1), duration: key.duration },
};

// ---------- hourly ----------
const hourly = [] as { label: string; snores: number; snoreMinutes: number; pauses: number }[];
for (let h = 0; h < 8; h++) {
  const hr = (23 + h) % 24;
  const inHour = (t: number) => Math.floor((T0 + t) / 3600) % 24 === hr;
  const snores = det.log.filter((e) => e.kind === 'snore' && inHour(e.start));
  const perMin = new Map<number, number>();
  for (const s of snores) { const m = Math.floor(s.start / 60); perMin.set(m, (perMin.get(m) ?? 0) + 1); }
  hourly.push({
    label: `${String(hr).padStart(2, '0')}:00`,
    snores: snores.length,
    snoreMinutes: [...perMin.values()].filter((n) => n >= 2).length,
    pauses: pauseEvents.filter((p) => inHour(p.start)).length,
  });
}

// ---------- prior nights ----------
const priors = [
  { date: '2026-11-25', weekday: 'Wed', seed: 2001, lens: [14, 20, 12, 24, 18] },
  { date: '2026-11-26', weekday: 'Thu', seed: 2002, lens: [16, 22, 13, 19, 24, 15] },
  { date: '2026-11-27', weekday: 'Fri', seed: 2003, lens: [12, 17, 21, 15] },
  { date: '2026-11-28', weekday: 'Sat', seed: 2004, lens: [18, 24, 14, 16, 22, 12] },
  { date: '2026-11-29', weekday: 'Sun', seed: 2005, lens: [15, 19, 13, 23, 20] },
  { date: '2026-11-30', weekday: 'Mon', seed: 2006, lens: [21, 12, 17, 14] },
];
const history: { date: string; weekday: string; pauses: number; longestPause: number }[] = [];
for (const n of priors) {
  const sc: NightSegment[] = [{ kind: 'breathing', dur: 60, loud: 0.7 }];
  n.lens.forEach((len, i) => {
    sc.push({ kind: 'snoring', dur: 70 + (i % 3) * 10, loud: 0.8 + (i % 3) * 0.1 });
    sc.push({ kind: 'pause', dur: len }, { kind: 'gasp' });
  });
  sc.push({ kind: 'snoring', dur: 70, loud: 0.9 }, { kind: 'rustle', dur: 2 }, { kind: 'breathing', dur: 30, loud: 0.7 });
  const sy = new NightSynth(sc, { seed: n.seed });
  const d = new NightDetector({ sampleRate: FS });
  while (!sy.done) { const t = sy.time; const b = sy.next(HOP); if (!b.length) break; d.push(t, b); }
  d.finish();
  const ps = d.log.filter((e): e is PauseEvent => e.kind === 'pause');
  history.push({ date: n.date, weekday: n.weekday, pauses: ps.length, longestPause: ps.reduce((m, p) => Math.max(m, p.duration), 0) });
}
history.push({ date: '2026-12-01', weekday: 'Tue', pauses: summary.pauses, longestPause: summary.longestPause });

// ---------- output ----------
const data = {
  clockStart: '2026-12-01T23:12:00', duration: DURATION, summary,
  events, pauses: pausesOut, level, wave, spec, clip, hourly, history,
};
const json = JSON.stringify(data);
writeFileSync(join(OUT, 'night.json'), json);
writeFileSync(join(OUT, 'night-data.js'), `window.NIGHT = ${json};`);

// ---------- report ----------
const kb = (f: string) => `${(statSync(join(OUT, f)).size / 1024).toFixed(0)} KB`;
const secs = (Date.now() - t0) / 1000;
console.log(`Night Watch round 2 data built in ${secs.toFixed(1)} s`);
console.log(`Script: ${script.length} segments, ${DURATION} s, truth pauses at ${truthPauses.map((p) => `${clockOf(p)} (${p} s)`).join(', ')}`);
console.log(`Detected pauses (${pauseEvents.length}):`);
for (const p of pauseEvents) console.log(`  ${clockOf(p.start)}  start ${p.start.toFixed(1)} s  ${p.duration} s  interval ${p.breathInterval} s`);
console.log(`Snore events: ${summary.snoreEvents}, snore minutes: ${summary.snoreMinutes}, loudest snore: ${summary.loudestSnore} dB, pauses/h: ${summary.pausesPerHour}`);
console.log(`Hourly: ${hourly.map((h) => `${h.label} s${h.snores}/m${h.snoreMinutes}/p${h.pauses}`).join('  ')}`);
console.log(`History: ${history.map((h) => `${h.weekday} ${h.pauses}/${h.longestPause}s`).join('  ')}`);
console.log(`Clip: ${clip.clockStart}, ${clip.start}-${clip.end} s, pause ${clip.pause.start}-${clip.pause.end} s (${clip.pause.duration} s), gain ${clip.gain}, ${cPeak.length} peak frames, ${cdb.length} spec frames`);
console.log(`Files: night.json ${kb('night.json')}, night-data.js ${kb('night-data.js')}, clip-0312.wav ${kb('clip-0312.wav')}`);
