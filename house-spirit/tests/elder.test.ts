import { test } from "node:test";
import assert from "node:assert/strict";
import { elderView, TAKEN_HOLD_MS, type ElderInput } from "../lib/elder.ts";

const NOW = 1_000_000;
const awake = (o: Partial<ElderInput> = {}): ElderInput => ({
  awake: true,
  waking: false,
  greeting: false,
  due: false,
  missed: false,
  quiet: false,
  knocking: false,
  playingMessages: false,
  takenAt: null,
  now: NOW,
  ...o,
});

test("1.1 a knock makes the big button I am fine, in sage", () => {
  const v = elderView(awake({ knocking: true }));
  assert.equal(v.big, "fine");
  assert.equal(v.tone, "sage");
  assert.equal(v.scene, "knock");
});

test("1.2 a due or missed dose makes the big button I took it", () => {
  for (const o of [{ due: true }, { missed: true }]) {
    const v = elderView(awake(o));
    assert.equal(v.big, "took");
    assert.equal(v.tone, "sage");
  }
});

test("1.3 with nothing pending the big button is talk, in ink", () => {
  for (const o of [{}, { quiet: true }, { greeting: true }, { playingMessages: true }]) {
    const v = elderView(awake(o));
    assert.equal(v.big, "talk");
    assert.equal(v.tone, "ink");
  }
});

test("1.4 knock beats a due or missed dose", () => {
  assert.equal(elderView(awake({ knocking: true, due: true })).big, "fine");
  assert.equal(elderView(awake({ knocking: true, missed: true })).big, "fine");
  assert.equal(elderView(awake({ knocking: true, due: true, missed: true })).big, "fine");
});

test("1.5 greeting, messages and the taken beat never change the big button", () => {
  assert.equal(elderView(awake({ greeting: true, knocking: true })).big, "fine");
  assert.equal(elderView(awake({ greeting: true, due: true })).big, "took");
  assert.equal(elderView(awake({ playingMessages: true, missed: true })).big, "took");
  assert.equal(elderView(awake({ playingMessages: true, knocking: true })).big, "fine");
  assert.equal(elderView(awake({ takenAt: NOW - 1000 })).big, "talk");
});

test("2.1 asleep before the first tap", () => {
  const v = elderView(awake({ awake: false }));
  assert.deepEqual(v, { scene: "asleep", pose: "idle", mood: "asleep", plate: "dusk", big: "wake", tone: "ink" });
});

test("2.2 the wake moment waves and the button is wake", () => {
  const v = elderView(awake({ awake: false, waking: true }));
  assert.deepEqual(v, { scene: "waking", pose: "wave", mood: "happy", plate: "day", big: "wake", tone: "ink" });
});

test("2.3 the wake moment wins over every other input", () => {
  const v = elderView(
    awake({ waking: true, knocking: true, due: true, missed: true, greeting: true, quiet: true, playingMessages: true, takenAt: NOW }),
  );
  assert.equal(v.scene, "waking");
  assert.equal(v.big, "wake");
  // Asleep tablet ignores other inputs too.
  assert.equal(elderView(awake({ awake: false, knocking: true, missed: true })).scene, "asleep");
});

test("2.4 the greeting waves, happy", () => {
  const v = elderView(awake({ greeting: true }));
  assert.equal(v.scene, "greeting");
  assert.equal(v.pose, "wave");
  assert.equal(v.mood, "happy");
});

test("3.1 a missed dose is worried, dusk, still", () => {
  const v = elderView(awake({ missed: true }));
  assert.equal(v.scene, "missed");
  assert.equal(v.mood, "worried");
  assert.equal(v.plate, "dusk");
  assert.equal(v.pose, "idle");
});

test("3.2 a missed dose keeps the button as I took it", () => {
  assert.equal(elderView(awake({ missed: true, quiet: true })).big, "took");
});

test("3.3 a due dose is happy by day", () => {
  const v = elderView(awake({ due: true }));
  assert.equal(v.scene, "due");
  assert.equal(v.mood, "happy");
  assert.equal(v.plate, "day");
});

test("3.4 a quiet house is worried by day", () => {
  const v = elderView(awake({ quiet: true }));
  assert.equal(v.scene, "quiet");
  assert.equal(v.mood, "worried");
  assert.equal(v.plate, "day");
  // A due or missed dose takes the scene over.
  assert.equal(elderView(awake({ quiet: true, due: true })).scene, "due");
  assert.equal(elderView(awake({ quiet: true, missed: true })).scene, "missed");
});

test("3.5 mood is always happy, worried or asleep", () => {
  const flags = ["awake", "waking", "greeting", "due", "missed", "quiet", "knocking", "playingMessages"] as const;
  for (let n = 0; n < 1 << flags.length; n++) {
    const o: Partial<ElderInput> = {};
    flags.forEach((f, i) => ((o as Record<string, boolean>)[f] = Boolean(n & (1 << i))));
    for (const takenAt of [null, NOW - 100]) {
      const v = elderView({ ...awake(), ...o, takenAt });
      assert.ok(["happy", "worried", "asleep"].includes(v.mood));
    }
  }
});

test("4.1 the taken beat shows inside TAKEN_HOLD_MS", () => {
  assert.equal(TAKEN_HOLD_MS, 6000);
  for (const age of [0, 1, TAKEN_HOLD_MS - 1]) {
    const v = elderView(awake({ takenAt: NOW - age }));
    assert.equal(v.scene, "taken");
    assert.equal(v.pose, "wave");
    assert.equal(v.mood, "happy");
  }
});

test("4.2 the taken beat ends at exactly TAKEN_HOLD_MS", () => {
  assert.equal(elderView(awake({ takenAt: NOW - TAKEN_HOLD_MS })).scene, "idle");
  assert.equal(elderView(awake({ takenAt: NOW - TAKEN_HOLD_MS - 1 })).scene, "idle");
  assert.equal(elderView(awake({ takenAt: NOW - TAKEN_HOLD_MS, quiet: true })).scene, "quiet");
});

test("4.3 no taken beat while a dose is still due or missed", () => {
  assert.equal(elderView(awake({ takenAt: NOW - 100, due: true })).scene, "due");
  assert.equal(elderView(awake({ takenAt: NOW - 100, missed: true })).scene, "missed");
});

test("4.4 no taken beat without a takenAt", () => {
  assert.notEqual(elderView(awake({ takenAt: null })).scene, "taken");
  // takenAt of 0 is a real time, not "none".
  assert.equal(elderView(awake({ takenAt: 0, now: 100 })).scene, "taken");
});

test("4.5 a knock beats the taken beat", () => {
  const v = elderView(awake({ takenAt: NOW - 100, knocking: true }));
  assert.equal(v.scene, "knock");
  assert.equal(v.big, "fine");
});

test("5.1 scene order: greeting, knock, messages, taken, missed, due, quiet, idle", () => {
  const all = { greeting: true, knocking: true, playingMessages: true, missed: true, due: true, quiet: true };
  const order: Array<[keyof typeof all | "takenAt", string]> = [
    ["greeting", "greeting"],
    ["knocking", "knock"],
    ["playingMessages", "messages"],
    ["takenAt", "taken"],
    ["missed", "missed"],
    ["due", "due"],
    ["quiet", "quiet"],
  ];
  const state: Record<string, unknown> = { ...all, takenAt: NOW - 10 };
  // Taken beat is suppressed while due or missed, so test it on its own below.
  for (const [flag, scene] of order) {
    if (scene === "taken") {
      assert.equal(elderView(awake({ takenAt: NOW - 10, playingMessages: false })).scene, "taken");
      delete state.takenAt;
      continue;
    }
    assert.equal(elderView(awake(state as Partial<ElderInput>)).scene, scene);
    delete state[flag];
  }
  assert.equal(elderView(awake()).scene, "idle");
});

test("5.2 message playback shows the messages scene", () => {
  const v = elderView(awake({ playingMessages: true }));
  assert.equal(v.scene, "messages");
  assert.equal(v.pose, "idle");
  assert.equal(v.mood, "happy");
});

test("5.3 nothing applying is idle, happy, day", () => {
  assert.deepEqual(elderView(awake()), { scene: "idle", pose: "idle", mood: "happy", plate: "day", big: "talk", tone: "ink" });
});
