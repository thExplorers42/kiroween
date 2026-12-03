/**
 * Pure house-status logic. No I/O: the server, the cron job and the tests all call computeStatus
 * with the same inputs and get the same answer.
 */
import type { DoseSlot, HouseAlert, HouseEvent, HouseStatus, Household, KnockStatus, Med, PendingTask, Relation } from "./types.ts";
import { localParts, zonedToUtc } from "./time.ts";

export const DEFAULT_GRACE_MIN = 60; // a dose counts as missed this long after its slot
export const EARLY_MIN = 90; // "I took it" this early still counts for the slot
export const ONLINE_MIN = 10; // heartbeat age that still counts as online
export const OFFLINE_ALERT_MIN = 45; // offline this long while awake raises a watch
export const HELP_WINDOW_MIN = 120; // a help request stays on the dashboard this long
export const TRICK_WINDOW_MIN = 12 * 60; // a turned-away trick stays on the dashboard this long
export const TASK_WINDOW_MIN = 6 * 60; // a family request her phone has not answered expires after this
export const SNOOZE_MIN = 15; // "Later" on a medicine card asks again after this

export const DEFAULT_KNOCK_TIMEOUT_MIN = 15; // minutes to wait for an answer before the family is told
export const MIN_KNOCK_TIMEOUT_MIN = 5;
export const MAX_KNOCK_TIMEOUT_MIN = 60;
export const KNOCK_COOLDOWN_MIN = 5; // one knock per household every 5 minutes
export const KNOCK_WINDOW_MIN = 120; // after this an unanswered knock expires

const MIN = 60_000;

function num(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) ? v : 0;
}

export function doseSlots(
  meds: Med[],
  events: HouseEvent[],
  now: Date,
  tz: string,
  graceMin: number = DEFAULT_GRACE_MIN,
): DoseSlot[] {
  const today = localParts(now, tz).dateKey;
  const taken = events.filter((e) => e.kind === "dose_taken" && e.data.date === today);
  const slots: DoseSlot[] = [];
  for (const med of meds) {
    if (!med.active) continue;
    for (const slot of [...med.times].sort()) {
      const due = zonedToUtc(today, slot, tz);
      const hit = taken.find((e) => e.data.medId === med.id && e.data.slot === slot);
      let state: DoseSlot["state"];
      if (hit) state = "taken";
      else if (now.getTime() < due.getTime()) state = "upcoming";
      else if (now.getTime() < due.getTime() + graceMin * MIN) state = "due";
      else state = "missed";
      slots.push({
        medId: med.id,
        medName: med.name,
        doseLabel: med.doseLabel,
        slot,
        date: today,
        dueAt: due.toISOString(),
        state,
        takenAt: hit ? hit.at : null,
      });
    }
  }
  return slots.sort((a, b) => a.dueAt.localeCompare(b.dueAt) || a.medName.localeCompare(b.medName));
}

/**
 * Which slots a plain "I took it" should mark: every slot that is due or missed now, or that
 * starts within EARLY_MIN minutes. Missed doses stay markable so a late dose is still recorded.
 */
export function slotsToConfirm(slots: DoseSlot[], now: Date): DoseSlot[] {
  return slots.filter((s) => {
    if (s.state === "due" || s.state === "missed") return true;
    if (s.state === "upcoming") return new Date(s.dueAt).getTime() - now.getTime() <= EARLY_MIN * MIN;
    return false;
  });
}

/** Newest `knock` event by time, ties broken by id. Events with an unparsable time are ignored. */
export function latestKnock(events: HouseEvent[]): HouseEvent | null {
  let best: HouseEvent | null = null;
  let bestT = 0;
  for (const e of events) {
    if (e.kind !== "knock") continue;
    const t = Date.parse(e.at);
    if (!Number.isFinite(t)) continue;
    if (!best || t > bestT || (t === bestT && e.id > best.id)) {
      best = e;
      bestT = t;
    }
  }
  return best;
}

/** Cooldown comes from stored events so it holds across serverless instances. */
export function knockCooldown(
  events: HouseEvent[],
  now: Date,
): { allowed: boolean; retryAfterSec: number; nextAllowedAt: string | null } {
  const k = latestKnock(events);
  if (!k) return { allowed: true, retryAfterSec: 0, nextAllowedAt: null };
  const span = KNOCK_COOLDOWN_MIN * MIN;
  const elapsed = Math.max(0, now.getTime() - Date.parse(k.at)); // a future stamp counts as just now
  if (elapsed >= span) return { allowed: true, retryAfterSec: 0, nextAllowedAt: null };
  return {
    allowed: false,
    retryAfterSec: Math.ceil((span - elapsed) / 1000),
    nextAllowedAt: new Date(now.getTime() + (span - elapsed)).toISOString(),
  };
}

/** State of the newest knock. Order: answered, expired, unanswered (needs an online device), waiting. */
export function knockStatus(
  events: HouseEvent[],
  now: Date,
  timeoutMin: number,
  deviceOnline: boolean,
): KnockStatus | null {
  const k = latestKnock(events);
  if (!k) return null;
  const ageMs = Math.max(0, now.getTime() - Date.parse(k.at));
  let answer: HouseEvent | null = null;
  for (const e of events) {
    if (e.kind !== "knock_answered" || e.data.knockId !== k.id) continue;
    if (!answer || Date.parse(e.at) < Date.parse(answer.at)) answer = e;
  }
  let state: KnockStatus["state"];
  if (answer) state = "answered";
  else if (ageMs >= KNOCK_WINDOW_MIN * MIN) state = "expired";
  else if (ageMs >= timeoutMin * MIN && deviceOnline) state = "unanswered";
  else state = "waiting";
  return {
    id: k.id,
    fromName: typeof k.data.fromName === "string" ? k.data.fromName : "",
    relation: (typeof k.data.relation === "string" ? k.data.relation : "family") as Relation,
    at: k.at,
    state,
    ageMin: Math.floor(ageMs / MIN),
    answeredAt: answer ? answer.at : null,
    via: answer ? (answer.data.via === "voice" ? "voice" : "button") : null,
  };
}

/** The knock the elder can still answer, or null. Timeout and presence do not change this. */
export function pendingKnock(events: HouseEvent[], now: Date): KnockStatus | null {
  const k = knockStatus(events, now, DEFAULT_KNOCK_TIMEOUT_MIN, false);
  return k && (k.state === "waiting" || k.state === "unanswered") ? k : null;
}

/** The newest family request (remind / call me) her phone has not answered, within TASK_WINDOW_MIN. */
export function pendingTask(events: HouseEvent[], now: Date): PendingTask | null {
  const done = new Set<number>();
  for (const e of events) if (e.kind === "task_done" && typeof e.data.taskId === "number") done.add(e.data.taskId);
  let best: HouseEvent | null = null;
  for (const e of events) {
    if (e.kind !== "task" || done.has(e.id)) continue;
    const t = Date.parse(e.at);
    if (!Number.isFinite(t) || now.getTime() - t > TASK_WINDOW_MIN * MIN || t > now.getTime() + 5 * MIN) continue;
    if (!best || t >= Date.parse(best.at)) best = e;
  }
  if (!best) return null;
  const type = best.data.type === "call_me" ? "call_me" : best.data.type === "ride" ? "ride" : "remind";
  return {
    id: best.id,
    type,
    fromName: typeof best.data.fromName === "string" ? best.data.fromName : "",
    place: typeof best.data.place === "string" ? best.data.place : "",
    at: best.at,
  };
}

/** True while a "Later" on this dose slot is still holding the card back. */
export function snoozed(events: HouseEvent[], slot: Pick<DoseSlot, "medId" | "slot" | "date">, now: Date): boolean {
  return events.some(
    (e) =>
      e.kind === "snooze" &&
      e.data.medId === slot.medId &&
      e.data.slot === slot.slot &&
      e.data.date === slot.date &&
      now.getTime() - Date.parse(e.at) < SNOOZE_MIN * MIN &&
      now.getTime() >= Date.parse(e.at),
  );
}

function hhmmIn(t: number, tz: string): string {
  const p = localParts(new Date(t), tz);
  return `${String(p.hh).padStart(2, "0")}:${String(p.mm).padStart(2, "0")}`;
}

export function computeStatus(
  house: Household,
  meds: Med[],
  events: HouseEvent[],
  now: Date = new Date(),
): HouseStatus {
  const tz = house.tz;
  const lp = localParts(now, tz);
  const today = lp.dateKey;
  const awake = lp.hh >= house.wakeHour && lp.hh < house.sleepHour;
  const slots = doseSlots(meds, events, now, tz, house.graceMin);

  let lastVoice = 0;
  let lastTouch = 0; // a tap on her phone (wake, "I took it", "I am fine", a message played) is a sign of life too
  let lastSeen = 0;
  let chatsToday = 0;
  let tricksToday = 0;
  let checksToday = 0;
  let openedToday = 0;
  let reminders: HouseStatus["reminders"] = null;
  const voiceByHour = new Array(24).fill(0) as number[];
  for (const e of events) {
    const t = Date.parse(e.at);
    if (!Number.isFinite(t) || t > now.getTime() + 5 * MIN) continue;
    const isVoice = (e.kind === "voice" && num(e.data.seconds) > 0) || e.kind === "chat";
    if (isVoice) lastVoice = Math.max(lastVoice, t);
    if (e.kind === "reminders" && typeof e.data.state === "string") reminders = e.data.state as HouseStatus["reminders"];
    if (
      e.kind === "wake" ||
      e.kind === "dose_taken" ||
      e.kind === "knock_answered" ||
      e.kind === "message_played" ||
      e.kind === "trick" ||
      e.kind === "opened" ||
      e.kind === "snooze" ||
      e.kind === "task_done"
    ) {
      lastTouch = Math.max(lastTouch, t);
    }
    // Alerts, knocks and acks are written by the server and the family, so they are not signs of the device.
    if (e.kind !== "alert" && e.kind !== "knock" && e.kind !== "ack" && e.kind !== "task") lastSeen = Math.max(lastSeen, t);
    const elp = localParts(new Date(t), tz);
    if (elp.dateKey === today) {
      if (e.kind === "voice") voiceByHour[elp.hh] += num(e.data.seconds);
      if (e.kind === "trick") {
        checksToday += 1;
        if (e.data.verdict === "trick") tricksToday += 1;
      }
      if (e.kind === "opened") openedToday += 1;
      if (e.kind === "chat") {
        chatsToday += 1;
        voiceByHour[elp.hh] += Math.max(10, num(e.data.seconds));
      }
    }
  }

  const deviceOnline = lastSeen > 0 && now.getTime() - lastSeen <= ONLINE_MIN * MIN;
  const alerts: HouseAlert[] = [];
  const knock = knockStatus(events, now, house.knockTimeoutMin ?? DEFAULT_KNOCK_TIMEOUT_MIN, deviceOnline);
  const cooldown = knockCooldown(events, now);

  if (knock && knock.state === "unanswered") {
    alerts.push({
      key: `knock_unanswered:${knock.id}`,
      level: "watch",
      reason: "knock_unanswered",
      title: "No answer to your knock",
      detail: `${house.elderName} has not answered the knock from ${knock.fromName} sent ${knock.ageMin} minutes ago. A phone call may help.`,
      push: true,
    });
  }

  // A knock answered "I am fine" at or after a help request settles that request.
  const answerTimes = events
    .filter((e) => e.kind === "knock_answered")
    .map((e) => Date.parse(e.at))
    .filter(Number.isFinite);

  for (const e of events) {
    const t = Date.parse(e.at);
    if (e.kind === "help" && answerTimes.some((a) => a >= t)) continue;
    if (e.kind === "help" && now.getTime() - t <= HELP_WINDOW_MIN * MIN && t <= now.getTime() + 5 * MIN) {
      const emergency = e.data.via === "health";
      const flag = typeof e.data.flag === "string" && e.data.flag ? e.data.flag : "urgent words";
      alerts.push({
        key: emergency ? `emergency:${e.id}` : `help:${e.id}`,
        level: "alert",
        reason: emergency ? "emergency" : "help",
        title: emergency ? `Emergency: call ${house.elderName}` : `${house.elderName} asked for help`,
        detail: emergency
          ? `The spirit heard a red flag (${flag}) and is staying with her. Please call. This is not a medical device.`
          : `The spirit heard words like "help", "I fell" or "chest pain". Please call now.`,
        push: true,
      });
    }
  }

  for (const e of events) {
    if (e.kind !== "trick" || e.data.verdict !== "trick") continue;
    const t = Date.parse(e.at);
    if (!Number.isFinite(t) || now.getTime() - t > TRICK_WINDOW_MIN * MIN || t > now.getTime() + 5 * MIN) continue;
    const label = typeof e.data.label === "string" && e.data.label ? e.data.label : "A scam message";
    alerts.push({
      key: `trick:${e.id}`,
      level: "watch",
      reason: "trick",
      title: `A trick was turned away at ${hhmmIn(t, tz)}`,
      detail: `${label}. The spirit told ${house.elderName} not to reply or share any code. A call to talk it over may help.`,
      push: true,
    });
  }

  for (const s of slots) {
    if (s.state === "missed") {
      alerts.push({
        key: `missed:${s.medId}:${s.slot}:${s.date}`,
        level: "alert",
        reason: "missed_dose",
        title: `${house.elderName} has not confirmed ${s.medName}`,
        detail: `The ${s.slot} dose (${s.doseLabel}) is over ${house.graceMin} minutes late. A call may help.`,
        push: true,
      });
    } else if (s.state === "due") {
      alerts.push({
        key: `due:${s.medId}:${s.slot}:${s.date}`,
        level: "watch",
        reason: "dose_due",
        title: `${s.medName} is due`,
        detail: `The spirit reminded ${house.elderName} at ${s.slot}. Waiting for "Yes, I took it".`,
        push: false,
      });
    }
  }

  if (awake) {
    // Quiet is measured from the later of the last voice and this morning's wake time,
    // so nobody gets an alert at 8:05 because the house was silent overnight.
    const wakeAt = zonedToUtc(today, `${String(house.wakeHour).padStart(2, "0")}:00`, tz).getTime();
    const ref = Math.max(lastVoice, lastTouch, wakeAt);
    const quietFor = now.getTime() - ref;
    if (quietFor >= house.quietHours * 60 * MIN) {
      const refIso = new Date(ref).toISOString();
      const hours = Math.floor(quietFor / (60 * MIN));
      const missed = slots.some((s) => s.state === "missed");
      alerts.push({
        key: `quiet:${refIso}`,
        level: "watch",
        reason: "quiet",
        title: "The house has gone too quiet",
        detail: missed
          ? `No voice for ${hours} hours, and a dose is not marked. A gentle note, not a medical alarm. A call may help.`
          : lastVoice || lastTouch
            ? `No voice for ${hours} hours, since ${hhmmIn(ref, tz)}. The spirit is saying the house has gone too quiet.`
            : `The house spirit has not been opened since ${house.wakeHour}:00. The house has gone too quiet.`,
        push: true,
      });
    }
  }

  // The family can mark any alert as dealt with. The key decides how long that lasts: a quiet key changes when
  // new voice moves the reference time, a missed-dose key is per medicine, slot and day.
  const acked = new Set<string>();
  for (const e of events) if (e.kind === "ack" && typeof e.data.key === "string") acked.add(e.data.key);
  if (acked.size > 0) {
    for (let i = alerts.length - 1; i >= 0; i--) if (acked.has(alerts[i].key)) alerts.splice(i, 1);
  }

  const mood = alerts.some((a) => a.level === "alert")
    ? "alert"
    : alerts.length > 0
      ? "watch"
      : "calm";

  return {
    now: now.toISOString(),
    today,
    mood,
    awake,
    slots,
    lastVoiceAt: lastVoice ? new Date(lastVoice).toISOString() : null,
    lastSeenAt: lastSeen ? new Date(lastSeen).toISOString() : null,
    deviceOnline,
    voiceByHour,
    chatsToday,
    alerts,
    knock,
    knockNextAllowedAt: cooldown.nextAllowedAt,
    tricksToday,
    checksToday,
    openedToday,
    reminders,
    task: pendingTask(events, now),
  };
}
