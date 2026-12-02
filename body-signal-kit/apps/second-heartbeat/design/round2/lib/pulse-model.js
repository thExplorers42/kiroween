/*
 * Second Heartbeat, Round 2 prototypes: the pulse model.
 *
 * A browser port of the real app maths, so every trace on screen is genuine:
 *   engine/src/signal/random.ts   mulberry32 + gaussian (same seed, same numbers)
 *   engine/src/demo/ppg.ts        PPG pulse shape: systolic peak at 0.12 s, diastolic
 *                                 wave at 0.42 s, beat-to-beat jitter, baseline wander, noise
 *   apps/second-heartbeat/src/coach.ts   session script (20 s before, 120 s breathe, 20 s after),
 *                                 4 s in / 6 s out breath clock, the other heart's sync rules
 *   apps/second-heartbeat/src/paper.ts   phantomShape: the other heart's pulse after its beat
 *
 * Classic script (works from file://). Exposes window.SH.
 */
(function () {
  'use strict';

  /* ---------- engine/src/signal/random.ts ---------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gaussian(rand) {
    const u = Math.max(rand(), 1e-12), v = rand();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /* ---------- engine/src/demo/ppg.ts + paper.ts phantomShape ---------- */
  /** Pulse shape s seconds after a beat. Widths are fixed in time, like a real artery. */
  function pulseShape(s) {
    if (s < 0) return 0;
    return Math.exp(-((s - 0.12) ** 2) / (2 * 0.06 ** 2)) + 0.4 * Math.exp(-((s - 0.42) ** 2) / (2 * 0.09 ** 2));
  }

  /* ---------- apps/second-heartbeat/src/coach.ts ---------- */
  const SCRIPT = { baseline: 20, paced: 120, after: 20 };
  const BREATH = { inhale: 4, exhale: 6 };
  const SYNC = { within: 3, hold: 10, step: 2, maxDrop: 14, floor: 50, startBelow: 8 };
  const TOTAL = SCRIPT.baseline + SCRIPT.paced + SCRIPT.after;

  function breathAt(tPaced) {
    const cycle = BREATH.inhale + BREATH.exhale;
    const c = ((tPaced % cycle) + cycle) % cycle;
    return c < BREATH.inhale
      ? { inhale: true, progress: c / BREATH.inhale, secondsLeft: Math.ceil(BREATH.inhale - c) }
      : { inhale: false, progress: (c - BREATH.inhale) / BREATH.exhale, secondsLeft: Math.ceil(cycle - c) };
  }
  function phaseAt(s) {
    if (s < SCRIPT.baseline) return 'before';
    if (s < SCRIPT.baseline + SCRIPT.paced) return 'breathe';
    if (s < TOTAL) return 'after';
    return 'done';
  }
  const smooth = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };

  /** 0..1 lung fill for the paced breath: rises over 4 s, falls over 6 s, eased at both ends. */
  function lung(tPaced) {
    const b = breathAt(tPaced);
    return b.inhale ? smooth(b.progress) : 1 - smooth(b.progress);
  }

  /**
   * One session, simulated at a fixed 30 Hz so any moment can be reproduced exactly
   * (screenshots use ?t=64). Call advanceTo(t) with any t; it only ever moves forward.
   *
   * Your heart: rest rate with respiratory sinus arrhythmia (faster on the in-breath),
   * settling as you follow the slow breath. The other heart arrives when breathing
   * starts, 8 bpm below your resting rate, and follows coach.ts: in step (within 3 bpm)
   * for 10 s and it slows by 2, never more than 14 below your rest; while in step its
   * beat phase is pulled toward yours, so the two pulses really line up.
   */
  class Session {
    constructor(opts = {}) {
      this.fs = 30;
      this.rest = opts.rest ?? 76;
      this.arrives = opts.arrives ?? SCRIPT.baseline; // Infinity = the other heart never comes
      this.settle = opts.settle ?? 13;                 // how far your rate can come down
      this.rand = mulberry32(opts.seed ?? 7);
      this.t = 0; this.i = 0;
      this.you = []; this.other = []; this.lungs = [];
      this.youPhase = 0; this.wander = 0;
      this.youBeats = []; this.otherBeats = [];
      this.bpmEma = this.rest;
      this.phantom = null; this.otherPhase = 0;
      this.inStepFor = 0; this.timeInStep = 0; this.steps = 0;
      this.lastYouBeat = null;
      this.wobble = opts.wobble ?? [47, 50.5]; // a few seconds of finger movement, as happens in real use
    }
    /**
     * Signal quality at time s, after engine/src/signal/pulse.ts: nothing for the first
     * seconds (warm-up), then placement x SNR x agreement, mapped to the same labels
     * (searching / poor / fair / good). A finger wobble drops it to poor and the trace
     * gets noisy, so the UI has to be honest about it.
     */
    quality(s) {
      if (s < 4) return { q: 0, label: 'searching', hint: 'Reading your pulse' };
      if (s >= this.wobble[0] && s < this.wobble[1]) return { q: 0.3, label: 'poor', hint: 'Hold still' };
      const warm = smooth((s - 4) / 5);
      const after = s >= this.wobble[1] ? smooth((s - this.wobble[1]) / 3) : 1;
      const q = Math.min(0.92, (0.44 + 0.41 * warm) * (0.55 + 0.45 * after) + 0.05 * Math.sin(s * 0.31));
      const label = q >= 0.65 ? 'good' : q >= 0.4 ? 'fair' : 'poor';
      return { q, label, hint: label === 'good' ? '' : 'Keep holding' };
    }
    /** Your instantaneous heart rate at time s. */
    hr(s) {
      const tp = s - SCRIPT.baseline;
      let base = this.rest, rsa;
      if (s < SCRIPT.baseline || this.arrives === Infinity) {
        rsa = Math.sin((s / 4) * 2 * Math.PI) * 1.4; // own breathing, about 15 a minute
      } else {
        base = this.rest - this.settle * smooth(tp / 95);
        rsa = (lung(tp) * 2 - 1) * 3.2;
      }
      return base + rsa;
    }
    step() {
      const dt = 1 / this.fs;
      const s = this.t;
      const hr = this.hr(s);
      // ppg.ts: beat-to-beat jitter on the phase increment
      const prevPhase = this.youPhase;
      this.youPhase += dt * (hr / 60) * (1 + 0.03 * gaussian(this.rand) * Math.sqrt(dt * 30) * 0.3);
      if (Math.floor(this.youPhase) > Math.floor(prevPhase)) { this.youBeats.push(s); this.lastYouBeat = s; }
      const since = (this.youPhase % 1) * (60 / hr);
      this.wander += gaussian(this.rand) * 0.02 - this.wander * 0.01;
      const shaky = s >= this.wobble[0] && s < this.wobble[1];
      const noise = 0.025 * gaussian(this.rand) * (shaky ? 7 : 1) + (shaky ? 0.25 * Math.sin(s * 5.3) : 0);
      // What the app draws is the 0.5-8 Hz "shape" band, so slow drift is mostly gone.
      this.you.push(pulseShape(since) + this.wander * 0.06 + noise);
      // measured rate: the estimator's smoothed reading (about 4 s of memory)
      this.bpmEma += (hr - this.bpmEma) * (dt / 4);

      // the other heart
      let ov = null;
      if (s >= this.arrives) {
        if (this.phantom === null) this.phantom = Math.max(SYNC.floor, this.rest - SYNC.startBelow);
        const pPrev = this.otherPhase;
        this.otherPhase += dt * (this.phantom / 60);
        if (Math.floor(this.otherPhase) > Math.floor(pPrev)) this.otherBeats.push(s);
        const phase = phaseAt(s);
        if (phase === 'breathe') {
          const gap = this.bpmEma - this.phantom;
          if (Math.abs(gap) <= SYNC.within) {
            this.inStepFor += dt; this.timeInStep += dt;
            if (this.lastYouBeat !== null) {
              const sinceYou = (s - this.lastYouBeat) * (this.phantom / 60);
              const f = this.otherPhase % 1;
              let err = f - sinceYou; err -= Math.round(err);
              this.otherPhase -= err * 0.02;
            }
            if (this.inStepFor >= SYNC.hold && this.phantom - SYNC.step >= Math.max(SYNC.floor, this.rest - SYNC.maxDrop)) {
              this.phantom -= SYNC.step; this.steps++; this.inStepFor = 0;
            }
          } else {
            this.inStepFor = Math.max(0, this.inStepFor - dt * 2);
          }
        }
        ov = pulseShape((this.otherPhase % 1) * (60 / this.phantom)) + 0.006 * gaussian(this.rand);
      }
      this.other.push(ov);
      this.lungs.push(s >= SCRIPT.baseline && s < SCRIPT.baseline + SCRIPT.paced ? lung(s - SCRIPT.baseline) : 0.5 + 0.12 * Math.sin((s / 4) * 2 * Math.PI));
      this.i++; this.t = this.i / this.fs;
    }
    advanceTo(t) {
      const target = Math.floor(t * this.fs);
      let guard = 0;
      while (this.i < target && guard++ < 30 * 200) this.step();
      return this;
    }
    /** Samples for [t - seconds, t] (oldest first). key: 'you' | 'other' | 'lungs'. */
    window(key, seconds, t = this.t) {
      const end = Math.min(this.i, Math.floor(t * this.fs));
      const start = Math.max(0, end - Math.floor(seconds * this.fs));
      return this[key].slice(start, end);
    }
    /** Everything a screen needs to say, at the current time. */
    state() {
      const s = this.t;
      const phase = phaseAt(s);
      const youBpm = Math.round(this.bpmEma);
      const otherBpm = this.phantom === null ? null : Math.round(this.phantom);
      const gap = otherBpm === null ? null : youBpm - otherBpm;
      const tp = s - SCRIPT.baseline;
      const breath = phase === 'breathe' ? breathAt(tp) : null;
      const left = phase === 'before' ? SCRIPT.baseline - s : phase === 'breathe' ? SCRIPT.baseline + SCRIPT.paced - s : Math.max(0, TOTAL - s);
      const qa = this.quality(s);
      return {
        t: s, phase, youBpm,
        quality: qa.q, label: qa.label, hint: qa.hint,
        /** honest error bar in bpm: about +-3 on a good signal, wider as quality drops */
        plusMinus: Math.round(2 + (1 - qa.q) * 8), otherBpm, gap, breath, left,
        lung: this.lungs.length ? this.lungs[this.lungs.length - 1] : 0.5,
        inStep: gap !== null && Math.abs(gap) <= SYNC.within && phase === 'breathe',
        sinceArrival: s - this.arrives,
        steps: this.steps, timeInStep: this.timeInStep,
        lastYouBeat: this.youBeats.length ? this.youBeats[this.youBeats.length - 1] : -1,
        lastOtherBeat: this.otherBeats.length ? this.otherBeats[this.otherBeats.length - 1] : -1,
      };
    }
  }

  /** 1 at a beat, decaying over ~0.35 s: drives a nib or a character's "thump". */
  function thump(now, beatAt) {
    if (beatAt < 0) return 0;
    const d = now - beatAt - 0.12; // peak of the pulse wave, not the foot
    return d < -0.12 ? 0 : Math.exp(-Math.max(0, d) / 0.18) * (d < 0 ? 1 + d / 0.12 : 1);
  }

  /** m:ss */
  function clock(sec) {
    const s = Math.max(0, Math.ceil(sec));
    return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  }

  /**
   * Page clock shared by every prototype. ?t=64 freezes the session at 64 s (for
   * screenshots); ?screen=core|first|arrival picks the screen. Reduced motion: the
   * caller redraws once a second instead of every frame.
   */
  function pageClock() {
    const q = new URLSearchParams(location.search);
    const frozen = q.has('t') ? parseFloat(q.get('t')) : null;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let origin = performance.now() / 1000, offset = 0;
    return {
      frozen, reduce, screen: q.get('screen') || 'first',
      now() { return frozen !== null ? frozen : performance.now() / 1000 - origin + offset; },
      restart(at = 0) { origin = performance.now() / 1000; offset = at; },
    };
  }

  /** requestAnimationFrame loop that respects frozen time and reduced motion. */
  function loop(draw, clk) {
    if (clk.frozen !== null) { requestAnimationFrame(() => draw(clk.now())); return; }
    if (clk.reduce) { draw(clk.now()); setInterval(() => draw(clk.now()), 1000); return; }
    const tick = () => { if (!document.hidden) draw(clk.now()); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  /** Canvas sized to its CSS box at devicePixelRatio (capped at 2). */
  function fitCanvas(canvas) {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: r.width, h: r.height };
  }

  /** Blink amount 0..1 with its own rhythm per seed, sometimes a double blink (after signet's motion.ts). */
  function blinkAt(t, seed) {
    const period = 3.2 + (seed % 5) * 0.55;
    const c = (t + seed * 1.37) % period;
    const one = (x) => (x > 0 && x < 0.16 ? Math.sin((x / 0.16) * Math.PI) : 0);
    const dbl = Math.floor((t + seed * 1.37) / period) % 3 === 1;
    return Math.max(one(c), dbl ? one(c - 0.24) : 0);
  }

  window.SH = { mulberry32, gaussian, pulseShape, breathAt, phaseAt, lung, smooth, SCRIPT, BREATH, SYNC, TOTAL, Session, thump, clock, pageClock, loop, fitCanvas, blinkAt };
})();
