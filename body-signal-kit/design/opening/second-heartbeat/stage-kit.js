/* stage-kit.js — painted-stage helpers for Kiroween openings. No dependencies, ~4 KB.
   Copy this file next to a page and load it with <script src="stage-kit.js"></script>.

   What it gives you (window.StageKit):
     mount(opts)      fixed 1600x900 stage: letterboxed on landscape, focal crop + dock below on portrait
     spot/moveSpot    radial darkness mask that follows the subject (CSS vars --sx --sy --sr)
     flash(color)     one full-stage flash for the key beat (skipped under reduced motion)
     on12(fn)         12 fps stop-motion ticker for idle motion (1 fps "still" ticks under reduced motion)
     tween(ms, step)  hand-written tween on rAF; returns a Promise
     patch(...)       a feathered piece of the plate you can move (blinks, breathing, drift)
     reduced          true when the visitor prefers reduced motion
*/
(function () {
  'use strict';
  var W = 1600, H = 900;
  var reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  var ease = {
    linear: function (t) { return t; },
    outCubic: function (t) { return 1 - Math.pow(1 - t, 3); },
    inOutSine: function (t) { return -(Math.cos(Math.PI * t) - 1) / 2; },
    outBack: function (t) { var c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    step12: function (t) { return Math.round(t * 12) / 12; } // stop-motion steps inside a tween
  };

  /* ---- clock: tweens on rAF, idle on a 12 fps ticker ---- */
  var tweens = [], tickers = [], last = 0, acc = 0, t0 = performance.now();
  function frame(now) {
    var dt = Math.min(50, now - (last || now)); last = now;
    for (var i = tweens.length - 1; i >= 0; i--) {
      var tw = tweens[i]; tw.t += dt;
      var p = Math.min(1, tw.t / tw.dur); tw.step(tw.ease(p));
      if (p >= 1) { tweens.splice(i, 1); tw.done(); }
    }
    acc += dt;
    var period = reduced ? 1000 : 1000 / 12;
    if (acc >= period) {
      acc %= period;
      var s = (now - t0) / 1000;
      for (var j = 0; j < tickers.length; j++) tickers[j](s, reduced);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function tween(dur, step, e) {
    var fn = typeof e === 'function' ? e : (ease[e] || ease.outCubic);
    if (reduced && dur > 0) dur = Math.min(dur, 200);
    return new Promise(function (res) { tweens.push({ t: 0, dur: dur, step: step, ease: fn, done: res }); });
  }
  function on12(fn) { tickers.push(fn); fn(0, reduced); }
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ---- spotlight: a .dark layer whose radial gradient reads --sx --sy --sr ---- */
  function spot(el, x, y, r) {
    el.style.setProperty('--sx', x + 'px'); el.style.setProperty('--sy', y + 'px'); el.style.setProperty('--sr', r + 'px');
    el._s = { x: x, y: y, r: r };
  }
  function moveSpot(el, x, y, r, dur) {
    var a = el._s || { x: x, y: y, r: r };
    return tween(dur || 900, function (e) { spot(el, lerp(a.x, x, e), lerp(a.y, y, e), lerp(a.r, r, e)); }, 'inOutSine');
  }

  /* ---- flash: one per key beat ---- */
  function flash(color, dur) {
    var f = document.getElementById('flash');
    if (!f || reduced) return Promise.resolve();
    f.style.background = color || '#fff';
    return tween(dur || 420, function (e) { f.style.opacity = String((1 - e) * 0.9); }, 'outCubic');
  }

  /* ---- patch: a movable, feathered piece of the plate ----
     patch(stage, src, x, y, w, h, {feather: 0..0.5, shape: 'ellipse'|'rect'})
     Moving the returned element shows the plate's own pixels moving (blink, breathe, drift). */
  function patch(parent, src, x, y, w, h, o) {
    o = o || {};
    var el = document.createElement('div');
    el.className = 'patch';
    var f = o.feather == null ? 0.25 : o.feather;
    var mask = o.shape === 'rect'
      ? 'linear-gradient(90deg,transparent,#000 ' + f * 100 + '%,#000 ' + (100 - f * 100) + '%,transparent),linear-gradient(transparent,#000 ' + f * 100 + '%,#000 ' + (100 - f * 100) + '%,transparent)'
      : 'radial-gradient(closest-side,#000 ' + (100 - f * 200) + '%,transparent)';
    Object.assign(el.style, {
      position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px',
      backgroundImage: 'url(' + src + ')', backgroundSize: W + 'px ' + H + 'px',
      backgroundPosition: (-x) + 'px ' + (-y) + 'px', pointerEvents: 'none',
      webkitMaskImage: mask, maskImage: mask
    });
    if (o.shape === 'rect') { el.style.webkitMaskComposite = 'source-in'; el.style.maskComposite = 'intersect'; }
    if (o.offset) el.style.backgroundPosition = (-x - o.offset[0]) + 'px ' + (-y - o.offset[1]) + 'px';
    parent.appendChild(el);
    return el;
  }

  /* ---- layout ----
     mount({ crop:[x,y,w,h], dock:{x,y,w}, portraitMax:0.62, portraitMin:0.4, split:null })
     Landscape, letterbox (default): the stage is scaled to fit and centred; #dock lives inside the stage at dock.x/y/w.
     Landscape, split ({split:{side:'left'|'right', w:0.42, min:420, max:620, fit:'cover'|'contain', pad:32}, cropL:[x,y,w,h]}):
       #dock is a real page column on one side (it scrolls if it must); #view fills the rest with the plate cropped to
       cropL (cover), or shows cropL (default: the whole plate) whole, as a framed panel (contain).
       Use it when the app's own desktop screen is already "copy beside a visual".
     Portrait: #view is the top part of the screen showing the plate cropped to `crop` (cover),
       #dock flows below it with real phone type sizes. Nothing important should sit outside `crop`. */
  var cfg = null, mounted = false;
  function mount(opts) {
    cfg = opts; mounted = true;
    fit();
    addEventListener('resize', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
    return api;
  }
  function cover(c, vw, vh) {
    var s = Math.max(vw / c[2], vh / c[3]);
    var left = vw / 2 - (c[0] + c[2] / 2) * s, top = vh / 2 - (c[1] + c[3] / 2) * s;
    return [s, Math.min(0, Math.max(vw - W * s, left)), Math.min(0, Math.max(vh - H * s, top))];
  }
  function clear(el, keys) { keys.forEach(function (k) { el.style[k] = ''; }); }
  function fit() {
    if (!mounted) return;
    var body = document.body, stage = document.getElementById('stage'), view = document.getElementById('view'), dock = document.getElementById('dock');
    var vw = innerWidth, vh = innerHeight, portrait = vh > vw * 1.05, split = !portrait && !!cfg.split;
    body.classList.toggle('portrait', portrait);
    body.classList.toggle('landscape', !portrait);
    body.classList.toggle('split', split);
    var s, left, top, r;
    clear(dock, ['left', 'top', 'width', 'bottom', 'right', 'minHeight', 'height']);
    clear(view, ['left', 'width', 'height', 'position', 'top']);
    if (split) {
      var sp = cfg.split, dw = Math.round(Math.max(sp.min || 420, Math.min(sp.max || 620, vw * (sp.w || 0.42))));
      if (dock.parentNode !== body) body.appendChild(dock);
      Object.assign(dock.style, { position: 'fixed', top: '0px', height: vh + 'px', width: dw + 'px' });
      dock.style[sp.side === 'right' ? 'right' : 'left'] = '0px';
      var ax = sp.side === 'right' ? 0 : dw, aw = vw - dw;
      if (sp.fit === 'contain') { // the whole plate as a framed panel beside the column
        var pad = sp.pad == null ? 32 : sp.pad;
        var cc = cfg.cropL || [0, 0, W, H];
        s = Math.min((aw - 2 * pad) / cc[2], (vh - 2 * pad) / cc[3]); left = -cc[0] * s; top = -cc[1] * s;
        Object.assign(view.style, { position: 'fixed', width: cc[2] * s + 'px', height: cc[3] * s + 'px',
          left: ax + (aw - cc[2] * s) / 2 + 'px', top: (vh - cc[3] * s) / 2 + 'px' });
      } else {
        Object.assign(view.style, { position: 'fixed', top: '0px', height: vh + 'px', width: aw + 'px', left: ax + 'px' });
        r = cover(cfg.cropL || cfg.crop, aw, vh); s = r[0]; left = r[1]; top = r[2];
      }
    } else if (!portrait) {
      s = Math.min(vw / W, vh / H);
      left = (vw - W * s) / 2; top = (vh - H * s) / 2;
      if (dock.parentNode !== stage) stage.appendChild(dock);
      var d = cfg.dock;
      Object.assign(dock.style, { left: d.x + 'px', top: d.y + 'px', width: d.w + 'px' });
      view.style.height = vh + 'px';
    } else {
      if (dock.parentNode !== body) body.appendChild(dock);
      dock.style.position = '';
      var dh = dock.offsetHeight;
      var ph = Math.round(Math.max(vh * (cfg.portraitMin || 0.4), Math.min(vh * (cfg.portraitMax || 0.62), vh - dh)));
      view.style.height = ph + 'px';
      dock.style.minHeight = (vh - ph) + 'px';
      r = cover(cfg.crop, vw, ph); s = r[0]; left = r[1]; top = r[2];
    }
    if (!split) dock.style.position = portrait ? '' : 'absolute';
    stage.style.transform = 'translate(' + left + 'px,' + top + 'px) scale(' + s + ')';
    api.scale = s; api.portrait = portrait; api.split = split;
    if (cfg.onFit) cfg.onFit(portrait, s, split);
  }

  var api = { W: W, H: H, reduced: reduced, ease: ease, tween: tween, on12: on12, lerp: lerp, wait: wait,
    spot: spot, moveSpot: moveSpot, flash: flash, patch: patch, mount: mount, fit: fit, scale: 1, portrait: false };
  window.StageKit = api;
})();
