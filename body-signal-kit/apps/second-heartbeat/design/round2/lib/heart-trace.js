/* HeartTrace: a heart outline traced by a live pulse signal. Classic script, no deps. */
(function () {
  'use strict';
  var TAU = Math.PI * 2;

  // Raw parametric heart (y up). Find the exact y range once so height is exactly 2.
  function rawY(t) { return 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); }
  var yMin = rawY(Math.PI), yMax = -Infinity, i;
  for (i = 0; i <= 20000; i++) yMax = Math.max(yMax, rawY(i / 20000 * TAU));
  var SCALE = 2 / (yMax - yMin), MID = (yMax + yMin) / 2;

  // Screen coordinates: y flipped (down), tip at the bottom, bbox centre (0,0). theta 0 = top cleft.
  function heartPoint(theta) {
    return { x: 16 * Math.pow(Math.sin(theta), 3) * SCALE, y: -(rawY(theta) - MID) * SCALE };
  }

  var cache = {};
  // n points equally spaced by arc length, clockwise from the cleft, with smoothed outward unit normals.
  function outline(n) {
    if (cache[n]) return cache[n];
    var D = 8000, pts = [], cum = [0], k, j;
    for (k = 0; k <= D; k++) pts.push(heartPoint(k / D * TAU));
    for (k = 1; k <= D; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y));
    var out = [], seg = 0;
    for (k = 0; k < n; k++) {
      var target = cum[D] * k / n;
      while (cum[seg + 1] < target) seg++;
      var f = (target - cum[seg]) / ((cum[seg + 1] - cum[seg]) || 1);
      out.push({ x: pts[seg].x + (pts[seg + 1].x - pts[seg].x) * f, y: pts[seg].y + (pts[seg + 1].y - pts[seg].y) * f });
    }
    // Raw normals from neighbour differences (clockwise tangent (tx,ty) -> outward (ty,-tx)).
    var rx = [], ry = [];
    for (k = 0; k < n; k++) {
      var a = out[(k + n - 1) % n], b = out[(k + 1) % n];
      var tx = b.x - a.x, ty = b.y - a.y, m = Math.hypot(tx, ty) || 1;
      rx.push(ty / m); ry.push(-tx / m);
    }
    // Smooth over about 2% of the perimeter either side, then renormalise.
    var w = Math.max(1, Math.round(n * 0.02));
    for (k = 0; k < n; k++) {
      var sx = 0, sy = 0;
      for (j = -w; j <= w; j++) { sx += rx[(k + j + n) % n]; sy += ry[(k + j + n) % n]; }
      var l = Math.hypot(sx, sy) || 1;
      out[k].nx = sx / l; out[k].ny = sy / l;
    }
    return (cache[n] = out);
  }

  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  // Draw one heart whose outline is the pulse. Returns the pen {x,y,nx,ny} or null.
  function drawHeart(ctx, o) {
    var S = o.samples || [], K = S.length, size = o.size;
    var lap = o.lap || K, amp = o.amp != null ? o.amp : size * 0.12, base = o.baseline || 0;
    var width = o.width || 2.2, gap = o.gap != null ? o.gap : 0.04;
    var fadeTail = o.fadeTail != null ? o.fadeTail : 0.35, gA = o.alpha != null ? o.alpha : 1;
    var head = o.head || 0, N = 720, ol = outline(N), runs = [], run = null, pen = null, idx;

    for (idx = 0; idx < K; idx++) {
      var v = S[idx], age = (K - 1 - idx) / lap;
      if (v == null || v !== v || age > 1 - gap) { run = null; continue; } // pen lifted / inside the gap
      var u = (((head - age) % 1) + 1) % 1, p = u * N, i0 = Math.floor(p) % N, i1 = (i0 + 1) % N, f = p - Math.floor(p);
      var A = ol[i0], B = ol[i1];
      var nx = A.nx + (B.nx - A.nx) * f, ny = A.ny + (B.ny - A.ny) * f, nl = Math.hypot(nx, ny) || 1;
      nx /= nl; ny /= nl;
      var d = amp * (v - base);
      var pt = { x: o.cx + (A.x + (B.x - A.x) * f) * size + nx * d, y: o.cy + (A.y + (B.y - A.y) * f) * size + ny * d, nx: nx, ny: ny };
      // Tail fade: the oldest fadeTail of the lap fades towards 0.15.
      var rel = age / (1 - gap), fade = 1;
      if (fadeTail > 0 && rel > 1 - fadeTail) fade = 1 - 0.85 * clamp((rel - (1 - fadeTail)) / fadeTail, 0, 1);
      pt.fade = fade;
      if (!run) { run = []; runs.push(run); }
      run.push(pt);
      pen = idx === K - 1 ? pt : null;
    }

    ctx.save();
    ctx.strokeStyle = o.color; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    runs.forEach(function (r) { // bleed pass: faint wide stroke under the core
      ctx.globalAlpha = 0.07 * gA; ctx.lineWidth = width * 3.2;
      ctx.beginPath(); ctx.moveTo(r[0].x, r[0].y);
      for (var j = r.length > 1 ? 1 : 0; j < r.length; j++) ctx.lineTo(r[j].x, r[j].y);
      ctx.stroke();
    });
    runs.forEach(function (r) { // core pass: long, fast segments get paler and thinner
      // Review fix (Claude Code): segments with the same quantised alpha and width share one
      // path, so semi-transparent round caps do not overlap into visible beads.
      var key = null, open = false;
      for (var j = 0; j < r.length; j++) {
        var a = r[Math.max(0, j - 1)], b = r[j], L = Math.hypot(b.x - a.x, b.y - a.y);
        var al = Math.round(clamp(1.15 - L / (size * 0.09), 0.45, 1) * b.fade * gA * 20) / 20;
        var lw = Math.round(width * clamp(1.2 - L / (size * 0.12), 0.7, 1.15) * 10) / 10;
        if (al + '|' + lw !== key) {
          if (open) ctx.stroke();
          key = al + '|' + lw; ctx.globalAlpha = al; ctx.lineWidth = lw;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); open = true;
        }
        ctx.lineTo(b.x, b.y);
      }
      if (open) ctx.stroke();
    });
    ctx.restore();
    return pen ? { x: pen.x, y: pen.y, nx: pen.nx, ny: pen.ny } : null;
  }

  var HeartTrace = { heartPoint: heartPoint, outline: outline, drawHeart: drawHeart };
  if (typeof window !== 'undefined') window.HeartTrace = HeartTrace;
  if (typeof module !== 'undefined') module.exports = HeartTrace;
})();
