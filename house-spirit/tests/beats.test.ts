import { test } from "node:test";
import assert from "node:assert/strict";
import { familyBrief, nightClose } from "../lib/brief.ts";
import { parseMemory } from "../lib/memory.ts";
import { computeStatus, pendingTask } from "../lib/status.ts";
import { zonedToUtc } from "../lib/time.ts";
import type { HouseEvent, Household, Med } from "../lib/types.ts";

const TZ = "Asia/Kolkata";
const house: Household = {
  id: "BEAT0001",
  elderName: "Amma",
  familyName: "Ravi",
  spiritName: "the house spirit",
  lang: "en",
  tz: TZ,
  quietHours: 3,
  wakeHour: 7,
  sleepHour: 21,
  graceMin: 30,
  knockTimeoutMin: 15,
  isDemo: false,
  clockOffsetMin: 0,
  phone: "",
  familyRelation: "son",
  deviceCode: "12345678",
  memory: { people: [], places: [], notes: [], routines: [{ name: "Morning bhajan", when: "after tea" }] },
  createdAt: "2026-12-01T00:00:00Z",
};
const meds: Med[] = [{ id: 1, name: "Metformin", doseLabel: "500 mg", times: ["08:00"], active: true }];
const at = (hhmm: string, day = "2026-12-02") => zonedToUtc(day, hhmm, TZ);
let seq = 1;
const ev = (kind: HouseEvent["kind"], hhmm: string, data: Record<string, unknown> = {}): HouseEvent => ({
  id: seq++,
  kind,
  at: at(hhmm).toISOString(),
  data,
});

test("no voice and a missed dose become one gentle quiet note", () => {
  const st = computeStatus(house, meds, [ev("wake", "07:00")], at("12:00"));
  const quiet = st.alerts.find((a) => a.reason === "quiet");
  const missed = st.alerts.find((a) => a.reason === "missed_dose");
  assert.ok(missed);
  assert.equal(quiet?.title, "The house has gone too quiet");
  assert.match(quiet!.detail, /dose is not marked/);
  const b = familyBrief(house, st);
  assert.equal(b.line, "The house has gone too quiet.");
});

test("the daily summary is the spirit shutting the house", () => {
  const day = computeStatus(house, meds, [ev("wake", "07:00"), ev("dose_taken", "08:05", { medId: 1, slot: "08:00", date: "2026-12-02" })], at("10:00"));
  const open = nightClose(house, day);
  assert.equal(open.shut, false);
  assert.match(open.line, /At bedtime/);
  assert.match(open.detail, /1 of 1 doses/);
  const night = computeStatus(house, meds, [], at("22:30"));
  const shut = nightClose(house, night);
  assert.equal(shut.shut, true);
  assert.equal(shut.line, "The spirit is shutting the house for the night.");
});

test("a family ride waits on her phone and does not open anything by itself", () => {
  const task = ev("task", "11:00", { type: "ride", fromName: "Ravi", place: "the temple" });
  const pending = pendingTask([task], at("11:05"));
  assert.equal(pending?.type, "ride");
  assert.equal(pending?.place, "the temple");
});

test("a health red flag is an emergency the family can see", () => {
  const st = computeStatus(house, [], [ev("help", "11:00", { via: "health", flag: "chest pain" })], at("11:10"));
  const a = st.alerts.find((x) => x.reason === "emergency");
  assert.ok(a);
  assert.match(a!.title, /Emergency/);
  assert.match(a!.detail, /chest pain/);
  assert.match(a!.detail, /not a medical device/);
  assert.equal(familyBrief(house, st).line, "Emergency. Call Amma.");
});

test("routines are part of what the spirit knows", () => {
  const m = parseMemory({
    people: [{ name: "Ravi", relation: "son", phone: "+91 99999 00000" }],
    places: [],
    notes: [],
    routines: [{ name: "Evening walk", when: "before dinner" }, { name: "", when: "noon" }],
  });
  assert.equal(m?.routines?.length, 1);
  assert.equal(m?.routines?.[0].when, "before dinner");
  assert.equal(parseMemory({ people: [], places: [], notes: [] })?.routines?.length, 0);
});
