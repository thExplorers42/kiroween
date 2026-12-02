/* PaperRidge: cut-paper hill layers whose ridge is a live pulse trace. Classic script, no deps.
   Flat fills only: no gradients, no blur. Shadows are stacked flat copies tinted by the night. */
(function () {
  'use strict';

  // Samples (oldest first, numbers or null) -> [{x, y}] ridge, at most one point per 1.5 px.
  function ridgePoints(samples, o) {
    o = o || {};
    var x0 = o.x0 || 0, x1 = o.x1 == null ? 300 : o.x1, baseY = o.baseY || 0;
    var amp = o.amp == null ? 40 : o.amp, base = o.baseline || 0;
    var s = o.smooth == null ? 0.35 : Math.max(0, Math.min(1, o.smooth));
    var nullY = o.nullY == null ? baseY : o.nullY;
    var n = samples ? samples.length : 0;
    if (!n) return [{ x: x0, y: nullY }, { x: x1, y: nullY }];
    var m = Math.max(2, Math.min(n, Math.floor((x1 - x0) / 1.5) + 1)), ys = [], i, j;
    // Decimate: average the samples in each bin (nulls count as nullY).
    for (i = 0; i < m; i++) {
      var a = Math.floor(i * n / m), b = Math.max(a + 1, Math.floor((i + 1) * n / m)), sum = 0;
      for (j = a; j < b; j++) {
        var v = samples[j];
        sum += (v == null || v !== v) ? nullY : baseY - (v - base) * amp;
      }
      ys.push(sum / (b - a));
    }
    // One-pole smoothing forward then backward: the two phase lags cancel, so peaks stay put.
    var k = 1 - s * 0.6;
    for (i = 1; i < m; i++) ys[i] = ys[i - 1] + k * (ys[i] - ys[i - 1]);
    for (i = m - 2; i >= 0; i--) ys[i] = ys[i + 1] + k * (ys[i] - ys[i + 1]);
    var pts = [];
    for (i = 0; i < m; i++) pts.push({ x: x0 + (x1 - x0) * i / (m - 1), y: ys[i] });
    return pts;
  }

  // Ridge height at x by linear interpolation, clamped to the ends.
  function yAt(points, x) {
    var n = points.length;
    if (!n) return 0;
    if (x <= points[0].x) return points[0].y;
    if (x >= points[n - 1].x) return points[n - 1].y;
    var lo = 0, hi = n - 1;
    while (hi - lo > 1) { var mid = (lo + hi) >> 1; if (points[mid].x <= x) lo = mid; else hi = mid; }
    var p = points[lo], q = points[hi];
    return p.y + (q.y - p.y) * ((x - p.x) / ((q.x - p.x) || 1));
  }

  // Trace the hill silhouette (ridge, then down to bottom and back), shifted by dy.
  function shape(ctx, pts, bottom, dy) {
    var last = pts[pts.length - 1];
    ctx.beginPath();
    ctx.moveTo(pts[0].x, bottom);
    for (var i = 0; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y + dy);
    ctx.lineTo(last.x, bottom);
    ctx.closePath();
  }

  // One paper layer: shadow copies above the ridge (cast onto the layer behind), fill, grain, cut edge.
  function drawRidge(ctx, o) {
    var pts = o.points;
    if (!pts || pts.length < 2) return;
    var d = o.shadowDepth == null ? 6 : o.shadowDepth, i;
    ctx.save();
    if (o.shadow) {
      var offs = [-d * 0.35, -d * 0.7, -d], alphas = [0.28, 0.18, 0.10];
      ctx.fillStyle = o.shadow;
      for (i = 0; i < 3; i++) { ctx.globalAlpha = alphas[i]; shape(ctx, pts, o.bottom, offs[i]); ctx.fill(); }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = o.fill;
    shape(ctx, pts, o.bottom, 0);
    ctx.fill();
    if (o.grain) {
      ctx.globalAlpha = o.grainAlpha == null ? 0.06 : o.grainAlpha;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = o.grain;
      shape(ctx, pts, o.bottom, 0);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    // Cut edge: lighter paper core showing along the top only.
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = o.edge || o.fill;
    ctx.lineWidth = 1.25;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();
    ctx.restore();
  }

  // Deterministic paper grain tile (mulberry32). Null without a DOM so node tests can run.
  function makeGrain(doc, size, seed) {
    if (!doc || typeof doc.createElement !== 'function') return null;
    size = size || 160;
    var t = (seed == null ? 1 : seed) >>> 0;
    function rnd() {
      t = (t + 0x6D2B79F5) >>> 0;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return (((r ^ (r >>> 14)) >>> 0) / 4294967296);
    }
    var c = doc.createElement('canvas');
    c.width = c.height = size;
    var g = c.getContext('2d');
    if (!g) return c;
    var specks = Math.floor(size * size * 0.18), i;
    for (i = 0; i < specks; i++) {
      var light = rnd() < 0.5, al = 0.04 + rnd() * 0.08;
      g.fillStyle = light ? 'rgba(255,250,235,' + al.toFixed(3) + ')' : 'rgba(10,14,30,' + al.toFixed(3) + ')';
      g.fillRect(Math.floor(rnd() * size), Math.floor(rnd() * size), 1, 1);
    }
    g.lineWidth = 1;
    for (i = 0; i < 14; i++) {
      var x = rnd() * size, y = rnd() * size, len = 6 + rnd() * 12, ang = rnd() * Math.PI * 2;
      g.strokeStyle = rnd() < 0.5 ? 'rgba(255,250,235,0.06)' : 'rgba(10,14,30,0.06)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
    }
    return c;
  }

  var PaperRidge = { ridgePoints: ridgePoints, drawRidge: drawRidge, makeGrain: makeGrain, yAt: yAt };
  if (typeof window !== 'undefined') window.PaperRidge = PaperRidge;
  if (typeof module !== 'undefined') module.exports = PaperRidge;
})();
