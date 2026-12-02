import { test } from "node:test";
import assert from "node:assert/strict";
import { COPY_LINE, organLabel, sitterStamp, twinStamp, withCopyLine } from "./labels.ts";
import type { OrganId } from "./organs.ts";
import type { Mode } from "./types.ts";

const ORGANS: OrganId[] = ["ear", "gut", "memory", "tongue", "mouth", "voicebox", "nerves"];
const MODES: Mode[] = ["model", "offline"];

test("every organ and mode has a sentence-case label without dashes", () => {
  for (const o of ORGANS) for (const m of MODES) {
    const l = organLabel(o, m);
    assert.ok(l.length > 0);
    assert.match(l, /^[A-Z]/, `${o}/${m} starts with a capital`);
    assert.doesNotMatch(l, /[—–]/);
    assert.doesNotMatch(l, /[.!]$/);
    assert.notEqual(l, l.toUpperCase());
  }
});

test("offline labels differ from model labels where a model is involved", () => {
  for (const o of ["ear", "memory", "mouth", "voicebox"] as OrganId[]) {
    assert.notEqual(organLabel(o, "offline"), organLabel(o, "model"));
  }
  assert.match(organLabel("mouth", "model"), /gpt-5\.4-mini/);
  assert.doesNotMatch(organLabel("mouth", "offline"), /gpt-5\.4-mini/);
  assert.match(organLabel("voicebox"), /not yours/);
});

test("withCopyLine puts the copy line last, on its own line", () => {
  assert.equal(COPY_LINE, "drafted with Doppel");
  for (const t of ["ok", "sure thing\n", "line one\nline two  \n\n", "haha yes 😂", ""]) {
    const out = withCopyLine(t);
    const lines = out.split("\n");
    assert.equal(lines[lines.length - 1], COPY_LINE);
    assert.equal(lines.length, t.replace(/\s+$/, "").split("\n").length + 1);
    assert.ok(out.startsWith(t.replace(/\s+$/, "")));
  }
});

test("stamps mark the twin as machine-made", () => {
  assert.match(twinStamp(), /machine-made/);
  assert.equal(sitterStamp("Mara"), "the sitter · Mara");
});
