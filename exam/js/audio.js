// Exam-hall sound: procedural WebAudio (room tone, fluorescent hum, clock tick, paper, pencil, stamp, door)
// plus the invigilator's pre-rendered voice through a small concrete-room reverb.
// Starts on the first user gesture; mute persists per browser.
let ctx = null, master, roomBus, sfxBus, voiceBus, humGain, toneGain, wet;
const buffers = new Map();
let muted = false;
try { muted = localStorage.getItem('exam.muted') === '1'; } catch { /* storage blocked */ }

export const isMuted = () => muted;
export const ready = () => !!ctx;

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9; master.connect(ctx.destination);
  // small concrete room: generated impulse response
  const conv = ctx.createConvolver(); conv.buffer = impulse(0.9, 3.2);
  wet = ctx.createGain(); wet.gain.value = 0.22; conv.connect(wet); wet.connect(master);
  roomBus = ctx.createGain(); roomBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.connect(master); sfxBus.connect(conv);
  voiceBus = ctx.createGain(); voiceBus.gain.value = 1; voiceBus.connect(master); voiceBus.connect(conv);
  startBed();
}

export function setMuted(m) {
  muted = m;
  try { localStorage.setItem('exam.muted', m ? '1' : '0'); } catch { /* ignore */ }
  if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05);
}

function impulse(sec, decay) {
  const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 90 ? i / 90 : 1);
  }
  return b;
}
function noiseBuffer(sec, brown = false) {
  const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return b;
}

// Bed: dry room tone (brown noise, low-passed) + fluorescent hum (100 Hz buzz with harmonics).
function startBed() {
  const tone = ctx.createBufferSource(); tone.buffer = noiseBuffer(4, true); tone.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
  toneGain = ctx.createGain(); toneGain.gain.value = 0;
  tone.connect(lp).connect(toneGain).connect(roomBus); tone.start();
  humGain = ctx.createGain(); humGain.gain.value = 0;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 300; bp.Q.value = 0.8;
  for (const [f, g] of [[100, 0.5], [200, 0.25], [300, 0.12]]) {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
    const og = ctx.createGain(); og.gain.value = g; o.connect(og).connect(bp); o.start();
  }
  // slow wobble like an old tube
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13; const lg = ctx.createGain(); lg.gain.value = 0.004;
  lfo.connect(lg).connect(humGain.gain); lfo.start();
  bp.connect(humGain).connect(roomBus);
  bed(1);
}
/** Room level: 1 normal, 0 silent (blackout), 0.4 hushed (voice). */
export function bed(level, t = 0.6) {
  if (!ctx) return;
  toneGain.gain.setTargetAtTime(0.055 * level, ctx.currentTime, t / 3);
  humGain.gain.setTargetAtTime(0.011 * level, ctx.currentTime, t / 3);
}

function env(node, peak, a, d, t0 = ctx.currentTime) {
  node.gain.setValueAtTime(0, t0);
  node.gain.linearRampToValueAtTime(peak, t0 + a);
  node.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
}
function burst({ dur = 0.2, type = 'bandpass', f = 1000, q = 1, peak = 0.2, a = 0.005, sweep = 0, bus = sfxBus, t0 }) {
  if (!ctx) return;
  t0 = t0 ?? ctx.currentTime;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(dur + 0.05);
  const fl = ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t0); fl.Q.value = q;
  if (sweep) fl.frequency.exponentialRampToValueAtTime(f * sweep, t0 + dur);
  const g = ctx.createGain(); env(g, peak, a, dur, t0);
  src.connect(fl).connect(g).connect(bus); src.start(t0); src.stop(t0 + dur + 0.05);
}
function thump(f = 70, dur = 0.22, peak = 0.5, t0) {
  if (!ctx) return;
  t0 = t0 ?? ctx.currentTime;
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(f * 1.6, t0); o.frequency.exponentialRampToValueAtTime(f, t0 + 0.05);
  const g = ctx.createGain(); env(g, peak, 0.004, dur, t0); o.connect(g).connect(sfxBus); o.start(t0); o.stop(t0 + dur + 0.05);
}

let tockFlip = false;
export function tick() {
  if (!ctx) return;
  tockFlip = !tockFlip;
  burst({ dur: 0.025, type: 'highpass', f: tockFlip ? 2600 : 2100, peak: 0.05 });
  thump(tockFlip ? 900 : 760, 0.03, 0.03);
}
export const paper = () => burst({ dur: 0.42, f: 1600, q: 0.7, peak: 0.14, a: 0.06, sweep: 1.8 });
export function scratch() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 7; i++) burst({ dur: 0.05 + Math.random() * 0.05, f: 3800 + Math.random() * 1500, q: 2, peak: 0.07, t0: t + i * 0.075 });
}
export function stamp() { thump(62, 0.32, 0.55); burst({ dur: 0.12, type: 'lowpass', f: 700, peak: 0.3 }); }
export function door(open = true) {
  if (!ctx) return;
  const t = ctx.currentTime;
  burst({ dur: 0.18, type: 'bandpass', f: 220, q: 3, peak: 0.12, t0: t });
  if (!open) thump(48, 0.4, 0.45, t + 0.15);
  else burst({ dur: 0.7, type: 'bandpass', f: 520, q: 9, peak: 0.03, sweep: 0.7, t0: t + 0.05 });
}
export function footsteps(n = 4, gap = 0.48) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (let i = 0; i < n; i++) { thump(95, 0.08, 0.12, t + i * gap); burst({ dur: 0.04, type: 'highpass', f: 1800, peak: 0.03, t0: t + i * gap }); }
}
export function blackout() {
  if (!ctx) return;
  burst({ dur: 0.08, type: 'highpass', f: 3000, peak: 0.12 });
  bed(0, 0.05);
}
export function relight() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 3; i++) burst({ dur: 0.04, type: 'bandpass', f: 4200, q: 4, peak: 0.07, t0: t + i * 0.11 });
  setTimeout(() => bed(1, 0.3), 300);
}
export function fog() { burst({ dur: 1.1, type: 'bandpass', f: 600, q: 0.5, peak: 0.08, a: 0.3 }); }
export function lensClink() { thump(1900, 0.06, 0.04); }

/* ---------------------------------------------------------------- voice */
const base = new URL('../assets/voice/', import.meta.url);
async function load(id) {
  if (buffers.has(id)) return buffers.get(id);
  const p = fetch(new URL(id + '.mp3', base)).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a));
  buffers.set(id, p);
  return p;
}
export function preload(ids) { if (ctx) ids.forEach(id => load(id).catch(() => {})); }

/** Play an invigilator line; resolves when it ends (or at once when there is no audio). */
export async function voice(id, { echo = false, speaker = false } = {}) {
  if (!ctx || muted) return;
  let buf;
  try { buf = await load(id); } catch { return; }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const g = ctx.createGain(); g.gain.value = echo ? 0.35 : 1;
  let chain = src;
  if (speaker) { // through the room's wall speaker: band-limited
    const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 380;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3400;
    chain = chain.connect(hp).connect(lp);
  }
  chain.connect(g).connect(voiceBus);
  if (echo) { wet.gain.setTargetAtTime(0.7, ctx.currentTime, 0.05); setTimeout(() => wet.gain.setTargetAtTime(0.22, ctx.currentTime, 0.4), buf.duration * 1000 + 600); }
  bed(0.45, 0.3);
  src.start();
  await new Promise(r => { src.onended = r; });
  bed(1, 0.8);
}
