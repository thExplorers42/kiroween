import { test } from "node:test";
import assert from "node:assert/strict";
import { replacement } from "./replacement.ts";

const zero = { draftsCopied: 0, suggested: 0, twinFirst: 0, inboxReplies: 0, inboxByTwin: 0, friendGuesses: 0, friendPickedTwin: 0 };

test("untouched twin is dormant at 0", () => {
  const r = replacement(zero);
  assert.equal(r.value, 0);
  assert.equal(r.stage.name, "dormant");
});

test("one copied draft moves it to drafting", () => {
  const r = replacement({ ...zero, draftsCopied: 1 });
  assert.equal(r.stage.name, "drafting");
  assert.ok(r.value > 0 && r.value < 20);
});

test("friends picking the twin dominates", () => {
  const r = replacement({ ...zero, draftsCopied: 5, suggested: 5, twinFirst: 10, inboxReplies: 6, inboxByTwin: 6, friendGuesses: 6, friendPickedTwin: 4 });
  assert.equal(r.value, 100);
  assert.equal(r.stage.name, "replaced");
});

test("a single lucky round does not count as winning", () => {
  const one = replacement({ ...zero, friendGuesses: 1, friendPickedTwin: 1 });
  const five = replacement({ ...zero, friendGuesses: 5, friendPickedTwin: 5 });
  assert.ok(one.value < five.value);
  assert.ok(one.value <= 14);
});

test("value stays in 0..100", () => {
  const r = replacement({ draftsCopied: 99, suggested: 99, twinFirst: 99, inboxReplies: 1, inboxByTwin: 5, friendGuesses: 1, friendPickedTwin: 9 });
  assert.ok(r.value >= 0 && r.value <= 100);
});
