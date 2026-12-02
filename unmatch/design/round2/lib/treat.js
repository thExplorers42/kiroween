// treat.js: turns portrait photos into printed material (engraving, halftone,
// Galton composite) on a <canvas>. No dependencies. No photo is drawn raw.

const dim = (s) => [s.naturalWidth || s.videoWidth || s.width, s.naturalHeight || s.videoHeight || s.height];

export function loadImage(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('treat: cannot load ' + src));
    im.src = src;
  });
}

const make = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

// Draw src cover-fit into ctx (W x H). fx/fy pick the point of the source kept
// at the same relative spot in the canvas (0.5 = centred crop).
function cover(ctx, src, W, H, mirror = false, fx = 0.5, fy = 0.5) {
  const [iw, ih] = dim(src);
  const s = Math.max(W / iw, H / ih);
  const dx = Math.min(0, Math.max(W - iw * s, fx * W - fx * iw * s));
  const dy = Math.min(0, Math.max(H - ih * s, fy * H - fy * ih * s));
  ctx.save();
  if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, dx, dy, iw * s, ih * s);
  ctx.restore();
}

// Luminance map 0..1 (1 = white) of the cover-fitted source, with a gentle contrast curve.
function lumaMap(src, W, H, mirror) {
  const c = make(W, H), x = c.getContext('2d', { willReadFrequently: true });
  cover(x, src, W, H, mirror);
  const d = x.getImageData(0, 0, W, H).data, out = new Float32Array(W * H);
  for (let i = 0; i < out.length; i++) {
    const l = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
    out[i] = Math.min(1, Math.max(0, (l - 0.5) * 1.25 + 0.5));
  }
  return out;
}

// Rotated frame centred on the canvas; sample() takes frame coords (u, v).
function frame(W, H, deg) {
  const a = (deg * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a);
  const R = Math.hypot(W, H) / 2;
  return {
    a, R,
    toCanvas: (u, v) => [W / 2 + u * co - v * si, H / 2 + u * si + v * co],
  };
}

const sampler = (map, W, H) => (x, y) =>
  x < 0 || y < 0 || x >= W || y >= H ? 1 : map[(y | 0) * W + (x | 0)];

function paint(canvas, paper) {
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return ctx;
}

// Banknote engraving: parallel lines, thickness follows darkness, wobble follows light.
export function engrave(canvas, img, { lines = 110, ink = '#1b1410', paper = '#f3ead8', angle = 0, mirror = false } = {}) {
  const W = canvas.width, H = canvas.height, ctx = paint(canvas, paper);
  const L = sampler(lumaMap(img, W, H, mirror), W, H);
  const f = frame(W, H, angle), gap = H / lines, step = Math.max(1, gap / 3);
  ctx.fillStyle = ink;
  for (let v = -f.R; v < f.R; v += gap) {
    const top = [], bot = [];
    for (let u = -f.R; u <= f.R; u += step) {
      const [cx, cy] = f.toCanvas(u, v);
      const l = L(cx, cy);
      // Lines bend along the picture: shift by local light plus a slow sine.
      const wob = Math.sin(u / (gap * 5) + v / (gap * 9)) * gap * 0.18 + (l - 0.5) * gap * 0.9;
      const [px, py] = f.toCanvas(u, v + wob);
      const w = Math.max(gap * 0.06, (1 - l) * gap * 0.95) / 2; // hairline when light
      const [tx, ty] = f.toCanvas(u, v + wob - w), [bx, by] = f.toCanvas(u, v + wob + w);
      if (px < -gap || px > W + gap || py < -gap || py > H + gap) continue;
      top.push([tx, ty]); bot.push([bx, by]);
    }
    if (top.length < 2) continue;
    ctx.beginPath();
    top.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    for (let i = bot.length - 1; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    ctx.fill();
  }
}

// AM halftone: round dots on a rotated grid, radius from darkness.
export function halftone(canvas, img, { cell = 7, ink = '#111', paper = '#f2efe8', angle = 15, mirror = false } = {}) {
  const W = canvas.width, H = canvas.height, ctx = paint(canvas, paper);
  const L = sampler(lumaMap(img, W, H, mirror), W, H);
  const f = frame(W, H, angle), k = cell * 0.35;
  ctx.fillStyle = ink;
  ctx.beginPath();
  for (let v = -f.R; v < f.R; v += cell) {
    for (let u = -f.R; u < f.R; u += cell) {
      const [cx, cy] = f.toCanvas(u + cell / 2, v + cell / 2);
      if (cx < -cell || cy < -cell || cx > W + cell || cy > H + cell) continue;
      // Average five taps so dots reflect the cell, not one noisy pixel.
      const l = Math.pow((L(cx, cy) + L(cx - k, cy) + L(cx + k, cy) + L(cx, cy - k) + L(cx, cy + k)) / 5, 0.7); // lift midtones
      const r = cell * 0.72 * Math.sqrt(1 - l); // 0.72 * cell just overlaps at full black
      if (r < 0.3) continue;
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

// Galton composite: weighted per-pixel average of aligned portraits (face centred at 50% x 38%).
export function composite(canvas, imgs, weights, { mirror = false, post } = {}) {
  const W = canvas.width, H = canvas.height;
  const ws = imgs.map((_, i) => weights?.[i] ?? 1), total = ws.reduce((a, b) => a + b, 0) || 1;
  const acc = new Float32Array(W * H * 4);
  const tmp = make(W, H), tx = tmp.getContext('2d', { willReadFrequently: true });
  imgs.forEach((im, n) => {
    tx.clearRect(0, 0, W, H);
    cover(tx, im, W, H, false, 0.5, 0.38);
    const d = tx.getImageData(0, 0, W, H).data, k = ws[n] / total;
    for (let i = 0; i < d.length; i++) acc[i] += d[i] * k;
  });
  const out = tx.createImageData(W, H);
  for (let i = 0; i < acc.length; i++) out.data[i] = i % 4 === 3 ? 255 : acc[i];
  tx.putImageData(out, 0, 0);
  if (post === 'halftone') return halftone(canvas, tmp, { ...arguments[3], mirror });
  if (post === 'engrave') return engrave(canvas, tmp, { ...arguments[3], mirror });
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, W, H);
  cover(ctx, tmp, W, H, mirror);
}

// Paper grain: subtle per-pixel noise, in place.
export function grain(canvas, { amount = 0.08 } = {}) {
  const ctx = canvas.getContext('2d');
  const im = ctx.getImageData(0, 0, canvas.width, canvas.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 255 * amount * 2;
    d[i] += n; d[i + 1] += n; d[i + 2] += n;
  }
  ctx.putImageData(im, 0, 0);
}

// Find every <canvas data-treat> and draw it. Output is sized to CSS size x devicePixelRatio.
export async function treatAll(root = document) {
  const dpr = window.devicePixelRatio || 1;
  const jobs = [...root.querySelectorAll('canvas[data-treat]')].map(async (c) => {
    const ds = c.dataset, type = ds.treat;
    const cssW = c.clientWidth || c.width, cssH = c.clientHeight || c.height;
    c.width = Math.round(cssW * dpr); c.height = Math.round(cssH * dpr);
    const o = { mirror: ds.mirror === 'true' || ds.mirror === '' };
    if (ds.ink) o.ink = ds.ink;
    if (ds.paper) o.paper = ds.paper;
    if (ds.lines) o.lines = +ds.lines;
    if (ds.cell) o.cell = +ds.cell * dpr; // cell is in CSS px
    if (ds.angle) o.angle = +ds.angle;
    try {
      const a = await loadImage(ds.src);
      if (type === 'engrave') engrave(c, a, o);
      else if (type === 'halftone') halftone(c, a, o);
      else if (type === 'composite') {
        const b = ds.src2 ? await loadImage(ds.src2) : a;
        const w = ds.weight ? +ds.weight : 0.5; // weight of the second image
        composite(c, [a, b], [1 - w, w], { ...o, post: ds.post });
      }
      if (ds.grain !== undefined) grain(c, { amount: ds.grain ? +ds.grain : 0.08 });
    } catch (e) { console.warn(e); }
  });
  await Promise.all(jobs);
}
