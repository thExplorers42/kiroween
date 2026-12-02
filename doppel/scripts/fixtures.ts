// Writes lib/__fixtures__/mara-profile.json from the Mara seed corpus.
// Run with `npm run fixtures`. Output is deterministic: sorted keys, 2-space indent, final newline.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { computeProfile } from "../lib/style.ts";
import { DEMO_SAMPLES } from "../lib/seed.ts";

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      out[key] = sortKeys((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return value;
}

const here = dirname(fileURLToPath(import.meta.url));
const target = resolve(here, "../lib/__fixtures__/mara-profile.json");
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, JSON.stringify(sortKeys(computeProfile(DEMO_SAMPLES)), null, 2) + "\n");
console.log("wrote " + target);
