import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStatus, doseSlots, pendingTask, slotsToConfirm, snoozed } from "../lib/status.ts";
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
  phone: "",
  familyRelation: "family",
  deviceCode: "DEV12345",
  memory: { people: [], places: [], notes: [] },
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
  const late = computeStatus(house, meds, [taken], at("12:06"));
  assert.equal(late.alerts.some((a) => a.reason === "quiet"), true);
  // With no events at all, quiet counts from the wake hour itself.
  const none = computeStatus(house, meds, [], at("12:01"));
  assert.equal(none.alerts.some((a) => a.reason === "quiet"), true);
});

test("a tap on the tablet (I took it, I am fine) resets the quiet timer", () => {
  const taken = ev("dose_taken", "08:05", { medId: 1, slot: "08:00", date: "2026-12-02" });
  assert.equal(computeStatus(house, meds, [taken], at("12:04")).alerts.some((a) => a.reason === "quiet"), false);
  const fine = ev("knock_answered", "11:00", { knockId: 99, via: "button" });
  assert.equal(computeStatus(house, meds, [taken, fine], at("14:30")).alerts.some((a) => a.reason === "quiet"), false);
  assert.equal(computeStatus(house, meds, [taken, fine], at("15:01")).alerts.some((a) => a.reason === "quiet"), true);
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

test("a phone that stops checking in raises no alert of its own; the quiet rule covers it", () => {
  const events = [ev("heartbeat", "10:00"), ev("voice", "10:00", { seconds: 5 })];
  assert.equal(computeStatus(house, [], events, at("10:05")).deviceOnline, true);
  const st = computeStatus(house, [], events, at("10:50"));
  assert.equal(st.deviceOnline, false);
  assert.equal(st.alerts.length, 0);
});

test("a turned-away trick is a watch alert that pushes, names the kind, and clears when acked", () => {
  const trick = ev("trick", "10:42", { verdict: "trick", kind: "bank_kyc", label: "Fake bank or KYC warning", via: "paste" });
  const st = computeStatus(house, [], [ev("voice", "10:40", { seconds: 5 }), trick], at("10:50"));
  const a = st.alerts.find((x) => x.reason === "trick");
  assert.ok(a);
  assert.equal(a.level, "watch");
  assert.equal(a.push, true);
  assert.match(a.title, /10:42/);
  assert.match(a.detail, /Fake bank or KYC warning/);
  assert.equal(st.tricksToday, 1);
  assert.equal(st.checksToday, 1);
  const acked = computeStatus(house, [], [trick, ev("ack", "10:55", { key: a.key, fromName: "Priya" })], at("11:00"));
  assert.equal(acked.alerts.find((x) => x.reason === "trick"), undefined);
});

test("a safe or careful check raises no alert but counts as a check", () => {
  const st = computeStatus(house, [], [ev("trick", "10:42", { verdict: "safe", kind: null }), ev("trick", "10:44", { verdict: "careful", kind: null })], at("10:50"));
  assert.equal(st.alerts.filter((x) => x.reason === "trick").length, 0);
  assert.equal(st.tricksToday, 0);
  assert.equal(st.checksToday, 2);
});

test("pendingTask returns the newest unanswered request and drops answered or old ones", () => {
  const t1 = ev("task", "10:00", { type: "remind", fromName: "Priya" });
  const t2 = ev("task", "10:05", { type: "call_me", fromName: "Priya" });
  assert.equal(pendingTask([t1, t2], at("10:10"))?.type, "call_me");
  assert.equal(pendingTask([t1, t2, ev("task_done", "10:06", { taskId: t2.id })], at("10:10"))?.id, t1.id);
  assert.equal(pendingTask([t1], at("17:00")), null);
});

test("snoozed holds a dose card back for 15 minutes", () => {
  const slot = { medId: 1, slot: "08:00", date: "2026-12-02" };
  const z = ev("snooze", "08:10", slot);
  assert.equal(snoozed([z], slot, at("08:20")), true);
  assert.equal(snoozed([z], slot, at("08:26")), false);
  assert.equal(snoozed([z], { ...slot, slot: "13:00" }, at("08:20")), false);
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

// ---- alerts can be resolved (.kiro/specs/alerts-can-be-resolved)

const keysOf = (st: ReturnType<typeof computeStatus>) => st.alerts.map((a) => a.key).sort();
const ack = (key: string, hhmm: string) => ev("ack", hhmm, { key, by: "Priya" });

test("an ack drops its alert and leaves the others", () => {
  const help = ev("help", "10:00", { via: "voice" });
  const beat = ev("heartbeat", "10:20");
  const before = computeStatus(house, [], [help, beat, ev("voice", "10:00", { seconds: 20 })], at("10:30"));
  assert.deepEqual(keysOf(before), [`help:${help.id}`]);
  const after = computeStatus(house, [], [help, beat, ev("voice", "10:00", { seconds: 20 }), ack(`help:${help.id}`, "10:25")], at("10:30"));
  assert.deepEqual(keysOf(after), []);
  assert.equal(after.mood, "calm");

  // A missed dose in the same house is not hidden by the help ack.
  const both = computeStatus(house, meds, [help, beat, ack(`help:${help.id}`, "10:25")], at("10:30"));
  assert.ok(both.alerts.some((a) => a.reason === "missed_dose"));
  assert.ok(!both.alerts.some((a) => a.reason === "help"));
});

test("acking one missed slot does not hide another slot or another day", () => {
  const events = [ev("heartbeat", "14:30"), ev("voice", "14:00", { seconds: 30 }), ack("missed:2:13:00:2026-12-02", "14:10")];
  // 14:30: Amlodipine 08:00 is missed and Metformin 13:00 is missed (60 min grace ended 14:00).
  const st = computeStatus(house, meds, events, at("14:30"));
  assert.deepEqual(
    st.alerts.filter((a) => a.reason === "missed_dose").map((a) => a.key),
    ["missed:1:08:00:2026-12-02"],
  );
  // An ack written for yesterday's key does not hide today's slot.
  const yesterday = computeStatus(house, meds, [...events.slice(0, 2), ack("missed:2:13:00:2026-12-01", "14:10")], at("14:30"));
  assert.ok(yesterday.alerts.some((a) => a.key === "missed:2:13:00:2026-12-02"));
});

test("a quiet ack lasts until new voice produces a new key", () => {
  const first = computeStatus(house, [], [ev("heartbeat", "13:00")], at("13:00"));
  const quietKey = first.alerts.find((a) => a.reason === "quiet")!.key;
  assert.ok(quietKey);
  const acked = computeStatus(house, [], [ev("heartbeat", "13:00"), ack(quietKey, "13:01")], at("13:30"));
  assert.ok(!acked.alerts.some((a) => a.reason === "quiet"));
  // Voice at 14:00, then four more silent hours: a new key, so the alert returns.
  const later = computeStatus(
    house,
    [],
    [ev("voice", "14:00", { seconds: 30 }), ev("heartbeat", "18:00"), ack(quietKey, "13:01")],
    at("18:00"),
  );
  const again = later.alerts.find((a) => a.reason === "quiet");
  assert.ok(again);
  assert.notEqual(again!.key, quietKey);
});

test("a knock answered after a help event resolves the help alert", () => {
  const help = ev("help", "10:00", { via: "voice" });
  const knock = ev("knock", "10:05", { fromName: "Priya", relation: "daughter" });
  const answer = ev("knock_answered", "10:08", { knockId: knock.id, via: "button" });
  const base = [help, knock, ev("voice", "10:00", { seconds: 20 })];
  assert.ok(computeStatus(house, [], base, at("10:10")).alerts.some((a) => a.reason === "help"));
  const resolved = computeStatus(house, [], [...base, answer], at("10:10"));
  assert.ok(!resolved.alerts.some((a) => a.reason === "help"));
  assert.equal(resolved.mood, "calm");
});

test("a knock answered before the help event does not resolve it", () => {
  const knock = ev("knock", "09:00", { fromName: "Priya", relation: "daughter" });
  const answer = ev("knock_answered", "09:02", { knockId: knock.id, via: "button" });
  const help = ev("help", "10:00", { via: "voice" });
  const st = computeStatus(house, [], [knock, answer, help, ev("voice", "10:00", { seconds: 20 })], at("10:10"));
  assert.ok(st.alerts.some((a) => a.reason === "help"));
});

test("an ack is not a sign of the device", () => {
  const st = computeStatus(house, [], [ack("quiet:x", "10:00")], at("10:05"));
  assert.equal(st.deviceOnline, false);
  assert.equal(st.lastSeenAt, null);
});
