import { test } from "node:test";
import assert from "node:assert/strict";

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
