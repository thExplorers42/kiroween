import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { computeProfile } from "./style.ts";
import { DEMO_SAMPLES } from "./seed.ts";

const FIXTURE = new URL("./__fixtures__/mara-profile.json", import.meta.url);

function diff(path: string, a: unknown, b: unknown, out: string[]): void {
  if (Array.isArray(a) && Array.isArray(b)) {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) diff(`${path}[${i}]`, a[i], b[i], out);
    return;
  }
  if (a && b && typeof a === "object" && typeof b === "object" && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of [...keys].sort()) {
      diff(path ? `${path}.${k}` : k, (a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], out);
    }
    return;
  }
  if (JSON.stringify(a) !== JSON.stringify(b)) {
    out.push(`${path}: fixture ${JSON.stringify(a)}, computed ${JSON.stringify(b)}`);
  }
}

test("mara-profile.json matches computeProfile(DEMO_SAMPLES)", () => {
  assert.ok(existsSync(FIXTURE), "lib/__fixtures__/mara-profile.json is missing. Run `npm run fixtures`.");
  const fixture = JSON.parse(readFileSync(FIXTURE, "utf8"));
  const computed = JSON.parse(JSON.stringify(computeProfile(DEMO_SAMPLES)));
  const lines: string[] = [];
  diff("", fixture, computed, lines);
  assert.equal(lines.length, 0, lines.join("\n") + "\nRun `npm run fixtures` to regenerate.");
});
