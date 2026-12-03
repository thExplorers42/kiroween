import { test } from "node:test";
import assert from "node:assert/strict";
import {
  computeStatus,
  knockCooldown,
  knockStatus,
  latestKnock,
  pendingKnock,
} from "../lib/status.ts";
import type { HouseEvent, Household } from "../lib/types.ts";

const house: Household = {
  id: "KNOCK123",
  elderName: "Asha",
  familyName: "Priya",
  spiritName: "Hob",
  lang: "en",
  tz: "Asia/Kolkata",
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

// Fixed instant: 2026-12-02 06:00 UTC (11:30 in Kolkata, inside waking hours).
const T = Date.parse("2026-12-02T06:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
let seq = 100;
const knockEv = (at: number, id = seq++): HouseEvent => ({
  id,
  kind: "knock",
  at: iso(at),
  data: { fromName: "Priya", relation: "daughter" },
});
const answerEv = (at: number, knockId: number, via = "button"): HouseEvent => ({
  id: seq++,
  kind: "knock_answered",
  at: iso(at),
  data: { knockId, via },
});
const beat = (at: number): HouseEvent => ({ id: seq++, kind: "heartbeat", at: iso(at), data: {} });
const voice = (at: number): HouseEvent => ({ id: seq++, kind: "voice", at: iso(at), data: { seconds: 20 } });
const S = 1000;
const M = 60 * S;
const knockAlerts = (st: ReturnType<typeof computeStatus>) => st.alerts.filter((a) => a.reason === "knock_unanswered");

/** Status with a knock that is `age` ms old and a heartbeat `beatAge` ms old. */
function at(age: number, opts: { timeout?: number; beatAge?: number; extra?: HouseEvent[] } = {}) {
  const k = knockEv(T - age, 1);
  const events = [k, beat(T - (opts.beatAge ?? 0)), voice(T - (opts.beatAge ?? 60 * S)), ...(opts.extra ?? [])];
  return computeStatus({ ...house, knockTimeoutMin: opts.timeout ?? 15 }, [], events, new Date(T));
}

test("timeout boundary: 14:59 waiting, 15:00 unanswered with one push alert", () => {
  const before = at(15 * M - S);
  assert.equal(before.knock?.state, "waiting");
  assert.equal(knockAlerts(before).length, 0);

  const exact = at(15 * M);
  assert.equal(exact.knock?.state, "unanswered");
  const [a, ...rest] = knockAlerts(exact);
  assert.equal(rest.length, 0);
  assert.equal(a.key, "knock_unanswered:1");
  assert.equal(a.level, "watch");
  assert.equal(a.push, true);
  assert.equal(a.title, "No answer to your knock");

  assert.equal(knockAlerts(at(15 * M + S))[0].key, "knock_unanswered:1");
});

test("tunable timeout: 5 and 60 minute boundaries", () => {
  assert.equal(knockAlerts(at(5 * M - S, { timeout: 5 })).length, 0);
  assert.equal(knockAlerts(at(5 * M, { timeout: 5 })).length, 1);
  assert.equal(knockAlerts(at(60 * M - S, { timeout: 60 })).length, 0);
  assert.equal(knockAlerts(at(60 * M, { timeout: 60 })).length, 1);
});

test("offline device never raises the knock alert; online at exactly 10:00 does", () => {
  const off = at(20 * M, { beatAge: 11 * M });
  assert.equal(off.deviceOnline, false);
  assert.equal(off.knock?.state, "waiting");
  assert.equal(knockAlerts(off).length, 0);

  const edge = at(20 * M, { beatAge: 10 * M });
  assert.equal(edge.deviceOnline, true);
  assert.equal(knockAlerts(edge).length, 1);
});

test("a knock does not make the machine look online", () => {
  const hb = T - 30 * M;
  const st = computeStatus(house, [], [beat(hb), knockEv(T - M, 1)], new Date(T));
  assert.equal(st.deviceOnline, false);
  assert.equal(st.lastSeenAt, iso(hb));
  assert.equal(st.knock?.state, "waiting");
  assert.equal(knockAlerts(st).length, 0);
});

test("device returning inside the window gives the alert once it is online", () => {
  const k = knockEv(T - 40 * M, 1);
  const offline = computeStatus(house, [], [k, beat(T - 90 * M)], new Date(T));
  assert.equal(knockAlerts(offline).length, 0);
  const back = computeStatus(house, [], [k, beat(T - 90 * M), beat(T)], new Date(T));
  assert.equal(knockAlerts(back).length, 1);
});

test("answer wins over expiry and clears the alert", () => {
  const k = knockEv(T - 200 * M, 1);
  const st = computeStatus(house, [], [k, answerEv(T - 150 * M, 1, "voice"), beat(T)], new Date(T));
  assert.equal(st.knock?.state, "answered");
  assert.equal(st.knock?.answeredAt, iso(T - 150 * M));
  assert.equal(st.knock?.via, "voice");
  assert.equal(knockAlerts(st).length, 0);

  const live = at(20 * M, { extra: [answerEv(T - M, 1)] });
  assert.equal(live.knock?.state, "answered");
  assert.equal(knockAlerts(live).length, 0);
  assert.equal(live.knock?.via, "button");
});

test("an answer for an older knock leaves the newer knock waiting", () => {
  const events = [knockEv(T - 30 * M, 1), answerEv(T - 29 * M, 1), knockEv(T - 2 * M, 2)];
  const k = knockStatus(events, new Date(T), 15, true);
  assert.equal(k?.id, 2);
  assert.equal(k?.state, "waiting");
});

test("window expiry: 119:59 unanswered, 120:00 expired with no alert", () => {
  assert.equal(at(120 * M - S).knock?.state, "unanswered");
  const exp = at(120 * M);
  assert.equal(exp.knock?.state, "expired");
  assert.equal(knockAlerts(exp).length, 0);
  assert.equal(pendingKnock([knockEv(T - 120 * M, 1)], new Date(T)), null);
});

test("newest knock wins, ties go to the higher id", () => {
  const events = [knockEv(T - 20 * M, 1), knockEv(T - 6 * M, 2)];
  assert.equal(knockStatus(events, new Date(T), 15, true)?.id, 2);
  assert.equal(latestKnock([knockEv(T, 5), knockEv(T, 9)])?.id, 9);
  assert.equal(latestKnock([]), null);
  assert.equal(latestKnock([{ ...knockEv(T, 3), at: "not a date" }]), null);
});

test("mood is watch for an unanswered knock and alert with a missed dose", () => {
  const st = at(20 * M);
  assert.equal(st.mood, "watch");
  const med = { id: 7, name: "Amlodipine", doseLabel: "5 mg", times: ["08:00"], active: true };
  const events = [knockEv(T - 20 * M, 1), beat(T), voice(T - 60 * S)];
  const both = computeStatus(house, [med], events, new Date(T));
  assert.equal(both.mood, "alert");
  assert.equal(knockAlerts(both).length, 1);
});

test("state order holds for every age and timeout (seeded loop)", () => {
  let x = 12345;
  const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
  const order = { waiting: 0, unanswered: 1, expired: 2 } as const;
  for (let i = 0; i < 400; i++) {
    const timeout = 5 + Math.floor(rnd() * 56);
    const ageSec = Math.floor(rnd() * 201 * 60);
    const k = knockStatus([knockEv(T - ageSec * S, 1)], new Date(T), timeout, true)!;
    const expected = ageSec >= 120 * 60 ? "expired" : ageSec >= timeout * 60 ? "unanswered" : "waiting";
    assert.equal(k.state, expected, `age ${ageSec}s timeout ${timeout}`);
    const offline = knockStatus([knockEv(T - ageSec * S, 1)], new Date(T), timeout, false)!;
    assert.notEqual(offline.state, "unanswered");
    // Monotonic: a later age never gives an earlier state.
    const later = knockStatus([knockEv(T - (ageSec + 60) * S, 1)], new Date(T), timeout, true)!;
    assert.ok(order[later.state as keyof typeof order] >= order[k.state as keyof typeof order]);
  }
});

test("knock rules give the same result in zones 12 hours apart", () => {
  const events = [knockEv(T - 16 * M, 1), beat(T)];
  const a = computeStatus({ ...house, tz: "Asia/Kolkata" }, [], events, new Date(T));
  const b = computeStatus({ ...house, tz: "Pacific/Auckland" }, [], events, new Date(T));
  assert.deepEqual(a.knock, b.knock);
  assert.equal(a.knockNextAllowedAt, b.knockNextAllowedAt);
  assert.equal(a.knock?.state, "unanswered");
});

test("pendingKnock returns waiting and unanswered knocks only", () => {
  const now = new Date(T);
  assert.equal(pendingKnock([], now), null);
  assert.equal(pendingKnock([knockEv(T - M, 1)], now)?.id, 1);
  assert.equal(pendingKnock([knockEv(T - M, 1), answerEv(T, 1)], now), null);
});

test("evaluating twice returns the same alert key", () => {
  assert.equal(knockAlerts(at(20 * M))[0].key, knockAlerts(at(20 * M))[0].key);
});

/* ---- cooldown ---- */

test("cooldown: 4:59 blocked with retryAfterSec 1, exactly 5:00 allowed", () => {
  const blocked = knockCooldown([knockEv(T - (5 * M - S))], new Date(T));
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSec, 1);
  assert.equal(blocked.nextAllowedAt, iso(T + S));
  const open = knockCooldown([knockEv(T - 5 * M)], new Date(T));
  assert.equal(open.allowed, true);
  assert.equal(open.retryAfterSec, 0);
  assert.equal(open.nextAllowedAt, null);
});

test("cooldown: no knock is allowed, a future stamp is blocked for 300 s", () => {
  assert.equal(knockCooldown([], new Date(T)).allowed, true);
  const future = knockCooldown([knockEv(T + 2 * M)], new Date(T));
  assert.equal(future.allowed, false);
  assert.equal(future.retryAfterSec, 300);
});

test("an early answer does not shorten the cooldown", () => {
  const events = [knockEv(T - 4 * M, 1), answerEv(T - 3 * M, 1)];
  const cd = knockCooldown(events, new Date(T));
  assert.equal(cd.allowed, false);
  assert.equal(cd.retryAfterSec, 60);
});

test("status exposes knockNextAllowedAt only during the cooldown", () => {
  assert.ok(at(M).knockNextAllowedAt);
  assert.equal(at(6 * M).knockNextAllowedAt, null);
});
