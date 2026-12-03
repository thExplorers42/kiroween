/**
 * Seeds a fresh demo household per visitor, so every judge sees both sides at once and nobody's
 * taps collide. The seeded day: morning tablet taken, a dose due right now, voices through the day,
 * one unheard message from the granddaughter.
 */
import { freshPairingCode, newCode } from "./codes";
import { store } from "./store";
import { localParts, safeTz } from "./time";
import type { Lang } from "./types";
import { LANGS } from "./types";
import { spiritFor } from "./spirits";
import { DEFAULT_KNOCK_TIMEOUT_MIN } from "./status";

const MIN = 60_000;

/** All IANA zones we may pick from when the visitor's own clock is at night. */
const ZONES = [
  "Pacific/Honolulu",
  "America/Anchorage",
  "America/Los_Angeles",
  "America/Denver",
  "America/Chicago",
  "America/New_York",
  "America/Sao_Paulo",
  "Atlantic/Azores",
  "Europe/London",
  "Europe/Warsaw",
  "Europe/Athens",
  "Europe/Moscow",
  "Asia/Dubai",
  "Asia/Karachi",
  "Asia/Kolkata",
  "Asia/Dhaka",
  "Asia/Bangkok",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Australia/Brisbane",
  "Pacific/Noumea",
  "Pacific/Auckland",
];

/** Keep the visitor's timezone if it is daytime there; otherwise pick one where it is early afternoon. */
export function demoTimezone(visitorTz: string, now = new Date()): string {
  const tz = safeTz(visitorTz);
  const h = localParts(now, tz).hh;
  if (h >= 9 && h < 18) return tz;
  let best = ZONES[0];
  let bestDist = 99;
  for (const z of ZONES) {
    const lh = localParts(now, z).hh;
    const dist = Math.abs(lh - 13);
    if (dist < bestDist) {
      best = z;
      bestDist = dist;
    }
  }
  return best;
}

function hhmm(totalMin: number): string {
  const m = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMin)));
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

const r15 = (m: number) => Math.floor(m / 15) * 15;

export async function createDemoHousehold(visitorTz: string, langIn?: string): Promise<{ code: string; deviceCode: string }> {
  const s = store();
  const lang: Lang = LANGS.includes(langIn as Lang) ? (langIn as Lang) : "en";
  const now = new Date();
  const tz = demoTimezone(visitorTz, now);
  const lp = localParts(now, tz);
  const nowMin = lp.hh * 60 + lp.mm;
  const id = newCode("D");
  const deviceCode = await freshPairingCode(async (c) => (await s.getHouseholdByDeviceCode(c)) !== null);

  const morning = hhmm(r15(Math.max(7 * 60, nowMin - 300)));
  const dueNow = hhmm(nowMin - 2);
  const evening = hhmm(Math.min(23 * 60 + 30, r15(nowMin + 300)));
  // Just outside the 90-minute "early" window, so tapping "I took it" now does not confirm it too. After
  // "Skip ahead" (150 minutes) it is 50 minutes late, past the demo's 30-minute grace: a real missed dose.
  const later = hhmm(nowMin + 100);

  await s.createHousehold(
    {
      id,
      elderName: "Mum",
      familyName: "Sam",
      spiritName: spiritFor(lang).name,
      lang,
      tz,
      quietHours: 2,
      wakeHour: 7,
      sleepHour: 23,
      graceMin: 30,
      isDemo: true,
      knockTimeoutMin: DEFAULT_KNOCK_TIMEOUT_MIN,
      clockOffsetMin: 0,
      // A fictional number from Ofcom's range reserved for drama (020 7946 0xxx): the Call button works, nobody answers.
      phone: "+44 20 7946 0123",
      familyRelation: "son",
      deviceCode,
    },
    [
      { name: "Amlodipine", doseLabel: "5 mg, 1 tablet", times: [morning], active: true },
      { name: "Metformin", doseLabel: "500 mg, with food", times: [dueNow, evening], active: true },
      { name: "Vitamin D", doseLabel: "1 capsule", times: [later], active: true },
    ],
  );
  const meds = await s.listMeds(id);
  const aml = meds.find((m) => m.name === "Amlodipine")!;

  const ago = (min: number) => new Date(now.getTime() - min * MIN);
  const morningAt = now.getTime() - (nowMin - (Number(morning.slice(0, 2)) * 60 + Number(morning.slice(3)))) * MIN;

  const writes: Promise<unknown>[] = [];
  writes.push(s.addEvent(id, "wake", {}, new Date(morningAt - 20 * MIN)));
  writes.push(
    s.addEvent(id, "dose_taken", { medId: aml.id, slot: morning, date: lp.dateKey, via: "button" }, new Date(morningAt + 7 * MIN)),
  );
  // Voice activity in 10-minute buckets from the morning until 40 minutes ago, with a lunch nap gap.
  const morningMin = Number(morning.slice(0, 2)) * 60 + Number(morning.slice(3));
  for (let m = nowMin - morningMin + 15; m >= 45; m -= 10) {
    const quiet = m % 70 < 10;
    if (quiet) continue;
    const seconds = 8 + ((m * 37) % 70);
    writes.push(s.addEvent(id, "voice", { seconds }, ago(m)));
  }
  writes.push(s.addEvent(id, "chat", { seconds: 40, turns: 3 }, ago(Math.min(280, nowMin - 30))));
  writes.push(s.addEvent(id, "chat", { seconds: 25, turns: 2 }, ago(95)));
  writes.push(s.addEvent(id, "heartbeat", {}, ago(2)));
  await Promise.all(writes);

  await s.addMessage(id, {
    fromName: "Sam",
    relation: "son",
    text: "Mum, the plumber is coming on Thursday at ten. I will call you after.",
    audio: null,
    audioMime: null,
    durationSec: 0,
    createdAt: ago(200),
  });
  const played = await s.listMessages(id, 1);
  await s.markMessagePlayed(id, played[0].id, ago(150));
  await s.addMessage(id, {
    fromName: "Lily",
    relation: "granddaughter",
    text: "Hi Gran! I passed my driving test today. I will drive over on Sunday and we can bake something.",
    audio: null,
    audioMime: null,
    durationSec: 0,
    createdAt: ago(25),
  });
  return { code: id, deviceCode };
}
