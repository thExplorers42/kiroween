import test from "node:test";
import assert from "node:assert/strict";
import { stageView, lcdText, SPOTS, TAKEN_HOLD_MS, type StageInput } from "../lib/stage.ts";

const base: StageInput = {
  awake: true,
  waking: false,
  greeting: false,
  due: false,
  missed: false,
  quiet: false,
  knocking: false,
  playingMessages: false,
  takenAt: null,
  now: 1_000_000,
};
const asleep: StageInput = { ...base, awake: false };
const v = (o: Partial<StageInput>) => stageView({ ...base, ...o });
const s = (o: Partial<StageInput>) => stageView({ ...asleep, ...o });

test("rule 1: asleep, nothing happening is night", () => {
  assert.deepEqual(s({}), {
    scene: "night", plate: "night", pose: "hidden", spot: SPOTS.machine, dim: 0.78, lcd: "clock", lampOn: false,
  });
});

test("rule 1: asleep and due shows DUE on the LCD", () => {
  const r = s({ due: true });
  assert.equal(r.scene, "night");
  assert.equal(r.lcd, "due");
});

test("rule 1: asleep and missed uses the missed plate", () => {
  assert.deepEqual(s({ missed: true, quiet: true, due: true }), {
    scene: "missed", plate: "missed", pose: "hidden", spot: SPOTS.machine, dim: 0.84, lcd: "due", lampOn: false,
  });
});

test("rule 1: asleep and quiet uses the missed plate with a clock", () => {
  assert.deepEqual(s({ quiet: true }), {
    scene: "quiet", plate: "missed", pose: "hidden", spot: SPOTS.machine, dim: 0.84, lcd: "clock", lampOn: false,
  });
});

test("rule 2: waking beats everything, even when not awake", () => {
  const expected = { scene: "waking", plate: "day", pose: "wave", spot: SPOTS.hob, dim: 0.3, lcd: "clock", lampOn: true };
  assert.deepEqual(s({ waking: true, missed: true, knocking: true }), expected);
  assert.deepEqual(v({ waking: true, missed: true, knocking: true }), expected);
});

test("rule 3: awake and quiet alone is an ordinary day", () => {
  assert.deepEqual(v({ quiet: true }), {
    scene: "idle", plate: "day", pose: "idle", spot: SPOTS.hob, dim: 0.3, lcd: "clock", lampOn: true,
  });
});

test("rule 4: greeting", () => {
  assert.deepEqual(v({ greeting: true, knocking: true, due: true }), {
    scene: "greeting", plate: "day", pose: "wave", spot: SPOTS.hob, dim: 0.3, lcd: "clock", lampOn: true,
  });
});

test("rule 4: greeting on a missed plate keeps the dim lamp", () => {
  const r = v({ greeting: true, missed: true });
  assert.equal(r.plate, "missed");
  assert.equal(r.dim, 0.62);
  assert.equal(r.lampOn, false);
});

test("rule 5: knock beats reminder and messages", () => {
  assert.deepEqual(v({ knocking: true, due: true, playingMessages: true }), {
    scene: "knock", plate: "day", pose: "wave", spot: SPOTS.hob, dim: 0.3, lcd: "knock", lampOn: true,
  });
});

test("rule 6: messages beat reminder and taken-hold", () => {
  const r = v({ playingMessages: true, due: true, takenAt: base.now - 10 });
  assert.deepEqual(r, {
    scene: "messages", plate: "day", pose: "idle", spot: SPOTS.light, dim: 0.3, lcd: "msg", lampOn: true,
  });
});

test("rule 7: taken hold", () => {
  assert.deepEqual(v({ takenAt: base.now - 1000 }), {
    scene: "taken", plate: "day", pose: "wave", spot: SPOTS.hob, dim: 0.3, lcd: "taken", lampOn: true,
  });
});

test("rule 7: TAKEN_HOLD_MS boundary", () => {
  assert.equal(v({ takenAt: base.now - (TAKEN_HOLD_MS - 1) }).scene, "taken");
  assert.equal(v({ takenAt: base.now - TAKEN_HOLD_MS }).scene, "idle");
  assert.equal(v({ takenAt: base.now - TAKEN_HOLD_MS - 1 }).scene, "idle");
});

test("rule 7: takenAt of 0 still counts as taken", () => {
  assert.equal(v({ takenAt: 0, now: 100 }).scene, "taken");
});

test("rule 7: missed beats the taken hold", () => {
  const r = v({ takenAt: base.now - 100, missed: true });
  assert.equal(r.scene, "missed");
  assert.equal(r.plate, "missed");
});

test("rule 7: due beats the taken hold", () => {
  assert.equal(v({ takenAt: base.now - 100, due: true }).scene, "reminder");
});

test("rule 8: missed", () => {
  assert.deepEqual(v({ missed: true, due: true, quiet: true }), {
    scene: "missed", plate: "missed", pose: "peek", spot: SPOTS.reminder, dim: 0.62, lcd: "due", lampOn: false,
  });
});

test("rule 8: reminder", () => {
  assert.deepEqual(v({ due: true }), {
    scene: "reminder", plate: "day", pose: "peek", spot: SPOTS.reminder, dim: 0.3, lcd: "due", lampOn: true,
  });
});

test("rule 9: idle", () => {
  assert.deepEqual(v({}), {
    scene: "idle", plate: "day", pose: "idle", spot: SPOTS.hob, dim: 0.3, lcd: "clock", lampOn: true,
  });
});

test("old takenAt is ignored", () => {
  assert.equal(v({ takenAt: 1, now: 10_000_000 }).scene, "idle");
});

test("returned spots are copies", () => {
  const snapshot = JSON.stringify(SPOTS);
  const inputs: Partial<StageInput>[] = [
    {}, { due: true }, { greeting: true }, { playingMessages: true }, { takenAt: base.now },
  ];
  for (const o of inputs) {
    for (const r of [v(o), s(o)]) {
      for (const k of Object.values(SPOTS)) assert.notEqual(r.spot, k);
      r.spot.x = -1;
      r.spot.r = -1;
    }
  }
  assert.equal(JSON.stringify(SPOTS), snapshot);
});

test("lcdText due alternates every 2 ticks", () => {
  assert.equal(lcdText("due", "08:15", 0, 0), "DUE");
  assert.equal(lcdText("due", "08:15", 1, 0), "DUE");
  assert.equal(lcdText("due", "08:15", 2, 0), "08:15");
  assert.equal(lcdText("due", "08:15", 3, 0), "08:15");
  assert.equal(lcdText("due", "08:15", 4, 0), "DUE");
});

test("lcdText other modes", () => {
  assert.equal(lcdText("taken", "08:15", 5, 0), "TAKEN");
  assert.equal(lcdText("knock", "08:15", 5, 0), "KNOCK");
  assert.equal(lcdText("msg", "08:15", 5, 2), "MSG 2");
  assert.equal(lcdText("msg", "08:15", 5, 0), "MSG");
  assert.equal(lcdText("clock", "08:15", 5, 3), "08:15");
});
