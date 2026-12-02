// "1 memory", "2 memories". English only; the app's copy is English.
const rules = new Intl.PluralRules("en");
export function plural(n: number, one: string, many = one + "s"): string {
  return `${n.toLocaleString("en")} ${rules.select(n) === "one" ? one : many}`;
}

/** Cut at a word boundary, never inside an emoji, and mark the cut. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(text)].map((x) => x.segment) : Array.from(text);
  let out = "";
  for (const g of seg) { if (out.length + g.length > max) break; out += g; }
  const sp = out.lastIndexOf(" ");
  if (sp > max * 0.6) out = out.slice(0, sp);
  return out.replace(/[\s,.;:]+$/, "") + "…";
}
