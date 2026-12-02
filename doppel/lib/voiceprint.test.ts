import { test } from "node:test";
import assert from "node:assert/strict";
import { averageFeatures, printFeatures, printPaths, printSimilarity, printSummary } from "./voiceprint.ts";

test("voiceprint is deterministic", () => {
  const a = printPaths(printFeatures("mr brightside. every time. no notes"), 0.3);
  const b = printPaths(printFeatures("mr brightside. every time. no notes"), 0.3);
  assert.deepEqual(a, b);
  assert.ok(a.main.startsWith("M"));
});

test("same register prints closer than a different register", () => {
  const ref = averageFeatures(["omw 5 min", "lol no bc same", "ok but which thursday", "noooo stoppp"]);
  const same = printSimilarity(ref, printFeatures("ok but why is it always friday lol"));
  const other = printSimilarity(ref, printFeatures("Dear Sir, I am writing to confirm our meeting on Thursday."));
  assert.ok(same > other, `${same} > ${other}`);
});

test("summary reads in plain words", () => {
  assert.match(printSummary(averageFeatures(["ok cool", "omw", "lol same"])), /lowercase/);
  assert.equal(typeof printSummary(averageFeatures([])), "string");
});
