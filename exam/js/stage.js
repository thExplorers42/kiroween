// Stage kit: fixed 1600x900 painted stage, letterboxed on landscape, a camera crop on portrait.
// Hand-written tweens on rAF, a 12 fps idle ticker, spotlight mask, flash, sheet homography.
export const W = 1600, H = 900;
export const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// ?fast (test runs only): everything scripted runs 10x faster.
export const SPEED = new URLSearchParams(location.search).has('fast') ? 10 : 1;

export const ease = {
  linear: t => t,
  outCubic: t => 1 - Math.pow(1 - t, 3),
  inOutSine: t => -(Math.cos(Math.PI * t) - 1) / 2,
  inCubic: t => t * t * t,
};

const tweens = new Set(), tickers = new Set();
let last = performance.now(), acc12 = 0;
function frame(now) {
  const dt = Math.min(50, now - last); last = now;
  for (const tw of tweens) {
    tw.t += dt; const p = Math.min(1, tw.t / tw.dur);
    tw.step(tw.ease(p));
    if (p >= 1) { tweens.delete(tw); tw.done(); }
  }
  acc12 += dt;
  if (acc12 >= 1000 / 12) { acc12 %= 1000 / 12; for (const f of tickers) f(now / 1000); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/** tween(ms, step(e), easing) -> Promise. Reduced motion shortens to a quick fade. */
export function tween(dur, step, e = 'outCubic') {
  if (reduced.matches) dur = Math.min(dur, 160);
  dur /= SPEED;
  return new Promise(res => tweens.add({ t: 0, dur: Math.max(1, dur), step, ease: ease[e] || e, done: res }));
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const on12 = f => { tickers.add(f); return () => tickers.delete(f); };
export const $ = id => document.getElementById(id);

// Cancellable waits: every scripted beat runs under a "run" token so a scene change can abort it.
let runId = 0;
export class Aborted extends Error {}
export function newRun() { return ++runId; }
export function wait(ms, run) {
  return new Promise((res, rej) => setTimeout(() => (run && run !== runId ? rej(new Aborted()) : res()), ms / SPEED));
}
export function alive(run) { if (run && run !== runId) throw new Aborted(); }

export function place(el, x, y, w, h) {
  Object.assign(el.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
}

/* ---------------------------------------------------------------- layout & camera */
// Per scene: portrait camera {x, y} focus in stage px, pw = stage width to show, view = share of the
// screen height the scene gets (the dock takes the rest).
const cam = { x: 800, y: 450, pw: 760, view: 0.56 };
let geo = { s: 1, left: 0, top: 0, portrait: false, viewH: 0 };
export const getGeo = () => geo;
const listeners = new Set();
export const onLayout = f => listeners.add(f);

export function layout() {
  const vw = innerWidth, vh = innerHeight;
  const portrait = vh > vw * 1.08;
  const view = $('view'), stage = $('stage');
  let s, left, top, viewH;
  if (!portrait) {
    s = Math.min(vw / W, vh / H); left = (vw - W * s) / 2; top = (vh - H * s) / 2; viewH = vh;
  } else {
    viewH = Math.round(vh * cam.view);
    s = Math.max(vw / cam.pw, viewH / H);
    left = clamp(vw / 2 - cam.x * s, vw - W * s, 0);
    top = clamp(viewH / 2 - cam.y * s, viewH - H * s, 0);
  }
  geo = { s, left, top, portrait, viewH, vw, vh };
  view.style.height = viewH + 'px';
  stage.style.transform = `translate(${left}px,${top}px) scale(${s})`;
  const r = document.documentElement.style;
  r.setProperty('--s', s); r.setProperty('--sl', left + 'px'); r.setProperty('--st', top + 'px');
  r.setProperty('--viewH', viewH + 'px');
  document.body.classList.toggle('portrait', portrait);
  document.body.classList.toggle('landscape', !portrait);
  for (const f of listeners) f(geo);
}
addEventListener('resize', layout);

export function setCam(c) { Object.assign(cam, c); layout(); }
/** Pan the portrait camera (no-op on landscape, the whole stage is visible). */
export function panCam(x, y, dur = 900) {
  const a = { x: cam.x, y: cam.y };
  if (!geo.portrait) { cam.x = x; cam.y = y; return Promise.resolve(); }
  return tween(dur, e => { cam.x = lerp(a.x, x, e); cam.y = lerp(a.y, y, e); layout(); }, 'inOutSine');
}

/** Screen point -> stage point. */
export function toStage(cx, cy) { return { x: (cx - geo.left) / geo.s, y: (cy - geo.top) / geo.s }; }

/* ---------------------------------------------------------------- spotlight & flash */
export function spot(el, x, y, r) {
  el.style.setProperty('--sx', x + 'px'); el.style.setProperty('--sy', y + 'px'); el.style.setProperty('--sr', r + 'px');
  el._s = { x, y, r };
}
export function moveSpot(el, x, y, r, dur = 900, follow = true) {
  const a = el._s || { x, y, r };
  if (follow) panCam(x, Math.max(y, 380), dur);
  return tween(dur, e => spot(el, lerp(a.x, x, e), lerp(a.y, y, e), lerp(a.r, r, e)), 'inOutSine');
}
export function flash(color = '#fff', dur = 380) {
  if (reduced.matches) return Promise.resolve();
  const f = $('flash'); f.style.background = color;
  return tween(dur, e => (f.style.opacity = String((1 - e) * 0.85)), 'outCubic');
}

/** Shrink font until the text fits its box (painted slots). Measures an inner span when there is one. */
export function fitText(el, maxPx, minPx = 8) {
  const inner = el.firstElementChild?.tagName === 'SPAN' ? el.firstElementChild : null;
  const cs = getComputedStyle(el);
  const availW = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const availH = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const over = () => inner ? inner.offsetWidth > availW || inner.offsetHeight > availH
    : el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
  let s = maxPx; el.style.fontSize = s + 'px';
  while (over() && s > minPx) { s -= 2; el.style.fontSize = s + 'px'; }
}

/* ---------------------------------------------------------------- homography */
// Maps a w x h element onto a quad [TL, TR, BR, BL] (stage px). Returns the 3x3 matrix (row-major)
// so pointer coordinates can be inverted, plus the CSS matrix3d string.
export function quadMatrix(w, h, q) {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
  const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
  let g = 0, k = 0;
  if (dx3 || dy3) {
    const den = dx1 * dy2 - dx2 * dy1;
    g = (dx3 * dy2 - dx2 * dy3) / den; k = (dx1 * dy3 - dx3 * dy1) / den;
  }
  const a = (x1 - x0 + g * x1) / w, b = (x3 - x0 + k * x3) / h, c = x0;
  const d = (y1 - y0 + g * y1) / w, e = (y3 - y0 + k * y3) / h, f = y0;
  g /= w; k /= h;
  const m = [a, b, c, d, e, f, g, k, 1];
  const css = `matrix3d(${a},${d},0,${g},${b},${e},0,${k},0,0,1,0,${c},${f},0,1)`;
  return { m, css };
}
export function applyH(m, x, y) {
  const z = m[6] * x + m[7] * y + m[8];
  return { x: (m[0] * x + m[1] * y + m[2]) / z, y: (m[3] * x + m[4] * y + m[5]) / z };
}
export function invert3(m) {
  const [a, b, c, d, e, f, g, h, i] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det,
    B / det, (a * i - c * g) / det, -(a * f - c * d) / det,
    C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
}

/** Typewriter a line into el. Tapping the dock (skip()) completes it at once. */
let skipFlag = false;
export function skip() { skipFlag = true; }
export async function type(el, text, cps = 40, run) {
  skipFlag = false; el.textContent = '';
  if (reduced.matches) { el.textContent = text; return; }
  let out = '';
  for (const ch of text) {
    if (skipFlag) { el.textContent = text; return; }
    out += ch; el.textContent = out;
    await wait(1000 / cps * (',.?!—'.includes(ch) ? 5 : 1), run);
    if (SPEED > 1) { el.textContent = text; return; }
  }
}
