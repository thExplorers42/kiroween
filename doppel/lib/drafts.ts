// Pure merge of model drafts with fallback fill, so the response mode can tell the truth.
import type { Mode } from "./types.ts";

const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Tops up model texts with fallback texts until `count`. If any fallback text was used,
 * the whole response is "offline", because one response carries one mode caption.
 */
export function fillDrafts(modelTexts: string[], fallback: string[], count: number, seen: Set<string> = new Set()): { texts: string[]; mode: Mode } {
  const texts = modelTexts.slice(0, count);
  let usedFallback = false;
  for (const f of fallback) {
    if (texts.length >= count) break;
    if (seen.has(norm(f))) continue;
    texts.push(f);
    usedFallback = true;
  }
  return { texts, mode: usedFallback ? "offline" : "model" };
}
