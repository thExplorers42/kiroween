import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.VAPID_PRIVATE_KEY;
register("./route-hooks.mjs", import.meta.url);

const { store } = await import("../lib/store.ts");
const knockRoute = await import("../app/api/household/[code]/knock/route.ts");
const eventsRoute = await import("../app/api/household/[code]/events/route.ts");
const houseRoute = await import("../app/api/household/[code]/route.ts");
const skipRoute = await import("../app/api/household/[code]/demo-skip/route.ts");

let n = 0;
async function makeHouse(isDemo = false): Promise<string> {
  const id = `ROUTE${String(++n).padStart(3, "0")}`; // 8 characters, valid alphabet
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
      isDemo,
      clockOffsetMin: 0,
      phone: "",
      familyRelation: "family" as const,
      memory: { people: [], places: [], notes: [] },
      deviceCode: "DEV12345",
    },
    [],
  );
  return id;
}

let ip = 0;
const post = (url: string, body: unknown, raw = false) =>
  new Request(`http://localhost${url}`, {
    method: "POST",
    headers: { "x-forwarded-for": `10.1.${Math.floor(++ip / 250)}.${ip % 250}` },
    body: raw ? (body as string) : JSON.stringify(body),
  });
const ctx = (code: string) => ({ params: Promise.resolve({ code }) });
const good = { fromName: "Priya", relation: "daughter" };
const kinds = async (id: string, kind: string) =>
  (await store().listEvents(id, new Date(0))).filter((e) => e.kind === kind);
const knock = (id: string, body: unknown = good, raw = false) => knockRoute.POST(post("/k", body, raw), ctx(id));
const answer = (id: string, via?: string) => eventsRoute.POST(post("/e", { kind: "knock_answered", via }), ctx(id));
const patch = (id: string, body: unknown) =>
  houseRoute.PATCH(
    new Request("http://localhost/h", { method: "PATCH", headers: { "x-forwarded-for": `10.9.9.${++ip % 250}` }, body: JSON.stringify(body) }),
    ctx(id),
  );

test("a valid knock is stored and the state is waiting", async () => {
  const id = await makeHouse();
  const res = await knock(id);
  assert.equal(res.status, 200);
  const state = await res.json();
  assert.equal(state.status.knock.state, "waiting");
  const events = await kinds(id, "knock");
  assert.equal(events.length, 1);
  assert.deepEqual(events[0].data, { fromName: "Priya", relation: "daughter" });
});

test("unknown code gives 404", async () => {
  const res = await knock("ZZZZZZZZ");
  assert.equal(res.status, 404);
});

test("bad bodies give 400 and store nothing", async () => {
  const id = await makeHouse();
  const cases: [unknown, boolean][] = [
    [{ fromName: "", relation: "daughter" }, false],
    [{ fromName: "x".repeat(41), relation: "daughter" }, false],
    [{ fromName: "Priya", relation: "cousin" }, false],
    [{ fromName: "Priya" }, false],
    ["not json", true],
    ["[1]", true],
  ];
  for (const [body, raw] of cases) {
    const res = await knock(id, body, raw);
    assert.equal(res.status, 400, JSON.stringify(body));
    assert.ok((await res.json()).error);
  }
  assert.equal((await kinds(id, "knock")).length, 0);
});

test("a second knock inside 5 minutes gives 429 with retryAfterSec", async () => {
  const id = await makeHouse();
  assert.equal((await knock(id)).status, 200);
  const res = await knock(id);
  assert.equal(res.status, 429);
  const body = await res.json();
  assert.ok(body.retryAfterSec > 0 && body.retryAfterSec <= 300);
  assert.equal((await kinds(id, "knock")).length, 1);
});

test("a knock is allowed after the household clock skips 5 minutes", async () => {
  const id = await makeHouse();
  await knock(id);
  await store().updateHousehold(id, { clockOffsetMin: 5 });
  assert.equal((await knock(id)).status, 200);
  assert.equal((await kinds(id, "knock")).length, 2);
});

test("an answer is stored once and the second answer is not", async () => {
  const id = await makeHouse();
  await knock(id);
  const first = await (await answer(id, "voice")).json();
  assert.equal(first.answered, true);
  assert.equal(first.state.status.knock.state, "answered");
  assert.equal(first.state.status.knock.via, "voice");
  const second = await (await answer(id)).json();
  assert.equal(second.answered, false);
  assert.equal((await kinds(id, "knock_answered")).length, 1);
});

test("an unknown via is stored as button", async () => {
  const id = await makeHouse();
  await knock(id);
  await answer(id, "carrier pigeon");
  assert.equal((await kinds(id, "knock_answered"))[0].data.via, "button");
});

test("an answer with nothing pending stores nothing and sends no push claim", async () => {
  const id = await makeHouse();
  const body = await (await answer(id)).json();
  assert.equal(body.answered, false);
  assert.equal((await kinds(id, "knock_answered")).length, 0);
  const claimed = [...(store() as unknown as { alerts: Set<string> }).alerts].filter((k) => k.startsWith(`${id}|knock_answered`));
  assert.equal(claimed.length, 0);
});

test("two answers at the same time claim the push once", async () => {
  const id = await makeHouse();
  await knock(id);
  await Promise.all([answer(id), answer(id)]);
  const claimed = [...(store() as unknown as { alerts: Set<string> }).alerts].filter((k) => k.startsWith(`${id}|knock_answered`));
  assert.equal(claimed.length, 1);
});

test("PATCH knockTimeoutMin validates strictly", async () => {
  const id = await makeHouse();
  for (const bad of [4, 61, 15.5, "20", null]) {
    const res = await patch(id, { knockTimeoutMin: bad });
    assert.equal(res.status, 400, String(bad));
    assert.ok((await res.json()).error);
    assert.equal((await store().getHousehold(id))?.knockTimeoutMin, 15);
  }
  for (const ok of [5, 60]) {
    assert.equal((await patch(id, { knockTimeoutMin: ok })).status, 200);
    assert.equal((await store().getHousehold(id))?.knockTimeoutMin, ok);
  }
});

test("demo skip with keepOnline records a heartbeat; non-demo is 403", async (t) => {
  // Pin the wall clock to 11:30 in Kolkata so the "same evening" limit of the skip route cannot interfere.
  const realNow = Date.now;
  Date.now = () => Date.parse("2026-12-02T06:00:00Z");
  t.after(() => {
    Date.now = realNow;
  });
  const demo = await makeHouse(true);
  await knock(demo);
  const res = await skipRoute.POST(post("/s", { minutes: 20, keepOnline: true }), ctx(demo));
  assert.equal(res.status, 200);
  const state = await res.json();
  assert.equal(state.status.deviceOnline, true);
  assert.equal(state.status.knock.state, "unanswered");
  assert.ok(state.status.alerts.some((a: { reason: string }) => a.reason === "knock_unanswered"));

  const real = await makeHouse(false);
  const denied = await skipRoute.POST(post("/s", { minutes: 20, keepOnline: true }), ctx(real));
  assert.equal(denied.status, 403);
});
