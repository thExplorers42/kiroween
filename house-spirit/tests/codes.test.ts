import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;
delete process.env.VAPID_PRIVATE_KEY;
register("./route-hooks.mjs", import.meta.url);

const { freshPairingCode, isPairingCode, newCode, newPairingCode, normalizeCode, prettyCode } = await import("../lib/codes.ts");
const client = await import("../lib/client/format.ts");
const { store } = await import("../lib/store.ts");
const createRoute = await import("../app/api/household/route.ts");
const houseRoute = await import("../app/api/household/[code]/route.ts");

test("pairing codes are 8 digits, any of 0-9", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 2000; i++) {
    const c = newPairingCode();
    assert.match(c, /^\d{8}$/);
    for (const ch of c) seen.add(ch);
  }
  // No look-alike filtering any more: every digit can appear.
  assert.equal(seen.size, 10);
});

test("family codes always contain a letter, so they never clash with a pairing code", () => {
  for (let i = 0; i < 2000; i++) {
    const c = newCode();
    assert.match(c, /^[A-Z0-9]{8}$/);
    assert.match(c, /[A-Z]/);
    assert.equal(isPairingCode(c), false);
  }
});

test("normalizeCode takes new numeric codes and old letter codes", () => {
  assert.equal(normalizeCode("4821 7730"), "48217730");
  assert.equal(normalizeCode("4821-7730"), "48217730");
  assert.equal(normalizeCode("k7q4-mx9p"), "K7Q4MX9P");
  assert.equal(normalizeCode("1234"), null);
  assert.equal(normalizeCode(""), null);
});

test("prettyCode groups numbers with a space and keeps the dash on old codes", () => {
  assert.equal(prettyCode("48217730"), "4821 7730");
  assert.equal(prettyCode("K7Q4MX9P"), "K7Q4-MX9P");
  assert.equal(client.prettyCode("48217730"), "4821 7730");
  assert.equal(client.prettyCode("k7q4mx9p"), "K7Q4-MX9P");
});

test("freshPairingCode skips codes already in use", async () => {
  const used = new Set<string>();
  let calls = 0;
  const code = await freshPairingCode(async (c) => {
    calls++;
    if (calls === 1) {
      used.add(c);
      return true;
    }
    return used.has(c);
  });
  assert.match(code, /^\d{8}$/);
  assert.ok(!used.has(code));
  assert.ok(calls >= 2);
});

const post = (body: unknown) =>
  new Request("http://localhost/api/household", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "10.9.0.1" },
    body: JSON.stringify(body),
  });
const ctx = (code: string) => ({ params: Promise.resolve({ code }) });

test("setup creates a new house and returns a numeric pairing code, without being given any code", async () => {
  const res = await createRoute.POST(post({ elderName: "Asha", familyName: "Priya", tz: "Asia/Kolkata", meds: [] }));
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.match(body.deviceCode, /^\d{8}$/);
  assert.match(body.code, /[A-Z]/);
  // The tablet can open the house with the numeric code, typed with or without the space.
  const byDevice = await houseRoute.GET(new Request("http://localhost/x"), ctx(prettyCode(body.deviceCode)));
  assert.equal(byDevice.status, 200);
  const data = await byDevice.json();
  assert.equal(data.house.elderName, "Asha");
  // The tablet never sees the family code.
  assert.equal(data.house.id, body.deviceCode);
});

test("an old letter pairing code keeps working", async () => {
  await store().createHousehold(
    {
      id: "OLDFAM22",
      elderName: "Ida",
      familyName: "Jo",
      spiritName: "Hob",
      lang: "en",
      tz: "UTC",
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
      deviceCode: "K7Q4MX9P",
    },
    [],
  );
  const res = await houseRoute.GET(new Request("http://localhost/x"), ctx("k7q4-mx9p"));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).house.elderName, "Ida");
});
