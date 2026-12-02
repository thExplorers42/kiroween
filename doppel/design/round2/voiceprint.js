/**
 * voiceprint: a deterministic guilloche rosette drawn from how a message is written.
 * Features (names follow lib/style.ts), each scaled to 0..1:
 *   words, wordLen, lower, period, excl, quest, emoji, stretch, laugh, contract.
 * Mapping to a hypotrochoid x=(R-r)cos t + d cos(((R-r)/r) t), t in [0, 2*pi*turns]:
 *   lobes k      = 4..11   from mean word length and word count (long words, more lobes)
 *   turns q      = 1..3    from laughs and stretched letters (loose, playful text winds more)
 *   inner radius = r = R*q/k, shrunk by lowercase share (all-lowercase gives a tighter ring)
 *   pen offset d = r * (0.5..1.6) from final period, ! and ? (formal and emphatic reach further out)
 *   wobble       = radial ripple from emoji, stretch and contractions; its phase uses a text hash
 * A second, thinner rosette (lobes from ! and ?) is layered when the text has any of them.
 * The hash only nudges the ripple phase by a few degrees, so same style stays visibly similar.
 * Everything is a pure function of the input: no Math.random.
 */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const CONTRACTIONS = /^(im|dont|cant|wont|ive|youre|thats|didnt|isnt|doesnt|ill|id|hes|shes|theyre|wasnt)$/;
const LAUGH = /^(l+o+l+|lmf?ao+|(?:ha){2,}h?|(?:he){2,}|(?:ja){2,}|hah+a+h*)$/;
const EMOJI = /\p{Extended_Pictographic}/gu;

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

const KEYS = ['words', 'wordLen', 'lower', 'period', 'excl', 'quest', 'emoji', 'stretch', 'laugh', 'contract'];

function features(text) {
  const t = String(text || '').trim();
  const words = (t.replace(/https?:\/\/\S+/g, ' ').match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || []);
  const n = Math.max(1, words.length);
  const letters = t.match(/\p{L}/gu) || [];
  const lowers = letters.filter((c) => c === c.toLowerCase() && c !== c.toUpperCase());
  const lw = words.map((w) => w.toLowerCase());
  const count = (re) => (t.match(re) || []).length;
  const meanLen = words.reduce((a, w) => a + w.length, 0) / n;
  return {
    words: clamp(Math.log2(1 + words.length) / 6),
    wordLen: clamp((meanLen - 2) / 6),
    lower: letters.length ? lowers.length / letters.length : 1,
    period: /\.\s*$/.test(t) ? 1 : 0,
    excl: clamp(count(/!/g) / 3),
    quest: clamp(count(/\?/g) / 3),
    emoji: clamp(count(EMOJI) / 3),
    stretch: clamp(words.filter((w) => /(\p{L})\1\1/u.test(w)).length / 2),
    laugh: clamp(lw.filter((w) => LAUGH.test(w)).length / 2),
    contract: clamp(lw.filter((w) => CONTRACTIONS.test(w)).length / 2),
  };
}

const vec = (f) => KEYS.map((k) => f[k]);

function render(f, seed, opts = {}) {
  const color = opts.color || '#111';
  const weight = opts.weight ?? 1.2;
  const R = 78;
  const k = 4 + Math.round(clamp(f.wordLen * 0.7 + f.words * 0.5, 0, 1) * 7);
  const q = 1 + Math.round(clamp((f.laugh + f.stretch) / 2) * 2);
  const kk = Math.max(k, q + 2);
  const r = (R * q / kk) * (1 - 0.25 * f.lower);
  const rr = R * q / kk;
  const d = rr * (0.5 + 1.1 * clamp(f.period * 0.4 + f.excl * 0.4 + f.quest * 0.4));
  const wob = 1.5 + 7 * clamp(f.emoji * 0.5 + f.stretch * 0.3 + f.contract * 0.4);
  const wm = 5 + Math.round(f.contract * 6);
  const ph = seed * 0.35;
  const path = (K, Rr, D, W, M, turns, p0) => {
    const rin = Rr * turns / K, steps = 720 * turns, pts = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2 * turns;
      let x = (Rr - rin) * Math.cos(t) + D * Math.cos(((Rr - rin) / rin) * t);
      let y = (Rr - rin) * Math.sin(t) - D * Math.sin(((Rr - rin) / rin) * t);
      const m = Math.hypot(x, y) || 1, s = 1 + (W * Math.sin(M * t / turns + p0)) / 100;
      pts.push(`${(100 + x * s * (R / (Rr - rin + D)) * 0.95 * (m / m)).toFixed(2)},${(100 + y * s * (R / (Rr - rin + D)) * 0.95).toFixed(2)}`);
    }
    return `M${pts.join('L')}Z`;
  };
  void r;
  let svg = `<path d="${path(kk, R, d, wob, wm, q, ph)}"/>`;
  const marks = f.excl + f.quest;
  if (marks > 0) {
    const k2 = 3 + Math.round(clamp(marks / 2) * 5);
    svg += `<path stroke-width="${(weight * 0.6).toFixed(2)}" d="${path(Math.max(k2, 3), R * 0.55, R * 0.55 * 0.5 * (1 + f.excl), wob * 0.5, wm, 1, ph + 1)}"/>`;
  }
  svg += `<circle cx="100" cy="100" r="${(3 + 5 * f.words).toFixed(1)}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" fill="none" stroke="${color}" stroke-width="${weight}" stroke-linejoin="round">${svg}</svg>`;
}

/** Print for one message. */
export function voiceprint(text, opts) {
  return render(features(text), hash(String(text || '')), opts);
}

/** Reference print for a person: features averaged over their messages, no per-text jitter. */
export function profilePrint(messages, opts) {
  const fs = (messages || []).map(features);
  const avg = {};
  for (const k of KEYS) avg[k] = fs.length ? fs.reduce((a, f) => a + f[k], 0) / fs.length : 0;
  return render(avg, 0, opts);
}

/** 0..1 closeness of two texts' feature vectors (1 minus scaled RMS distance). */
export function similarity(a, b) {
  const x = vec(features(a)), y = vec(features(b));
  const rms = Math.sqrt(x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0) / x.length);
  return clamp(1 - rms * 2);
}
