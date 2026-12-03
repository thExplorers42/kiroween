// Packs the Round 2 sample night (design/round2/data/night.json, made by build-night.ts from the
// real NightSynth + NightDetector) into a compact module the app lazy-loads: src/sample/night-sample.json.
// Light: it only reshapes numbers. Run from apps/night-watch: node scripts/build-sample.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const N = JSON.parse(readFileSync('design/round2/data/night.json', 'utf8'));
const KIND = { snore: 0, sound: 1, pause: 2 };
const r1 = (x) => Math.round(x * 10) / 10;
const events = N.events.map((e) => e.kind === 'pause'
  ? [2, r1(e.start), r1(e.end), e.duration, e.breathInterval]
  : [KIND[e.kind], r1(e.start), r1(e.end), e.peakExcess]);
const q4 = (a) => a.map((v) => Math.round(v * 10000));
// Clip spectrogram: 0.02 s x 48 bands -> 0.1 s x 24 bands (mean linear power).
const c = N.clip;
const db = c.spec.db, F = 5, B = 2;
const cdb = [];
for (let i = 0; i + F <= db.length; i += F) {
  const col = [];
  for (let b = 0; b + B <= db[0].length; b += B) {
    let p = 0;
    for (let f = 0; f < F; f++) for (let k = 0; k < B; k++) p += 10 ** (db[i + f][b + k] / 10);
    col.push(r1(10 * Math.log10(p / (F * B) + 1e-12)));
  }
  cdb.push(col);
}
const out = {
  clock: '23:12:00', duration: N.duration, summary: N.summary, events, level: N.level,
  wave: { step: N.wave.step, peak: q4(N.wave.peak), rms: q4(N.wave.rms) },
  spec: { step: N.spec.step, bands: N.spec.bands, db: N.spec.db.map((col) => col.map((v) => Math.round(v))) },
  clip: {
    start: c.start, end: c.end, pause: c.pause,
    wave: { step: c.step, peak: q4(c.peak), rms: q4(c.rms) },
    spec: { step: c.spec.step * F, bands: c.spec.bands.filter((_, i) => i % B === 0), db: cdb },
  },
  history: N.history,
};
writeFileSync('src/sample/night-sample.json', JSON.stringify(out));
console.log('wrote src/sample/night-sample.json', (JSON.stringify(out).length / 1024).toFixed(0), 'KB;', events.length, 'events;', cdb.length, 'clip columns');
