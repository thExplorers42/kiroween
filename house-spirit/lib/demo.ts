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
  const later = hhmm(Math.min(23 * 60 + 40, nowMin + 100));

  const names = DEMO_NAMES[lang];
  await s.createHousehold(
    {
      id,
      elderName: names.elder,
      familyName: names.family,
      spiritName: spiritFor(lang).name,
      lang,
      tz,
      quietHours: 3,
      wakeHour: 6,
      sleepHour: 23,
      graceMin: 30,
      isDemo: true,
      knockTimeoutMin: DEFAULT_KNOCK_TIMEOUT_MIN,
      clockOffsetMin: 0,
      // Fictional numbers (the 555-01xx range is reserved for fiction): the Call button works, nobody answers.
      phone: "+1 555 0142",
      familyRelation: "son",
      deviceCode,
      memory: {
        people: [
          { name: names.family, relation: "son", phone: "+1 555 0123" },
          { name: names.daughter, relation: "daughter", phone: "+1 555 0177" },
          { name: names.doctor, relation: "doctor", phone: "+1 555 0190" },
        ],
        places: [
          { name: names.temple, address: names.templeAddress },
          { name: names.clinic, address: names.clinicAddress },
        ],
        notes: names.notes,
        routines: [{ name: "Morning bhajan", when: "after tea" }],
      },
    },
    [
      { name: "Amlodipine", doseLabel: "5 mg, 1 tablet", times: [morning], active: true },
      { name: "Metformin", doseLabel: "500 mg, after food", times: [dueNow, evening], active: true },
      { name: "Vitamin D", doseLabel: "1 capsule", times: [later], active: true },
    ],
  );
  const meds = await s.listMeds(id);
  const aml = meds.find((m) => m.name === "Amlodipine")!;

  const ago = (min: number) => new Date(now.getTime() - min * MIN);
  const morningMin = Number(morning.slice(0, 2)) * 60 + Number(morning.slice(3));
  const sinceMorning = Math.max(60, nowMin - morningMin);

  const writes: Promise<unknown>[] = [];
  writes.push(s.addEvent(id, "wake", {}, ago(sinceMorning + 20)));
  writes.push(s.addEvent(id, "reminders", { state: "on" }, ago(sinceMorning + 19)));
  writes.push(s.addEvent(id, "dose_taken", { medId: aml.id, slot: morning, date: lp.dateKey, via: "button" }, ago(sinceMorning - 6)));
  writes.push(s.addEvent(id, "chat", { seconds: 30, turns: 2 }, ago(sinceMorning - 15)));
  writes.push(s.addEvent(id, "opened", { what: "music", label: names.music }, ago(sinceMorning - 16)));
  // The story's first beat: a fake bank text, checked and turned away this morning.
  const trickAt = Math.max(40, Math.round(sinceMorning * 0.55));
  writes.push(s.addEvent(id, "chat", { seconds: 20, turns: 1 }, ago(trickAt + 1)));
  writes.push(s.addEvent(id, "trick", { verdict: "trick", kind: "bank_kyc", via: "paste", label: "Fake bank or KYC warning", source: "rules" }, ago(trickAt)));
  writes.push(s.addEvent(id, "opened", { what: "call", label: names.family }, ago(trickAt - 3)));
  writes.push(s.addEvent(id, "chat", { seconds: 25, turns: 2 }, ago(Math.max(20, Math.round(sinceMorning * 0.25)))));
  writes.push(s.addEvent(id, "heartbeat", {}, ago(2)));
  await Promise.all(writes);
  // The family saw the trick and called: it is dealt with, so the demo opens calm with one thing to check (the dose).
  const evs = await s.listEvents(id, ago(sinceMorning + 60));
  const tr = evs.find((e) => e.kind === "trick");
  if (tr) await s.addEvent(id, "ack", { key: `trick:${tr.id}`, by: names.family }, ago(trickAt - 4));

  await s.addMessage(id, {
    fromName: names.family,
    relation: "son",
    text: names.treat,
    audio: null,
    audioMime: null,
    durationSec: 0,
    createdAt: ago(25),
  });
  return { code: id, deviceCode };
}

const DEMO_NAMES: Record<Lang, {
  elder: string; family: string; daughter: string; doctor: string; temple: string; templeAddress: string;
  clinic: string; clinicAddress: string; notes: string[]; music: string; treat: string;
}> = {
  en: {
    elder: "Amma", family: "Ravi", daughter: "Meera", doctor: "Dr Sharma",
    temple: "the temple", templeAddress: "Sri Hanuman Temple, Jayanagar 4th Block, Bengaluru",
    clinic: "Dr Sharma's clinic", clinicAddress: "Sharma Clinic, 11th Main Road, Jayanagar, Bengaluru",
    notes: ["Likes Hanuman Chalisa in the morning", "Dr Sharma is her doctor", "Walks to the temple most evenings"],
    music: "Hanuman Chalisa",
    treat: "Amma, I will call you tonight after dinner. Meera says the photos of the temple came out lovely.",
  },
  hi: {
    elder: "अम्मा", family: "रवि", daughter: "मीरा", doctor: "डॉ. शर्मा",
    temple: "मंदिर", templeAddress: "Sri Hanuman Temple, Jayanagar 4th Block, Bengaluru",
    clinic: "डॉ. शर्मा का क्लिनिक", clinicAddress: "Sharma Clinic, 11th Main Road, Jayanagar, Bengaluru",
    notes: ["सुबह हनुमान चालीसा सुनना पसंद है", "डॉ. शर्मा उनके डॉक्टर हैं"],
    music: "हनुमान चालीसा",
    treat: "अम्मा, आज रात खाने के बाद फ़ोन करूँगा। मीरा कह रही थी मंदिर की फ़ोटो बहुत अच्छी आईं।",
  },
  kn: {
    elder: "ಅಮ್ಮ", family: "ರವಿ", daughter: "ಮೀರಾ", doctor: "ಡಾ. ಶರ್ಮಾ",
    temple: "ದೇವಾಲಯ", templeAddress: "Sri Hanuman Temple, Jayanagar 4th Block, Bengaluru",
    clinic: "ಡಾ. ಶರ್ಮಾ ಅವರ ಚಿಕಿತ್ಸಾಲಯ", clinicAddress: "Sharma Clinic, 11th Main Road, Jayanagar, Bengaluru",
    notes: ["ಬೆಳಿಗ್ಗೆ ಹನುಮಾನ್ ಚಾಲೀಸಾ ಇಷ್ಟ", "ಡಾ. ಶರ್ಮಾ ಅವರ ವೈದ್ಯರು"],
    music: "ಹನುಮಾನ್ ಚಾಲೀಸಾ",
    treat: "ಅಮ್ಮ, ಇಂದು ರಾತ್ರಿ ಊಟದ ನಂತರ ಕರೆ ಮಾಡುತ್ತೇನೆ. ಮೀರಾ ದೇವಾಲಯದ ಫೋಟೋ ಚೆನ್ನಾಗಿ ಬಂದವು ಎಂದಳು.",
  },
  es: {
    elder: "Abuela", family: "Carlos", daughter: "Lucía", doctor: "Dra. Ruiz",
    temple: "la iglesia", templeAddress: "Parroquia de San Juan Bautista, Coyoacán, Ciudad de México",
    clinic: "la clínica de la Dra. Ruiz", clinicAddress: "Clínica Ruiz, Av. Universidad 1200, Ciudad de México",
    notes: ["Le gustan los boleros por la tarde", "La Dra. Ruiz es su médica"],
    music: "boleros de Los Panchos",
    treat: "Abuela, paso el domingo con Lucía y le llevamos pan dulce. ¡Un beso grande!",
  },
};
