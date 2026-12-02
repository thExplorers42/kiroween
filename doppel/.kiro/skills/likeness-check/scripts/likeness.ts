// Score texts against a Doppel StyleProfile with the real lib/style.ts.
// Usage:
//   node --experimental-strip-types .kiro/skills/likeness-check/scripts/likeness.ts "text one" "text two"
//   echo "one per line" | node --experimental-strip-types .kiro/skills/likeness-check/scripts/likeness.ts
//   ... --profile lib/__fixtures__/mara-profile.json   (default: Mara, computed from lib/seed.ts)
//   ... --corpus my-messages.txt                       (build a profile from a plain text file, one message per line)
import { readFileSync } from "node:fs";
import { computeProfile, likeness, likenessBreakdown } from "../../../../lib/style.ts";
import { DEMO_SAMPLES } from "../../../../lib/seed.ts";
import type { Sample, StyleProfile } from "../../../../lib/types.ts";

const args = process.argv.slice(2);
const take = (flag: string): string | undefined => {
  const i = args.indexOf(flag);
  if (i < 0) return undefined;
  const v = args[i + 1];
  args.splice(i, 2);
  return v;
};
const profilePath = take("--profile");
const corpusPath = take("--corpus");

let profile: StyleProfile;
let source: string;
if (profilePath) {
  profile = JSON.parse(readFileSync(profilePath, "utf8")) as StyleProfile;
  source = profilePath;
} else if (corpusPath) {
  const lines = readFileSync(corpusPath, "utf8").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const samples: Sample[] = lines.map((text, i) => ({ id: `c${i}`, text, source: "text" }));
  profile = computeProfile(samples);
  source = `${corpusPath} (${samples.length} lines)`;
} else {
  profile = computeProfile(DEMO_SAMPLES);
  source = `Mara seed corpus (${DEMO_SAMPLES.length} samples)`;
}

let texts = args;
if (texts.length === 0) {
  const stdin = readFileSync(0, "utf8");
  texts = stdin.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}
if (texts.length === 0) {
  console.error("No texts given. Pass them as arguments or one per line on stdin.");
  process.exit(1);
}

console.log(`profile: ${source}`);
console.log(`avg words ${profile.avgWords.toFixed(1)}, lowercase ${(profile.lowercaseRate * 100).toFixed(0)}%, period end ${(profile.periodEndRate * 100).toFixed(0)}%`);
let total = 0;
for (const t of texts) {
  const score = likeness(t, profile);
  total += score;
  const weakest = likenessBreakdown(t, profile)
    .slice()
    .sort((a, b) => a.score - b.score)
    .slice(0, 2)
    .map((p) => `${p.label}: ${p.note}`)
    .join("; ");
  console.log(`${String(score).padStart(3)}  ${t}${weakest ? `\n     weakest: ${weakest}` : ""}`);
}
console.log(`average ${Math.round(total / texts.length)} over ${texts.length}`);
