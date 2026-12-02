import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStatus, doseSlots, slotsToConfirm } from "../lib/status.ts";
import { localParts, zonedToUtc } from "../lib/time.ts";
import type { HouseEvent, Household, Med } from "../lib/types.ts";

const TZ = "Asia/Kolkata";
const house: Household = {
  id: "TEST1234",
  elderName: "Asha",
  familyName: "Priya",
  spiritName: "Hob",
  lang: "en",
  tz: TZ,
  quietHours: 4,
  wakeHour: 8,
  sleepHour: 21,
  graceMin: 60,
  knockTimeoutMin: 15,
  isDemo: false,
  clockOffsetMin: 0,
  createdAt: "2026-12-01T00:00:00Z",
};
const meds: Med[] = [
  { id: 1, name: "Amlodipine", doseLabel: "5 mg", times: ["08:00"], active: true },
  { id: 2, name: "Metformin", doseLabel: "500 mg", times: ["13:00", "20:00"], active: true },
];
const at = (hhmm: string) => zonedToUtc("2026-12-02", hhmm, TZ);
let seq = 1;
const ev = (kind: HouseEvent["kind"], hhmm: string, data: Record<string, unknown> = {}): HouseEvent => ({
  id: seq++,
  kind,
  at: at(hhmm).toISOString(),
  data,
});

test("zonedToUtc round-trips local wall-clock time", () => {
  const d = zonedToUtc("2026-12-02", "08:30", TZ);
  assert.equal(d.toISOString(), "2026-12-02T03:00:00.000Z");
  const lp = localParts(d, TZ);
  assert.equal(lp.hh, 8);
  assert.equal(lp.mm, 30);
  assert.equal(lp.dateKey, "2026-12-02");
});

test("zonedToUtc handles a DST zone", () => {
  // Warsaw is UTC+1 in December, UTC+2 in July.
  assert.equal(zonedToUtc("2026-12-02", "09:00", "Europe/Warsaw").toISOString(), "2026-12-02T08:00:00.000Z");
  assert.equal(zonedToUtc("2026-07-02", "09:00", "Europe/Warsaw").toISOString(), "2026-07-02T07:00:00.000Z");
});

test("dose slots move from upcoming to due to missed", () => {
  const states = (hhmm: string) => doseSlots(meds, [], at(hhmm), TZ, 60).map((s) => `${s.medName}@${s.slot}:${s.state}`);
  assert.deepEqual(states("07:00"), ["Amlodipine@08:00:upcoming", "Metformin@13:00:upcoming", "Metformin@20:00:upcoming"]);
  assert.deepEqual(states("08:30")[0], "Amlodipine@08:00:due");
  assert.deepEqual(states("09:00")[0], "Amlodipine@08:00:missed");
});

test("a dose_taken event for the slot marks it taken", () => {
  const events = [ev("dose_taken", "08:05", { medId: 1, slot: "08:00", date: "2026-12-02" })];
  const s = doseSlots(meds, events, at("10:00"), TZ, 60);
  assert.equal(s[0].state, "taken");
});

test("yesterday's dose does not count for today", () => {
  const events = [{ ...ev("dose_taken", "08:05", { medId: 1, slot: "08:00", date: "2026-12-01" }) }];
  assert.equal(doseSlots(meds, events, at("10:00"), TZ, 60)[0].state, "missed");
});

test("slotsToConfirm includes due, missed and soon-upcoming only", () => {
  const slots = doseSlots(meds, [], at("12:00"), TZ, 60);
  const picked = slotsToConfirm(slots, at("12:00")).map((s) => s.slot);
  assert.deepEqual(picked, ["08:00", "13:00"]);
});

test("missed dose raises a push alert with a stable key", () => {
  const st = computeStatus(house, meds, [ev("voice", "09:30", { seconds: 20 })], at("09:31"));
  const a = st.alerts.find((x) => x.reason === "missed_dose");
  assert.ok(a);
  assert.equal(a.key, "missed:1:08:00:2026-12-02");
  assert.equal(a.push, true);
  assert.equal(st.mood, "alert");
});

test("quiet is measured from wake time, not overnight", () => {
  const taken = ev("dose_taken", "08:05", { medId: 1, slot: "08:00", date: "2026-12-02" });
  const early = computeStatus(house, meds, [taken], at("09:00"));
  assert.equal(early.alerts.some((a) => a.reason === "quiet"), false);
  const late = computeStatus(house, meds, [taken], at("12:01"));
  assert.equal(late.alerts.some((a) => a.reason === "quiet"), true);
});

test("voice resets the quiet timer and fills the hourly bars", () => {
  const events = [
    ev("dose_taken", "08:05", { medId: 1, slot: "08:00", date: "2026-12-02" }),
    ev("voice", "10:15", { seconds: 30 }),
    ev("voice", "10:40", { seconds: 15 }),
    ev("chat", "11:00", { seconds: 20 }),
  ];
  const st = computeStatus(house, meds, events, at("12:30"));
  assert.equal(st.alerts.some((a) => a.reason === "quiet"), false);
  assert.equal(st.voiceByHour[10], 45);
  assert.equal(st.voiceByHour[11], 20);
  assert.equal(st.chatsToday, 1);
  assert.equal(st.lastVoiceAt, at("11:00").toISOString());
});

test("no quiet alert at night", () => {
  const st = computeStatus(house, [], [], at("22:30"));
  assert.equal(st.awake, false);
  assert.equal(st.alerts.length, 0);
  assert.equal(st.mood, "calm");
});

test("device offline while awake is a watch, online within 10 minutes", () => {
  const events = [ev("heartbeat", "10:00"), ev("voice", "10:00", { seconds: 5 })];
  assert.equal(computeStatus(house, [], events, at("10:05")).deviceOnline, true);
  const st = computeStatus(house, [], events, at("10:50"));
  assert.equal(st.deviceOnline, false);
  assert.equal(st.alerts.find((a) => a.reason === "offline")?.level, "watch");
});

test("help request is an immediate alert", () => {
  const events = [ev("voice", "10:00", { seconds: 5 }), ev("help", "10:01")];
  const st = computeStatus(house, [], events, at("10:02"));
  assert.equal(st.mood, "alert");
  assert.ok(st.alerts.find((a) => a.reason === "help"));
});

test("grace period is tunable", () => {
  const strict = { ...house, graceMin: 15 };
  const st = computeStatus(strict, meds, [ev("voice", "08:10", { seconds: 5 })], at("08:20"));
  assert.ok(st.alerts.find((a) => a.reason === "missed_dose"));
});
