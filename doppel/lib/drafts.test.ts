import { test } from "node:test";
import assert from "node:assert/strict";
import { fillDrafts } from "./drafts.ts";

test("all slots from the model keeps mode model", () => {
  assert.deepEqual(fillDrafts(["a", "b", "c"], ["x"], 3), { texts: ["a", "b", "c"], mode: "model" });
});
test("a fallback-filled slot makes the response offline", () => {
  assert.deepEqual(fillDrafts(["a"], ["x", "y"], 3), { texts: ["a", "x", "y"], mode: "offline" });
});
test("fallback skipped as duplicate and unused leaves mode model", () => {
  assert.equal(fillDrafts(["a", "b"], ["x"], 2).mode, "model");
  assert.equal(fillDrafts(["a"], ["x"], 2, new Set(["x"])).mode, "model");
});
