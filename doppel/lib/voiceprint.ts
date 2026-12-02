// Voiceprint: a deterministic guilloche rosette drawn from how a message is written.
// Ported from design/round2/voiceprint.js (the Round 2 "Voiceprints" concept, written with Kiro).
// Pure functions, no Math.random: the same text always draws the same print, and texts written
// the same way draw visibly similar prints. Runs on the server (room reference print) and in the browser.

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const CONTRACTIONS = /^(im|dont|cant|wont|ive|youre|thats|didnt|isnt|doesnt|ill|id|hes|shes|theyre|wasnt)$/;
const LAUGH = /^(l+o+l+|lmf?ao+|(?:ha){2,}h?|(?:he){2,}|(?:ja){2,}|hah+a+h*)$/;
const EMOJI = /\p{Extended_Pictographic}/gu;

export const PRINT_KEYS = ["words", "wordLen", "lower", "period", "excl", "quest", "emoji", "stretch", "laugh", "contract"] as const;
export type PrintKey = (typeof PRINT_KEYS)[number];
export type PrintFeatures = Record<PrintKey, number>;

export function textHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}

export function printFeatures(text: string): PrintFeatures {
  const t = String(text || "").trim();
  const words = t.replace(/https?:\/\/\S+/g, " ").match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) || [];
  const n = Math.max(1, words.length);
  const letters = t.match(/\p{L}/gu) || [];
  const lowers = letters.filter((c) => c === c.toLowerCase() && c !== c.toUpperCase());
  const lw = words.map((w) => w.toLowerCase().replace(/['’]/g, ""));
  const count = (re: RegExp) => (t.match(re) || []).length;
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

/** Features averaged over many messages: a person's reference print. */
export function averageFeatures(texts: string[]): PrintFeatures {
  const fs = texts.filter((t) => t && t.trim()).map(printFeatures);
  const out = {} as PrintFeatures;
  for (const k of PRINT_KEYS) out[k] = fs.length ? fs.reduce((a, f) => a + f[k], 0) / fs.length : 0;
  return out;
}

/** SVG path data (viewBox 0 0 200 200) for a set of features. seed only nudges the ripple phase. */
export function printPaths(f: PrintFeatures, seed = 0): { main: string; inner: string | null; dot: number } {
  const R = 78;
  const k = 4 + Math.round(clamp(f.wordLen * 0.7 + f.words * 0.5) * 7);
  const q = 1 + Math.round(clamp((f.laugh + f.stretch) / 2) * 2);
  const kk = Math.max(k, q + 2);
  const rr = (R * q) / kk;
  const d = rr * (0.5 + 1.1 * clamp(f.period * 0.4 + f.excl * 0.4 + f.quest * 0.4));
  const wob = 1.5 + 7 * clamp(f.emoji * 0.5 + f.stretch * 0.3 + f.contract * 0.4);
  const wm = 5 + Math.round(f.contract * 6);
  const ph = seed * 0.35;
  const path = (K: number, Rr: number, D: number, W: number, M: number, turns: number, p0: number) => {
    const rin = (Rr * turns) / K;
    const steps = 360 * turns;
    const scale = (R / (Rr - rin + D)) * 0.95;
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2 * turns;
      const x = (Rr - rin) * Math.cos(t) + D * Math.cos(((Rr - rin) / rin) * t);
      const y = (Rr - rin) * Math.sin(t) - D * Math.sin(((Rr - rin) / rin) * t);
      const s = 1 + (W * Math.sin((M * t) / turns + p0)) / 100;
      pts.push(`${(100 + x * s * scale).toFixed(1)},${(100 + y * s * scale).toFixed(1)}`);
    }
    return `M${pts.join("L")}Z`;
  };
  const main = path(kk, R, d, wob, wm, q, ph);
  const marks = f.excl + f.quest;
  let inner: string | null = null;
  if (marks > 0) {
    const k2 = 3 + Math.round(clamp(marks / 2) * 5);
    inner = path(Math.max(k2, 3), R * 0.55, R * 0.55 * 0.5 * (1 + f.excl), wob * 0.5, wm, 1, ph + 1);
  }
  return { main, inner, dot: 3 + 5 * f.words };
}

/** 0..1 closeness of two feature sets (1 minus scaled RMS distance). */
export function printSimilarity(a: PrintFeatures, b: PrintFeatures): number {
  const rms = Math.sqrt(PRINT_KEYS.reduce((s, k) => s + (a[k] - b[k]) ** 2, 0) / PRINT_KEYS.length);
  return clamp(1 - rms * 2);
}

/** Plain-words summary of a reference print: "lowercase, no full stops, short". */
export function printSummary(f: PrintFeatures): string {
  const bits: string[] = [];
  // `lower` is the share of lowercase letters, so ordinary sentence case still scores about 0.9.
  if (f.lower >= 0.97) bits.push("lowercase");
  else bits.push("proper capitals");
  if (f.period < 0.25) bits.push("no full stops");
  else if (f.period > 0.6) bits.push("ends with a full stop");
  if (f.words < 0.45) bits.push("short");
  else if (f.words > 0.65) bits.push("long messages");
  if (f.laugh > 0.15) bits.push("laughs a lot");
  if (f.emoji > 0.12) bits.push("emoji");
  if (f.excl > 0.2) bits.push("lots of !");
  if (f.quest > 0.2) bits.push("asks back");
  return bits.slice(0, 4).join(", ") || "plain and steady";
}
