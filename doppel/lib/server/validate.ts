// Input validation and sanitising. Server only.
import "server-only";
import type { Ranked, StyleProfile, TwinBrief } from "@/lib/types";
import { bad } from "./http";

export const LIMITS = {
  incoming: 1500,
  examples: 24,
  exampleChars: 600,
  name: 30,
  voiceNotes: 600,
  steer: 120,
  rankedItems: 12,
  rankedTerm: 40,
} as const;

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function str(v: unknown, field: string, max: number, opts: { required?: boolean; min?: number } = {}): string {
  if (v === undefined || v === null) {
    if (opts.required) bad(`${field}_required`);
    return "";
  }
  if (typeof v !== "string") bad(`${field}_invalid`);
  const s = v.trim();
  if (opts.required && s.length < (opts.min ?? 1)) bad(`${field}_required`);
  if (s.length > max) bad(`${field}_too_long`);
  return s;
}

function num(v: unknown, min: number, max: number, dflt = 0): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : dflt;
  return Math.min(max, Math.max(min, n));
}

function ranked(v: unknown): Ranked[] {
  if (!Array.isArray(v)) return [];
  const out: Ranked[] = [];
  for (const it of v) {
    if (!isObj(it) || typeof it.term !== "string") continue;
    const term = it.term.trim().slice(0, LIMITS.rankedTerm);
    if (!term) continue;
    out.push({ term, count: Math.round(num(it.count, 0, 1e6)) });
    if (out.length >= LIMITS.rankedItems) break;
  }
  return out;
}

export function sanitizeProfile(v: unknown): StyleProfile {
  if (!isObj(v)) bad("profile_invalid");
  const rate = (k: string) => num(v[k], 0, 1);
  const buckets = Array.isArray(v.lengthBuckets) ? v.lengthBuckets.slice(0, 5).map((x) => num(x, 0, 1e6)) : [];
  while (buckets.length < 5) buckets.push(0);
  return {
    version: 1,
    sampleCount: Math.round(num(v.sampleCount, 0, 1e6)),
    wordCount: Math.round(num(v.wordCount, 0, 1e8)),
    avgWords: num(v.avgWords, 0, 500, 8),
    stdWords: num(v.stdWords, 0, 500, 4),
    lengthBuckets: buckets,
    lowercaseRate: rate("lowercaseRate"),
    periodEndRate: rate("periodEndRate"),
    exclaimRate: rate("exclaimRate"),
    questionRate: rate("questionRate"),
    ellipsisRate: rate("ellipsisRate"),
    emojiRate: rate("emojiRate"),
    topEmoji: ranked(v.topEmoji),
    signatureWords: ranked(v.signatureWords),
    signaturePhrases: ranked(v.signaturePhrases),
    laughs: ranked(v.laughs),
    shorthand: ranked(v.shorthand),
    openers: ranked(v.openers),
    lowercaseIRate: rate("lowercaseIRate"),
    stretchRate: rate("stretchRate"),
  };
}

/** Validate and rebuild a TwinBrief with only known fields and capped sizes. */
export function sanitizeBrief(v: unknown): TwinBrief {
  if (!isObj(v)) bad("twin_invalid");
  const name = str(v.name, "name", LIMITS.name) || "you";
  const profile = sanitizeProfile(v.profile);
  const voiceNotes = str(v.voiceNotes, "voiceNotes", LIMITS.voiceNotes) || undefined;
  if (v.examples !== undefined && !Array.isArray(v.examples)) bad("examples_invalid");
  const exIn = (v.examples as unknown[] | undefined) ?? [];
  if (exIn.length > LIMITS.examples) bad("examples_too_many");
  const examples: TwinBrief["examples"] = [];
  for (const e of exIn) {
    if (!isObj(e)) bad("examples_invalid");
    const text = str(e.text, "example", LIMITS.exampleChars);
    if (!text) continue;
    const context = str(e.context, "example_context", LIMITS.exampleChars) || undefined;
    examples.push(context ? { text, context } : { text });
  }
  return voiceNotes ? { name, profile, voiceNotes, examples } : { name, profile, examples };
}

export { isObj };
