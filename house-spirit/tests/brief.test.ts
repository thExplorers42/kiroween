import { test } from "node:test";
import assert from "node:assert/strict";
import { answerQuestion, familyBrief } from "../lib/brief.ts";
import { computeStatus } from "../lib/status.ts";
import { zonedToUtc } from "../lib/time.ts";
import type { HouseEvent, Household, Med } from "../lib/types.ts";

const TZ = "Asia/Kolkata";
const house: Household = {
  id: "BRIEF001",
  elderName: "Amma",
  familyName: "Ravi",
  spiritName: "the house spirit",
  lang: "en",
  tz: TZ,
  quietHours: 6,
  wakeHour: 6,
  sleepHour: 22,
  graceMin: 60,
  knockTimeoutMin: 15,
  isDemo: false,
  clockOffsetMin: 0,
  phone: "",
  familyRelation: "son",
  deviceCode: "12345678",
  memory: { people: [], places: [], notes: [] },
  createdAt: "2026-12-01T00:00:00Z",
};
const meds: Med[] = [
  { id: 1, name: "Amlodipine", doseLabel: "5 mg", times: ["08:00"], active: true },
  { id: 2, name: "Metformin", doseLabel: "500 mg", times: ["13:00"], active: true },
];
const at = (hhmm: string) => zonedToUtc("2026-12-02", hhmm, TZ);
let seq = 1;
const ev = (kind: HouseEvent["kind"], hhmm: string, data: Record<string, unknown> = {}): HouseEvent => ({ id: seq++, kind, at: at(hhmm).toISOString(), data });
const took = (medId: number, slot: string, hhmm: string) => ev("dose_taken", hhmm, { medId, slot, date: "2026-12-02" });

test("a calm morning reads as doing well, with the dose count", () => {
  const events = [ev("wake", "07:00"), took(1, "08:00", "08:05")];
  const st = computeStatus(house, meds, events, at("09:00"));
  const b = familyBrief(house, st);
  assert.equal(b.tone, "calm");
  assert.equal(b.line, "Amma is doing well today.");
  assert.match(b.detail, /1 of 2 doses taken/);
  assert.match(b.detail, /Next: Metformin at 13:00/);
});

test("a missed dose leads the brief, ahead of a trick", () => {
  const events = [ev("wake", "07:00"), ev("trick", "10:42", { verdict: "trick", kind: "prize", label: "Prize or lottery bait" })];
  const st = computeStatus(house, meds, events, at("10:50"));
  const b = familyBrief(house, st);
  assert.equal(b.line, "Amma has not confirmed a dose.");
  assert.notEqual(b.tone, "calm");
  assert.match(b.detail, /1 more thing below/);
});

test("a trick on its own is one thing to check", () => {
  const events = [ev("wake", "07:00"), took(1, "08:00", "08:05"), ev("trick", "10:42", { verdict: "trick", kind: "prize", label: "Prize or lottery bait" })];
  const b = familyBrief(house, computeStatus(house, meds, events, at("10:50")));
  assert.equal(b.line, "Amma is doing fine, with one thing to check.");
  assert.match(b.detail, /A trick was turned away at 10:42/);
});

test("Ask about tablets answers from the log, dose by dose", () => {
  const events = [ev("wake", "07:00"), took(1, "08:00", "08:05")];
  const st = computeStatus(house, meds, events, at("14:30"));
  const a = answerQuestion("Did she take her tablets today?", house, st, ["Amlodipine", "Metformin"]);
  assert.match(a.answer, /^Partly\./);
  assert.match(a.answer, /Amlodipine \(08:00\): taken at 08:05/);
  assert.match(a.answer, /Metformin \(13:00\): not marked as taken/);
  assert.ok(a.looked.length > 0);
  const named = answerQuestion("did she take metformin", house, st, ["Amlodipine", "Metformin"]);
  assert.match(named.answer, /^Not yet\./);
});

test("Ask about tricks never invents a message and says the text is not kept", () => {
  const none = answerQuestion("any scams today?", house, computeStatus(house, meds, [], at("09:00")), []);
  assert.match(none.answer, /has not checked any messages/);
  const st = computeStatus(house, meds, [ev("trick", "10:42", { verdict: "trick", kind: "prize" }), ev("trick", "11:00", { verdict: "safe", kind: null })], at("11:10"));
  const a = answerQuestion("Any tricks?", house, st, []);
  assert.match(a.answer, /checked 2 messages today; 1 was a trick/);
  assert.ok(a.looked.some((l) => /never keeps the message text/.test(l)));
});

test("an unknown question falls back to the day summary", () => {
  const st = computeStatus(house, meds, [ev("wake", "07:00"), ev("chat", "07:10", { seconds: 60 })], at("09:00"));
  const a = answerQuestion("what is the weather", house, st, []);
  assert.match(a.answer, /Amma/);
  assert.match(a.answer, /1 talk with the spirit today/);
});
