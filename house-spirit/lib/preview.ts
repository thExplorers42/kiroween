/**
 * Two ready-made households for a local preview (in-memory store only, never with a real database):
 *  - device KITCHEN1 / family FAMILY01: a dose due right now and one unheard message.
 *  - device KITCHEN2 / family FAMILY02: the evening dose was missed two hours ago.
 * Each is seeded the first time its code is opened, so the schedule is relative to when the owner looks.
 */
import { store, usingMemoryStore } from "./store";
import { localParts, safeTz } from "./time";
import { DEFAULT_KNOCK_TIMEOUT_MIN } from "./status";

const MIN = 60_000;
const PREVIEWS = [
  // A 4-hour grace keeps the first house "due" (not missed) for a while after the owner first opens it.
  { id: "FAMILY01", deviceCode: "KITCHEN1", dueAgoMin: 3, graceMin: 240 },
  { id: "FAMILY02", deviceCode: "KITCHEN2", dueAgoMin: 125, graceMin: 60 },
] as const;

const hhmm = (m: number) => {
  const v = Math.max(0, Math.min(23 * 60 + 59, Math.round(m)));
  return `${String(Math.floor(v / 60)).padStart(2, "0")}:${String(v % 60).padStart(2, "0")}`;
};

const seeding = new Map<string, Promise<void>>();

export async function ensurePreviewHousehold(code: string): Promise<void> {
  if (!usingMemoryStore()) return;
  const p = PREVIEWS.find((x) => x.id === code || x.deviceCode === code);
  if (!p) return;
  if (!seeding.has(p.id)) seeding.set(p.id, seed(p));
  await seeding.get(p.id);
}

async function seed(p: (typeof PREVIEWS)[number]) {
  const s = store();
  if (await s.getHousehold(p.id)) return;
  const tz = safeTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  const now = new Date();
  const lp = localParts(now, tz);
  const nowMin = lp.hh * 60 + lp.mm;
  // Just after midnight there is no morning yet: the earlier dose sits at 00:00 and was taken a few minutes later.
  const morningMin = Math.max(0, Math.min(8 * 60, nowMin - 180));
  const morning = hhmm(morningMin);
  const due = hhmm(Math.max(morningMin + 1, nowMin - p.dueAgoMin));
  await s.createHousehold(
    {
      id: p.id,
      deviceCode: p.deviceCode,
      elderName: "Rose",
      familyName: "Sam",
      spiritName: "Hob",
      lang: "en",
      tz,
      quietHours: 4,
      wakeHour: 7,
      sleepHour: 23,
      graceMin: p.graceMin,
      isDemo: false,
      knockTimeoutMin: DEFAULT_KNOCK_TIMEOUT_MIN,
      clockOffsetMin: 0,
      phone: "",
      familyRelation: "daughter",
      memory: { people: [{ name: "Sam", relation: "daughter", phone: "+1 555 0123" }], places: [], notes: [] },
    },
    [
      { name: "Amlodipine", doseLabel: "5 mg, 1 tablet", times: [morning], active: true },
      { name: "Metformin", doseLabel: "500 mg, with food", times: [due], active: true },
    ],
  );
  const meds = await s.listMeds(p.id);
  const aml = meds.find((m) => m.name === "Amlodipine")!;
  const ago = (m: number) => new Date(now.getTime() - m * MIN);
  await s.addEvent(p.id, "wake", {}, ago(Math.max(1, nowMin - morningMin)));
  await s.addEvent(p.id, "dose_taken", { medId: aml.id, slot: morning, date: lp.dateKey, via: "button" }, ago(Math.max(1, nowMin - morningMin - 6)));
  for (let m = nowMin - morningMin; m >= 30; m -= 15) await s.addEvent(p.id, "voice", { seconds: 10 + ((m * 37) % 50) }, ago(m));
  await s.addEvent(p.id, "heartbeat", {}, ago(1));
  await s.addMessage(p.id, {
    fromName: "Sam",
    relation: "daughter",
    text: "Hi Mum, I will ring you on Sunday after lunch. Love you.",
    audio: null,
    audioMime: null,
    durationSec: 0,
    createdAt: ago(40),
  });
}
