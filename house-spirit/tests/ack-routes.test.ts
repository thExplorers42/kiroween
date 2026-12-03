import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.VAPID_PRIVATE_KEY;
register("./route-hooks.mjs", import.meta.url);

const { store } = await import("../lib/store.ts");
const ackRoute = await import("../app/api/household/[code]/ack/route.ts");

let n = 0;
async function makeHouse(): Promise<{ id: string; deviceCode: string }> {
  const id = `ACKRT${String(++n).padStart(3, "0")}`;
  const deviceCode = `ACKDV${String(n).padStart(3, "0")}`;
  await store().createHousehold(
    {
      id,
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
      familyRelation: "family" as const,
      memory: { people: [], places: [], notes: [] },
      deviceCode,
    },
    [],
  );
  return { id, deviceCode };
}

let ip = 0;
const post = (body: unknown, raw = false) =>
  new Request("http://localhost/ack", {
    method: "POST",
    headers: { "x-forwarded-for": `10.2.${Math.floor(++ip / 250)}.${ip % 250}` },
    body: raw ? (body as string) : JSON.stringify(body),
  });
const ctx = (code: string) => ({ params: Promise.resolve({ code }) });
const acks = async (id: string) => (await store().listEvents(id, new Date(0))).filter((e) => e.kind === "ack");

/** A help event that is current, so `help:<id>` is an alert on the dashboard. */
async function withHelp(id: string) {
  const e = await store().addEvent(id, "help", { via: "voice" }, new Date());
  await store().addEvent(id, "heartbeat", {}, new Date());
  return `help:${e.id}`;
}

test("the family code stores an ack and the alert disappears", async () => {
  const { id } = await makeHouse();
  const key = await withHelp(id);
  const res = await ackRoute.POST(post({ key, fromName: "Priya" }), ctx(id));
  assert.equal(res.status, 200);
  const state = await res.json();
  assert.ok(!state.status.alerts.some((a: { key: string }) => a.key === key));
  const stored = await acks(id);
  assert.equal(stored.length, 1);
  assert.deepEqual(stored[0].data, { key, by: "Priya" });
});

test("the device code is refused and nothing is stored", async () => {
  const { id, deviceCode } = await makeHouse();
  const key = await withHelp(id);
  const res = await ackRoute.POST(post({ key, fromName: "Priya" }), ctx(deviceCode));
  assert.equal(res.status, 404);
  assert.equal((await acks(id)).length, 0);
});

test("an unknown code gets 404", async () => {
  const res = await ackRoute.POST(post({ key: "help:1", fromName: "Priya" }), ctx("NOSUCH22"));
  assert.equal(res.status, 404);
});

test("bad bodies get 400 and store nothing", async () => {
  const { id } = await makeHouse();
  const key = await withHelp(id);
  const cases: Array<[unknown, boolean]> = [
    ["not json", true],
    [{ fromName: "Priya" }, false],
    [{ key: 5, fromName: "Priya" }, false],
    [{ key: "drop table", fromName: "Priya" }, false],
    [{ key: "x".repeat(200) + ":1", fromName: "Priya" }, false],
    [{ key, fromName: "" }, false],
    [{ key, fromName: "x".repeat(41) }, false],
    [{ key }, false],
  ];
  for (const [body, raw] of cases) {
    const res = await ackRoute.POST(post(body, raw), ctx(id));
    assert.equal(res.status, 400, JSON.stringify(body).slice(0, 40));
  }
  assert.equal((await acks(id)).length, 0);
});

test("a key that is not a current alert stores nothing and returns 200", async () => {
  const { id } = await makeHouse();
  const res = await ackRoute.POST(post({ key: "help:99999", fromName: "Priya" }), ctx(id));
  assert.equal(res.status, 200);
  assert.equal((await acks(id)).length, 0);
});
