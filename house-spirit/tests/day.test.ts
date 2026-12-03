import { test } from "node:test";
import assert from "node:assert/strict";
import { dayItems } from "../lib/day.ts";
import { computeStatus } from "../lib/status.ts";
import { zonedToUtc } from "../lib/time.ts";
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
  memory: { people: [], places: [], notes: [] },
  deviceCode: "DEV12345",
  createdAt: "2026-12-01T00:00:00Z",
};
const meds: Med[] = [
  { id: 1, name: "Amlodipine", doseLabel: "5 mg", times: ["08:00"], active: true },
  { id: 2, name: "Metformin", doseLabel: "500 mg", times: ["13:00", "20:00"], active: true },
];
const at = (hhmm: string, day = "2026-12-02") => zonedToUtc(day, hhmm, TZ);
let seq = 1;
const ev = (kind: HouseEvent["kind"], hhmm: string, data: Record<string, unknown> = {}, day = "2026-12-02"): HouseEvent => ({
  id: seq++,
  kind,
  at: at(hhmm, day).toISOString(),
  data,
});
const taken = (medId: number, slot: string, hhmm: string) => ev("dose_taken", hhmm, { medId, slot, date: "2026-12-02", via: "button" });
const build = (events: HouseEvent[], nowHHMM = "14:00") => {
  const status = computeStatus(house, meds, events, at(nowHHMM));
  return dayItems(status, events, TZ);
};
const kinds = (items: ReturnType<typeof build>) => items.map((i) => i.kind);

test("6.1 items are sorted by time, ties by key", () => {
  const items = build([ev("message_played", "12:00", { messageId: 1 }), ev("wake", "09:00"), ev("help", "10:00", { via: "voice" })]);
  const ats = items.map((i) => i.at);
  assert.deepEqual(ats, [...ats].sort());
  assert.deepEqual(kinds(items), ["dose", "wake", "help", "message", "dose", "dose"]);
  // Tie: the key breaks it.
  const tie = build([ev("help", "10:00"), ev("knock", "10:00", { fromName: "Priya" })]).filter((i) => i.at === at("10:00").toISOString());
  assert.deepEqual(tie.map((i) => i.key), [...tie.map((i) => i.key)].sort());
});

test("6.2 a taken dose sits at takenAt and shows that time", () => {
  const items = build([taken(1, "08:00", "08:20")]);
  const d = items.find((i) => i.dose?.medName === "Amlodipine")!;
  assert.equal(d.at, at("08:20").toISOString());
  assert.equal(d.time, "08:20");
  assert.equal(d.dose!.state, "taken");
  assert.equal(d.dose!.takenAt, at("08:20").toISOString());
});

test("6.3 first sign is wake when a wake came first, else voice, never both", () => {
  const a = build([ev("wake", "08:30"), ev("voice", "09:00", { seconds: 20 })]);
  assert.deepEqual(kinds(a).filter((k) => k === "wake" || k === "voice"), ["wake"]);
  const b = build([ev("voice", "08:30", { seconds: 20 }), ev("wake", "09:00")]);
  assert.deepEqual(kinds(b).filter((k) => k === "wake" || k === "voice"), ["voice"]);
  const c = build([ev("chat", "08:30"), ev("wake", "09:00")]);
  assert.deepEqual(kinds(c).filter((k) => k === "wake" || k === "voice"), ["voice"]);
  assert.equal(build([]).filter((i) => i.kind !== "dose").length, 0);
});

test("6.4 message, knock, answer and help each get a ticket", () => {
  const items = build([
    ev("message_played", "10:00", { messageId: 4 }),
    ev("knock", "11:00", { fromName: "Priya", relation: "daughter" }),
    ev("knock_answered", "11:02", { knockId: 2, via: "button" }),
    ev("help", "12:00", { via: "voice" }),
  ]);
  for (const k of ["message", "knock", "knock_answered", "help"]) assert.equal(kinds(items).filter((x) => x === k).length, 1, k);
});

test("6.5 knock carries the sender, answer carries how", () => {
  const items = build([
    ev("knock", "11:00", { fromName: "Priya" }),
    ev("knock_answered", "11:02", { via: "voice" }),
    ev("knock_answered", "11:30", { via: "button" }),
  ]);
  assert.equal(items.find((i) => i.kind === "knock")!.detail, "Priya");
  assert.deepEqual(items.filter((i) => i.kind === "knock_answered").map((i) => i.detail), ["voice", "button"]);
});

test("7.1 chats less than 20 minutes apart make one ticket at the first time", () => {
  const items = build([ev("chat", "10:00"), ev("chat", "10:19")]);
  const chats = items.filter((i) => i.kind === "chat");
  assert.equal(chats.length, 1);
  assert.equal(chats[0].at, at("10:00").toISOString());
});

test("7.2 the merged ticket sums the durations", () => {
  const chats = build([ev("chat", "10:00", { seconds: 30 }), ev("chat", "10:05", { seconds: 45 }), ev("chat", "10:10")]).filter((i) => i.kind === "chat");
  assert.equal(chats.length, 1);
  assert.equal(chats[0].detail, String(30 + 45 + 10)); // a chat with no duration counts as 10
});

test("7.3 chats 20 minutes or more apart stay separate", () => {
  assert.equal(build([ev("chat", "10:00"), ev("chat", "10:20")]).filter((i) => i.kind === "chat").length, 2);
  assert.equal(build([ev("chat", "10:00"), ev("chat", "10:45")]).filter((i) => i.kind === "chat").length, 2);
});

test("7.4 a chain of chats, each under 20 minutes apart, is one ticket", () => {
  const chats = build([ev("chat", "10:00"), ev("chat", "10:15"), ev("chat", "10:30"), ev("chat", "10:45")]).filter((i) => i.kind === "chat");
  assert.equal(chats.length, 1);
  // A gap after the chain starts a new ticket.
  assert.equal(build([ev("chat", "10:00"), ev("chat", "10:15"), ev("chat", "10:40")]).filter((i) => i.kind === "chat").length, 2);
});

test("8.1 an untaken dose stays pinned at its slot time", () => {
  const items = build([], "13:30");
  const missed = items.find((i) => i.dose?.slot === "08:00")!;
  assert.equal(missed.dose!.state, "missed");
  assert.equal(missed.at, at("08:00").toISOString());
  assert.equal(missed.time, "08:00");
  assert.equal(missed.dose!.takenAt, null);
  const due = items.find((i) => i.dose?.slot === "13:00")!;
  assert.equal(due.dose!.state, "due");
  assert.equal(due.at, at("13:00").toISOString());
});

test("8.2 a dose ticket carries name, label, slot, state and takenAt", () => {
  const d = build([], "13:30").find((i) => i.dose?.slot === "13:00")!;
  assert.deepEqual(d.dose, { medName: "Metformin", doseLabel: "500 mg", slot: "13:00", state: "due", takenAt: null });
  assert.equal(d.kind, "dose");
});

test("8.3 one dose ticket per slot, with unique keys", () => {
  const items = build([taken(1, "08:00", "08:05")]);
  assert.equal(items.filter((i) => i.kind === "dose").length, 3);
  assert.equal(new Set(items.map((i) => i.key)).size, items.length);
});

test("9.1 upcoming doses are future", () => {
  const d = build([]).find((i) => i.dose?.slot === "20:00")!;
  assert.equal(d.dose!.state, "upcoming");
  assert.equal(d.future, true);
});

test("9.2 taken, due and missed doses are not future", () => {
  const items = build([taken(1, "08:00", "08:05")]);
  assert.equal(items.find((i) => i.dose?.slot === "08:00")!.future, false);
  const items2 = build([], "13:30");
  assert.equal(items2.find((i) => i.dose?.slot === "08:00")!.future, false); // missed
  assert.equal(items2.find((i) => i.dose?.slot === "13:00")!.future, false); // due
});

test("9.3 non-dose tickets are never future", () => {
  const items = build([ev("wake", "09:00"), ev("chat", "10:00"), ev("message_played", "11:00"), ev("help", "12:00")]);
  for (const i of items.filter((x) => x.kind !== "dose")) assert.equal(i.future, false);
});

test("10.1 events from other days are excluded", () => {
  const items = build([ev("wake", "09:00", {}, "2026-12-01"), ev("knock", "09:00", { fromName: "Priya" }, "2026-12-01"), ev("help", "10:00")]);
  assert.deepEqual(kinds(items).filter((k) => k !== "dose"), ["help"]);
});

test("10.2 the date test uses the household timezone", () => {
  // 23:30 IST on 1 Dec is 18:00 UTC on 1 Dec; 00:30 IST on 2 Dec is 19:00 UTC on 1 Dec.
  const lateYesterday = ev("help", "23:30", {}, "2026-12-01");
  const earlyToday = ev("help", "00:30");
  assert.equal(earlyToday.at.slice(0, 10), "2026-12-01");
  const items = build([lateYesterday, earlyToday]);
  assert.deepEqual(items.filter((i) => i.kind === "help").map((i) => i.time), ["00:30"]);
});

test("10.3 events with an unparsable time are excluded", () => {
  const bad: HouseEvent = { id: seq++, kind: "help", at: "not a date", data: {} };
  assert.equal(build([bad]).filter((i) => i.kind === "help").length, 0);
});

test("10.4 events after now (beyond 5 minutes) are excluded", () => {
  const items = build([ev("help", "14:04"), ev("knock", "14:06", { fromName: "Priya" })], "14:00");
  assert.deepEqual(kinds(items).filter((k) => k !== "dose"), ["help"]);
});

test("10.5 heartbeat, dose_taken, alert and ack make no ticket of their own", () => {
  const items = build([ev("heartbeat", "09:00", {}), taken(1, "08:00", "08:05"), ev("alert", "10:00", { key: "k" }), ev("ack", "10:05", { key: "k", by: "P" })]);
  assert.deepEqual(kinds(items), ["dose", "dose", "dose"]);
});

test("10.6 a voice event with zero seconds is not the first sign of the day", () => {
  assert.equal(build([ev("voice", "09:00", { seconds: 0 })]).filter((i) => i.kind === "voice").length, 0);
  assert.equal(build([ev("voice", "09:00", { seconds: 12 })]).filter((i) => i.kind === "voice").length, 1);
});
