// Retrieval over the twin's samples: cosine over int8 vectors, lexical fallback.
// Pure TypeScript, browser + Node (btoa/atob only).

import type { Sample, Twin, TwinBrief } from "./types.ts";

export const DIMS = 256;

export function quantize(vec: number[] | Float32Array): string {
  let norm = 0;
  for (let i = 0; i < vec.length; i++) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  let bin = "";
  for (let i = 0; i < vec.length; i++) {
    const q = Math.max(-127, Math.min(127, Math.round((vec[i] / norm) * 127)));
    bin += String.fromCharCode(q & 0xff);
  }
  return btoa(bin);
}

export function dequantize(b64: string): Float32Array {
  const bin = atob(b64);
  const out = new Float32Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    const c = bin.charCodeAt(i);
    out[i] = (c > 127 ? c - 256 : c) / 127;
  }
  return out;
}

export function cosine(a: Float32Array, b: Float32Array): number {
  const n = Math.min(a.length, b.length);
  let dot = 0,
    na = 0,
    nb = 0;
  for (let i = 0; i < n; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  if (!na || !nb) return 0;
  return dot / Math.sqrt(na * nb);
}

const STOP = new Set(
  "a an the and or but if of to in on at by for with from as is am are was were be been it its this that i me my you your u ur we our they them he she his her so do did does just".split(
    " ",
  ),
);

function words(s: string): string[] {
  return (s.toLowerCase().match(/[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu) ?? []).map((w) => w.replace(/’/g, "'"));
}

function trigrams(s: string): Set<string> {
  const t = ` ${s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
  const out = new Set<string>();
  for (let i = 0; i + 3 <= t.length; i++) out.add(t.slice(i, i + 3));
  return out;
}

export function lexicalScore(query: string, text: string): number {
  if (!query.trim() || !text.trim()) return 0;
  const qa = words(query);
  const ta = words(text);
  let q = new Set(qa.filter((w) => !STOP.has(w)));
  let t = new Set(ta.filter((w) => !STOP.has(w)));
  if (q.size === 0 || t.size === 0) {
    q = new Set(qa);
    t = new Set(ta);
  }
  let inter = 0;
  for (const w of q) if (t.has(w)) inter++;
  const wordSim = q.size && t.size ? inter / Math.sqrt(q.size * t.size) : 0;

  const qg = trigrams(query);
  const tg = trigrams(text);
  let gi = 0;
  for (const g of qg) if (tg.has(g)) gi++;
  const triSim = qg.size + tg.size ? (2 * gi) / (qg.size + tg.size) : 0;

  return Math.max(0, Math.min(1, 0.6 * wordSim + 0.4 * triSim));
}

const LEX_RELEVANT = 0.12;
const VEC_RELEVANT = 0.3;

export function topK(twin: Twin, query: string, queryVec: string | null, k: number): Sample[] {
  const samples = twin.samples;
  if (k <= 0 || samples.length === 0) return [];
  const qv = queryVec ? dequantize(queryVec) : null;

  const scored = samples.map((s, i) => {
    const lex = Math.max(lexicalScore(query, s.text), s.context ? lexicalScore(query, s.context) : 0);
    const sv = qv && twin.vectors?.[s.id];
    if (qv && sv) {
      const score = 0.8 * cosine(qv, dequantize(sv)) + 0.2 * lex;
      return { s, i, score, relevant: score >= VEC_RELEVANT };
    }
    return { s, i, score: lex, relevant: lex >= LEX_RELEVANT };
  });

  const out: Sample[] = [];
  const ids = new Set<string>();
  const texts = new Set<string>();
  const take = (s: Sample) => {
    const key = s.text.trim().toLowerCase();
    if (ids.has(s.id) || texts.has(key)) return;
    ids.add(s.id);
    texts.add(key);
    out.push(s);
  };

  const ranked = scored.filter((x) => x.relevant).sort((a, b) => b.score - a.score || a.i - b.i);
  for (const x of ranked) {
    if (out.length >= k) break;
    take(x.s);
  }

  // Fill with an even, deterministic spread so the model always sees the voice.
  if (out.length < k) {
    const rest = samples.filter((s) => !ids.has(s.id));
    const need = k - out.length;
    const step = rest.length / Math.max(1, need);
    for (let j = 0; j < need && j * step < rest.length; j++) take(rest[Math.floor(j * step)]);
    // Duplicate texts may have left gaps: top up sequentially.
    for (const s of rest) {
      if (out.length >= k) break;
      take(s);
    }
  }
  return out.slice(0, k);
}

import { clip } from "./plural.ts";

export function briefFor(twin: Twin, query: string, queryVec: string | null, k = 14): TwinBrief {
  const examples = topK(twin, query, queryVec, k).map((s) => {
    const ex: { text: string; context?: string } = { text: clip(s.text, 400) };
    if (s.context) ex.context = s.context.slice(-280);
    return ex;
  });
  const brief: TwinBrief = { name: twin.name, profile: twin.profile, examples };
  if (twin.voiceNotes) brief.voiceNotes = twin.voiceNotes;
  return brief;
}
