/**
 * The family's one-line brief and the answers to "Ask the spirit". Pure: built from the same status the dashboard
 * shows, so an answer can never say something the day view does not. Each answer lists what it looked at.
 */
import type { HouseStatus, Household } from "./types.ts";
import { localParts } from "./time.ts";

export interface Brief {
  tone: "calm" | "watch" | "alert";
  line: string;
  detail: string;
}

export interface Answer {
  answer: string;
  looked: string[];
}

function hhmm(iso: string, tz: string): string {
  const p = localParts(new Date(iso), tz);
  return `${String(p.hh).padStart(2, "0")}:${String(p.mm).padStart(2, "0")}`;
}

function medsLine(house: Household, s: HouseStatus): string {
  const total = s.slots.length;
  if (total === 0) return "No medicines are set up yet.";
  const taken = s.slots.filter((x) => x.state === "taken").length;
  const next = s.slots.find((x) => x.state === "upcoming");
  const open = s.slots.filter((x) => x.state === "due" || x.state === "missed");
  const parts = [`${taken} of ${total} doses taken today.`];
  if (open.length) parts.push(`Waiting on ${open.map((x) => `${x.medName} (${x.slot})`).join(", ")}.`);
  else if (next) parts.push(`Next: ${next.medName} at ${next.slot}.`);
  else if (taken === total) parts.push(`${house.elderName} has taken everything for today.`);
  return parts.join(" ");
}

/** The daily summary: at bedtime the spirit shuts the house and leaves one line. During the day the same line is a preview. */
export function nightClose(house: Household, s: HouseStatus): { shut: boolean; line: string; detail: string } {
  const taken = s.slots.filter((x) => x.state === "taken").length;
  const detail = `${taken} of ${s.slots.length} doses marked. ${s.chatsToday} ${s.chatsToday === 1 ? "talk" : "talks"}. ${s.tricksToday} ${s.tricksToday === 1 ? "trick" : "tricks"} turned away.`;
  if (!s.awake) return { shut: true, line: "The spirit is shutting the house for the night.", detail };
  return { shut: false, line: "At bedtime the spirit shuts the house and leaves this line.", detail };
}

export function familyBrief(house: Household, s: HouseStatus): Brief {
  const n = house.elderName;
  const emergency = s.alerts.find((a) => a.reason === "emergency");
  if (emergency) return { tone: "alert", line: `Emergency. Call ${n}.`, detail: emergency.detail };
  const help = s.alerts.find((a) => a.reason === "help");
  if (help) return { tone: "alert", line: `${n} asked for help.`, detail: help.detail };
  const open = s.alerts.filter((a) => a.reason !== "dose_due");
  const count = open.length;
  if (count > 0) {
    const quiet = open.find((a) => a.reason === "quiet");
    const missed = open.find((a) => a.reason === "missed_dose");
    if (quiet && missed) {
      return {
        tone: s.mood === "alert" ? "alert" : "watch",
        line: "The house has gone too quiet.",
        detail: `No voice, and ${missed.title.replace(`${n} has not confirmed `, "")} is not marked. ${medsLine(house, s)}`,
      };
    }
    // The most serious first: a missed dose, then a quiet house, then a knock nobody answered, then a trick.
    const rank = ["missed_dose", "quiet", "knock_unanswered", "trick", "emergency", "help"];
    const order = (r: string) => (rank.includes(r) ? rank.indexOf(r) : rank.length);
    const first = [...open].sort((a, b) => order(a.reason) - order(b.reason))[0];
    const more = count > 1 ? ` And ${count - 1} more ${count - 1 === 1 ? "thing" : "things"} below.` : "";
    const line =
      first.reason === "missed_dose"
        ? `${n} has not confirmed a dose.`
        : first.reason === "quiet"
          ? "The house has gone too quiet."
          : first.reason === "knock_unanswered"
            ? `${n} has not answered your check-in.`
            : count === 1
              ? `${n} is doing fine, with one thing to check.`
              : `${n} is doing fine, with ${count} things to check.`;
    return {
      tone: s.mood === "alert" ? "alert" : "watch",
      line,
      detail: `${first.title}. ${medsLine(house, s)}${first.reason === "trick" ? "" : more}`,
    };
  }
  if (!s.awake && s.slots.every((x) => x.state === "taken")) {
    return { tone: "calm", line: `${n} had a good day.`, detail: medsLine(house, s) };
  }
  const due = s.alerts.find((a) => a.reason === "dose_due");
  return {
    tone: "calm",
    line: `${n} is doing well today.`,
    detail: due ? `${due.title}; the spirit has reminded ${n}. ${medsLine(house, s)}` : medsLine(house, s),
  };
}

const TOPICS: { topic: "meds" | "tricks" | "talk" | "opened" | "reminders" | "help"; re: RegExp }[] = [
  { topic: "help", re: /\b(help|fall|fell|hurt|emergency|pain)\b/i },
  { topic: "tricks", re: /\b(trick|scam|fraud|otp|message|text|sms|cheat|kyc|safe)\w*/i },
  { topic: "meds", re: /\b(tablet|pill|medicine|medication|dose|meds|took|take|taken|metformin|insulin)\w*/i },
  { topic: "reminders", re: /\b(remind|notification|alarm)\w*/i },
  { topic: "opened", re: /\b(call(ed)?|ring|phone(d)?|music|bhajan|song|youtube|directions|temple|went|go)\b/i },
  { topic: "talk", re: /\b(talk|spoke|speak|heard|hear|last|seen|awake|up|today|ok|okay|fine|alright|how)\b/i },
];

/**
 * Answers a family question from the day's log. Deterministic, so it is never wrong about a dose: when the question
 * is about something the spirit does not record, it says so.
 */
export function answerQuestion(q: string, house: Household, s: HouseStatus, medNames: string[] = []): Answer {
  const n = house.elderName;
  const tz = house.tz;
  const named = medNames.find((m) => m && q.toLowerCase().includes(m.toLowerCase()));
  const hit = named ? "meds" : TOPICS.find((x) => x.re.test(q))?.topic;
  switch (hit) {
    case "meds": {
      const slots = named ? s.slots.filter((x) => x.medName === named) : s.slots;
      if (!slots.length) return { answer: "No medicines are set up yet. Add them under Medicines.", looked: ["Medicine list"] };
      const lines = slots.map((x) =>
        x.state === "taken"
          ? `${x.medName} (${x.slot}): taken at ${hhmm(x.takenAt!, tz)}.`
          : x.state === "upcoming"
            ? `${x.medName} (${x.slot}): not due yet.`
            : x.state === "due"
              ? `${x.medName} (${x.slot}): due now, not marked yet.`
              : `${x.medName} (${x.slot}): not marked as taken.`,
      );
      const all = slots.every((x) => x.state === "taken");
      const none = slots.every((x) => x.state !== "taken");
      const head = all ? `Yes. ${n} has taken ${named ? named : "every dose so far"} today.` : none && slots.some((x) => x.state === "missed") ? `Not yet.` : `Partly.`;
      return { answer: `${head} ${lines.join(" ")}`, looked: [`Today's doses (${slots.length})`, `"Yes, I took it" taps and spoken confirmations`] };
    }
    case "tricks": {
      if (s.checksToday === 0) return { answer: `${n} has not checked any messages with the spirit today, and none were reported.`, looked: ["Messages checked today (0)"] };
      return {
        answer: `${n} checked ${s.checksToday} ${s.checksToday === 1 ? "message" : "messages"} today; ${s.tricksToday === 0 ? "none was a trick" : `${s.tricksToday} ${s.tricksToday === 1 ? "was a trick" : "were tricks"} and the spirit told ${n} not to reply`}.`,
        looked: [`Messages checked today (${s.checksToday})`, "The spirit never keeps the message text"],
      };
    }
    case "reminders": {
      const st = s.reminders;
      const map = {
        on: `Reminders are on, on ${n}'s phone.`,
        off: `Reminders are off on ${n}'s phone.`,
        denied: `Reminders were blocked on ${n}'s phone, so the spirit reminds only while it is open. A call at dose time may help.`,
        unsupported: `${n}'s phone cannot show reminders from a web page; the medicine card shows whenever the spirit is opened.`,
      } as const;
      return { answer: st ? map[st] : `${n}'s phone has not been asked about reminders yet.`, looked: ["The phone's reminder setting"] };
    }
    case "opened":
      return {
        answer: s.openedToday ? `The spirit opened ${s.openedToday} ${s.openedToday === 1 ? "thing" : "things"} for ${n} today (calls, music or directions), each after a yes.` : `The spirit has not opened any calls, music or directions for ${n} today.`,
        looked: [`Calls, music and directions today (${s.openedToday})`],
      };
    case "help": {
      const help = s.alerts.find((a) => a.reason === "help");
      return { answer: help ? `${help.title}. ${help.detail}` : `No call for help today.`, looked: ["Help requests in the last 2 hours"] };
    }
    case "talk":
    default: {
      const b = familyBrief(house, s);
      const last = s.lastSeenAt ? `Last heard from at ${hhmm(s.lastSeenAt, tz)}.` : "Not heard from yet today.";
      const talks = `${s.chatsToday} ${s.chatsToday === 1 ? "talk" : "talks"} with the spirit today.`;
      return { answer: `${b.line} ${last} ${talks}`, looked: ["Today's doses", "Talks and taps today", "Open alerts"] };
    }
  }
}
