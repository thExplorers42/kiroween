/* Night Watch round 2: shared drawing kit.
 * Plain script, no dependencies. Needs window.NIGHT (data/night-data.js) first.
 * Times are "night seconds": 0 = NIGHT.clockStart (23:12:00).
 * All path functions return SVG "d" strings with coordinates rounded to 0.1 px. */
(function () {
  'use strict';
  var N = window.NIGHT;
  var NW = {};

  // ---------- small helpers ----------
  function r1(v) { return String(Math.round(v * 10) / 10); }          // round to 0.1
  function pt(x, y) { return r1(x) + ' ' + r1(y); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function opt(o, k, d) { return o && o[k] !== undefined ? o[k] : d; }
  function maxOf(a) { var m = 0; for (var i = 0; i < a.length; i++) if (a[i] > m) m = a[i]; return m; }

  // Seconds after midnight of the recording start, parsed from "YYYY-MM-DDTHH:MM:SS".
  var m = /T(\d+):(\d+):(\d+)/.exec(N.clockStart);
  var START_SEC = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]);

  // ---------- 1. clock ----------
  NW.clock = function (t, opts) {
    var ampm = !!opt(opts, 'ampm', false);
    var seconds = opt(opts, 'seconds', !ampm);       // 12 h style drops seconds unless asked
    var s = Math.floor(START_SEC + t);
    s = ((s % 86400) + 86400) % 86400;                // wrap past midnight
    var h = Math.floor(s / 3600), mi = Math.floor(s / 60) % 60, se = s % 60;
    var tail = ':' + pad2(mi) + (seconds ? ':' + pad2(se) : '');
    if (!ampm) return pad2(h) + tail;
    return ((h % 12) || 12) + tail + (h < 12 ? ' AM' : ' PM');
  };

  // ---------- 2. x ----------
  NW.x = function (t, width, from, to) {
    from = from === undefined ? 0 : from;
    to = to === undefined ? N.duration : to;
    return (t - from) / (to - from) * width;
  };

  // ---------- 3. hourTicks ----------
  NW.hourTicks = function (from, to) {
    from = from === undefined ? 0 : from;
    to = to === undefined ? N.duration : to;
    var out = [];
    var first = Math.ceil((START_SEC + from) / 3600) * 3600 - START_SEC;
    for (var t = first; t <= to; t += 3600) {
      var h = Math.floor(((START_SEC + t) % 86400) / 3600);
      out.push({ t: t, label: pad2(h), clock: pad2(h) + ':00', ampm: ((h % 12) || 12) + (h < 12 ? ' AM' : ' PM') });
    }
    return out;
  };

  // ---------- 4. wavePaths ----------
  // One column per pixel: max of peak, mean of rms. Returns two closed filled paths.
  function columns(wave, width, from, to) {
    var n = Math.max(1, Math.round(width)), pk = new Array(n), rm = new Array(n);
    var len = wave.peak.length, span = (to - from) / n;
    for (var c = 0; c < n; c++) {
      var i0 = Math.floor((from + c * span) / wave.step);
      var i1 = Math.max(i0, Math.ceil((from + (c + 1) * span) / wave.step) - 1);
      i0 = clamp(i0, 0, len - 1); i1 = clamp(i1, 0, len - 1);
      var mx = 0, sum = 0;
      for (var i = i0; i <= i1; i++) { if (wave.peak[i] > mx) mx = wave.peak[i]; sum += wave.rms[i]; }
      pk[c] = mx; rm[c] = sum / (i1 - i0 + 1);
    }
    return { n: n, pk: pk, rm: rm };
  }
  function scaled(a, norm, gamma, gain) { return Math.min(1, Math.pow(Math.max(a, 0) / norm, gamma) * gain); }

  NW.wavePaths = function (wave, o) {
    // default range is the whole array, so the clip (step 0.02) works without passing from/to
    var W = o.width, H = o.height, from = opt(o, 'from', 0), to = opt(o, 'to', wave.peak.length * wave.step);
    var gain = opt(o, 'gain', 1), gamma = opt(o, 'gamma', 0.6), mirror = opt(o, 'mirror', true), minPx = opt(o, 'minPx', 0.5);
    var norm = maxOf(wave.peak) || 1;               // both arrays share the peak maximum so rms sits inside peak
    var cols = columns(wave, W, from, to), mid = H / 2;
    function area(vals) {
      var top = [], bot = [];
      for (var c = 0; c < cols.n; c++) {
        var v = scaled(vals[c], norm, gamma, gain), x = c + 0.5;
        if (mirror) {
          var half = Math.max(v * mid, minPx / 2);
          top.push(pt(x, mid - half)); bot.push(pt(x, mid + half));
        } else {
          top.push(pt(x, H - Math.max(v * H, minPx))); bot.push(pt(x, H));
        }
      }
      return 'M' + top.join('L') + 'L' + bot.reverse().join('L') + 'Z';
    }
    return { peak: area(cols.pk), rms: area(cols.rm) };
  };

  // ---------- 5. barsPath ----------
  NW.barsPath = function (wave, o) {
    var W = o.width, H = o.height, from = opt(o, 'from', 0), to = opt(o, 'to', wave.peak.length * wave.step);
    var bar = opt(o, 'bar', 2), gap = opt(o, 'gapPx', 1), gamma = opt(o, 'gamma', 0.6), mirror = opt(o, 'mirror', false);
    var norm = maxOf(wave.peak) || 1, slots = Math.max(1, Math.floor(W / (bar + gap)));
    var cols = columns(wave, slots, from, to), d = [];
    for (var s = 0; s < slots; s++) {
      var h = Math.max(1, scaled(cols.pk[s], norm, gamma, 1) * (mirror ? H / 2 : H));
      var x = s * (bar + gap), y = mirror ? H / 2 - h : H - h, hh = mirror ? h * 2 : h;
      d.push('M' + pt(x, y) + 'h' + r1(bar) + 'v' + r1(hh) + 'h' + r1(-bar) + 'Z');
    }
    return d.join('');
  };

  // ---------- 6. levelPath ----------
  // Step line of [t, dB over floor]; 0 dB at the bottom.
  NW.levelPath = function (level, o) {
    var W = o.width, H = o.height, from = opt(o, 'from', 0), to = opt(o, 'to', N.duration), max = opt(o, 'max', 45);
    var d = '', prevY = null;
    for (var i = 0; i < level.length; i++) {
      var t = level[i][0];
      if (t < from - 10 || t > to) continue;
      var x = clamp(NW.x(t, W, from, to), 0, W), y = H - clamp(level[i][1] / max, 0, 1) * H;
      if (prevY === null) d += 'M' + pt(x, y);
      else d += 'H' + r1(x) + 'V' + r1(y);
      prevY = y;
    }
    return d;
  };

  // ---------- 8. palettes (declared before the spectrogram that uses them) ----------
  function ramp(stops) {                              // stops: [[pos, '#rrggbb'], ...]
    var s = stops.map(function (p) { var h = p[1]; return [p[0], parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; });
    return function (v) {
      v = clamp(v, 0, 1);
      for (var i = 1; i < s.length; i++) {
        if (v <= s[i][0]) {
          var a = s[i - 1], b = s[i], f = (v - a[0]) / (b[0] - a[0]);
          return [Math.round(a[1] + (b[1] - a[1]) * f), Math.round(a[2] + (b[2] - a[2]) * f), Math.round(a[3] + (b[3] - a[3]) * f)];
        }
      }
      return [s[s.length - 1][1], s[s.length - 1][2], s[s.length - 1][3]];
    };
  }
  NW.palettes = {
    ir: ramp([[0, '#0b0d0c'], [0.35, '#26302a'], [0.7, '#7f8f81'], [1, '#dfe9db']]),
    ink: ramp([[0, '#fbf8f1'], [1, '#1c1a17']]),
    graphite: ramp([[0, '#ffffff'], [0.5, '#9aa0ab'], [1, '#222222']]),
    amber: ramp([[0, '#0b0d0c'], [1, '#ecd27a']])
  };

  // ---------- 7. drawSpectrogram ----------
  // spec.db[column][band], bands low -> high, drawn with low at the bottom.
  NW.drawSpectrogram = function (canvas, spec, o) {
    var from = opt(o, 'from', 0), to = opt(o, 'to', spec.db.length * spec.step);
    var W = o.width, H = o.height, dpr = window.devicePixelRatio || 1;
    var pal = typeof o.palette === 'function' ? o.palette : NW.palettes[o.palette || 'ir'];
    var c0 = clamp(Math.floor(from / spec.step), 0, spec.db.length - 1);
    var c1 = clamp(Math.ceil(to / spec.step), c0 + 1, spec.db.length);
    var nb = spec.db[0].length, nc = c1 - c0, vals = [], c, b;
    for (c = c0; c < c1; c++) for (b = 0; b < nb; b++) vals.push(spec.db[c][b]);
    var sorted = vals.slice().sort(function (a, z) { return a - z; });
    var q = function (p) { return sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]; };
    var lo = opt(o, 'lo', q(0.05)), hi = opt(o, 'hi', q(0.995));
    if (hi <= lo) hi = lo + 1;
    // draw at data resolution, then scale up without smoothing
    var off = document.createElement('canvas'); off.width = nc; off.height = nb;
    var octx = off.getContext('2d'), img = octx.createImageData(nc, nb);
    for (c = 0; c < nc; c++) for (b = 0; b < nb; b++) {
      var rgb = pal(clamp((spec.db[c0 + c][b] - lo) / (hi - lo), 0, 1)), k = ((nb - 1 - b) * nc + c) * 4;
      img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = 255;
    }
    octx.putImageData(img, 0, 0);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    // the range may start/end inside a column: crop the source so the time axis stays exact
    var sx = from / spec.step - c0, sw = (to - from) / spec.step;
    ctx.drawImage(off, sx, 0, Math.min(sw, nc - sx), nb, 0, 0, canvas.width, canvas.height);
    return { lo: lo, hi: hi };
  };

  // ---------- 9. stretches ----------
  NW.stretches = function (events, o) {
    var kind = opt(o, 'kind', 'snore'), gap = opt(o, 'gap', 90), min = opt(o, 'min', 120), out = [], cur = null;
    function flush() { if (cur && cur.end - cur.start >= min) out.push(cur); }
    events.forEach(function (e) {
      if (e.kind !== kind) return;
      if (cur && e.start - cur.end < gap) {
        cur.end = Math.max(cur.end, e.end); cur.count++; cur.peak = Math.max(cur.peak, e.peakExcess);
      } else {
        flush(); cur = { start: e.start, end: e.end, count: 1, peak: e.peakExcess };
      }
    });
    flush();
    return out;
  };

  // ---------- 10. density ----------
  NW.density = function (events, o) {
    var kind = opt(o, 'kind', 'snore'), from = opt(o, 'from', 0), to = opt(o, 'to', N.duration), n = opt(o, 'bins', 100);
    var out = []; for (var i = 0; i < n; i++) out.push(0);
    events.forEach(function (e) {
      if (e.kind !== kind || e.start < from || e.start >= to) return;
      out[Math.min(n - 1, Math.floor((e.start - from) / (to - from) * n))]++;
    });
    return out;
  };

  // ---------- 11. fmtDur ----------
  NW.fmtDur = function (s) {
    if (s >= 3600) {
      var tm = Math.round(s / 60);
      return Math.floor(tm / 60) + ' h ' + (tm % 60) + ' m';
    }
    if (s >= 60) return Math.round(s / 60) + ' m';
    var v = Math.round(s * 10) / 10;
    return v + ' s';
  };

  // ---------- 12. clip time ----------
  NW.clipT = function (s) { return N.clip.start + s; };
  NW.clipClock = function (s, opts) { return NW.clock(NW.clipT(s), opts); };

  // ---------- 13. bracketPath ----------
  // |<---->| dimension line with small arrowheads.
  NW.bracketPath = function (x0, x1, y, tick) {
    tick = tick === undefined ? 6 : tick;
    var a = Math.min(tick * 0.6, Math.abs(x1 - x0) / 4);
    return 'M' + pt(x0, y - tick) + 'V' + r1(y + tick) + 'M' + pt(x1, y - tick) + 'V' + r1(y + tick) +
      'M' + pt(x0, y) + 'H' + r1(x1) +
      'M' + pt(x0 + a, y - a / 2) + 'L' + pt(x0, y) + 'L' + pt(x0 + a, y + a / 2) +
      'M' + pt(x1 - a, y - a / 2) + 'L' + pt(x1, y) + 'L' + pt(x1 - a, y + a / 2);
  };

  // ---------- 14. hand-drawn marks ----------
  function rng(seed) {                                // mulberry32: deterministic
    var a = (seed === undefined ? 1 : seed) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Smooth curve through points using quadratic segments between midpoints.
  function smooth(p) {
    var d = 'M' + pt(p[0][0], p[0][1]);
    for (var i = 1; i < p.length - 1; i++) {
      d += 'Q' + pt(p[i][0], p[i][1]) + ' ' + pt((p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    }
    return d + 'L' + pt(p[p.length - 1][0], p[p.length - 1][1]);
  }
  NW.roughLine = function (x0, y0, x1, y1, o) {
    var rnd = rng(opt(o, 'seed', 1)), wob = opt(o, 'wobble', 1.2);
    var dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / len, ny = dx / len;
    var n = Math.max(2, Math.round(len / 14)), bow = (rnd() - 0.5) * wob * 2, p = [];
    for (var i = 0; i <= n; i++) {
      var f = i / n, off = bow * Math.sin(Math.PI * f) + (i === 0 || i === n ? 0 : (rnd() - 0.5) * wob);
      p.push([x0 + dx * f + nx * off, y0 + dy * f + ny * off]);
    }
    return smooth(p);
  };
  NW.roughEllipse = function (cx, cy, rx, ry, o) {
    var rnd = rng(opt(o, 'seed', 1)), wob = opt(o, 'wobble', 1.5), over = opt(o, 'overshoot', 0.15);
    var a0 = rnd() * Math.PI * 2, sweep = Math.PI * 2 * (1 + over), n = Math.max(12, Math.round(sweep / 0.35)), p = [];
    for (var i = 0; i <= n; i++) {
      var f = i / n, a = a0 + sweep * f;
      var drift = 1 + 0.06 * f;                       // second pass lands slightly outside the start, like a pen
      p.push([cx + Math.cos(a) * (rx * drift) + (rnd() - 0.5) * wob, cy + Math.sin(a) * (ry * drift) + (rnd() - 0.5) * wob]);
    }
    return smooth(p);
  };

  // ---------- markup helpers ----------
  NW.svg = function (tag, attrs, children) {
    var s = '<' + tag;
    for (var k in attrs || {}) {
      if (attrs[k] === undefined || attrs[k] === null || attrs[k] === false) continue;
      s += ' ' + k + '="' + String(attrs[k]).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '"';
    }
    return s + '>' + (children || '') + '</' + tag + '>';
  };
  NW.el = function (html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstChild;
  };

  window.NW = NW;
})();
