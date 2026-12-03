import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// lib/store.ts imports values from "./types" without an extension, as Next.js does; the hook resolves it.
register("./route-hooks.mjs", import.meta.url);

delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
const { store, usingMemoryStore } = await import("../lib/store.ts");
const { DEFAULT_KNOCK_TIMEOUT_MIN } = await import("../lib/status.ts");

const base = {
  elderName: "Asha",
  familyName: "Priya",
  spiritName: "Hob",
  lang: "en" as const,
  tz: "Asia/Kolkata",
  quietHours: 4,
  wakeHour: 8,
  sleepHour: 21,
  graceMin: 60,
  knockTimeoutMin: DEFAULT_KNOCK_TIMEOUT_MIN,
  isDemo: false,
  clockOffsetMin: 0,
  phone: "",
  familyRelation: "family" as const,
  deviceCode: "DEV12345",
  memory: { people: [{ name: "Priya", relation: "daughter" as const, phone: "+15550100" }], places: [], notes: ["Likes bhajans"] },
};

test("memory store is used without DATABASE_URL", () => {
  assert.equal(usingMemoryStore(), true);
});

test("knock timeout defaults to 15 and updates", async () => {
  const s = store();
  await s.createHousehold({ ...base, id: "STORE001" }, []);
  assert.equal((await s.getHousehold("STORE001"))?.knockTimeoutMin, 15);
  await s.updateHousehold("STORE001", { knockTimeoutMin: 30 });
  assert.equal((await s.getHousehold("STORE001"))?.knockTimeoutMin, 30);
});

test("knock and answer events round-trip", async () => {
  const s = store();
  await s.createHousehold({ ...base, id: "STORE002" }, []);
  const at = new Date("2026-12-02T06:00:00Z");
  const k = await s.addEvent("STORE002", "knock", { fromName: "Priya", relation: "daughter" }, at);
  await s.addEvent("STORE002", "knock_answered", { knockId: k.id, via: "voice" }, new Date(at.getTime() + 60_000));
  const list = await s.listEvents("STORE002", new Date(at.getTime() - 1000));
  assert.deepEqual(list.map((e) => e.kind), ["knock", "knock_answered"]);
  assert.deepEqual(list[0].data, { fromName: "Priya", relation: "daughter" });
  assert.deepEqual(list[1].data, { knockId: k.id, via: "voice" });
});

test("claimAlert returns true once", async () => {
  const s = store();
  await s.createHousehold({ ...base, id: "STORE003" }, []);
  assert.equal(await s.claimAlert("STORE003", "knock_answered:1"), true);
  assert.equal(await s.claimAlert("STORE003", "knock_answered:1"), false);
});

test("memory round-trips and updates", async () => {
  const s = store();
  await s.createHousehold({ ...base, id: "STORE004" }, []);
  assert.deepEqual((await s.getHousehold("STORE004"))?.memory.people[0].name, "Priya");
  await s.updateHousehold("STORE004", { memory: { people: [], places: [{ name: "temple", address: "MG Road" }], notes: [] } });
  const h = await s.getHousehold("STORE004");
  assert.equal(h?.memory.people.length, 0);
  assert.equal(h?.memory.places[0].name, "temple");
});
