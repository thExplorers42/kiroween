/**
 * Pure house-status logic. No I/O: the server, the cron job and the tests all call computeStatus
 * with the same inputs and get the same answer.
 */
import type { DoseSlot, HouseAlert, HouseEvent, HouseStatus, Household, Med } from "./types.ts";
import { localParts, zonedToUtc } from "./time.ts";

export const DEFAULT_GRACE_MIN = 60; // a dose counts as missed this long after its slot
export const EARLY_MIN = 90; // "I took it" this early still counts for the slot
export const ONLINE_MIN = 10; // heartbeat age that still counts as online
export const OFFLINE_ALERT_MIN = 45; // offline this long while awake raises a watch
export const HELP_WINDOW_MIN = 120; // a help request stays on the dashboard this long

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
  let lastSeen = 0;
  let chatsToday = 0;
  const voiceByHour = new Array(24).fill(0) as number[];
  for (const e of events) {
    const t = Date.parse(e.at);
    if (!Number.isFinite(t) || t > now.getTime() + 5 * MIN) continue;
    const isVoice = (e.kind === "voice" && num(e.data.seconds) > 0) || e.kind === "chat";
    if (isVoice) lastVoice = Math.max(lastVoice, t);
    if (e.kind !== "alert") lastSeen = Math.max(lastSeen, t);
    const elp = localParts(new Date(t), tz);
    if (elp.dateKey === today) {
      if (e.kind === "voice") voiceByHour[elp.hh] += num(e.data.seconds);
      if (e.kind === "chat") {
        chatsToday += 1;
        voiceByHour[elp.hh] += Math.max(10, num(e.data.seconds));
      }
    }
  }

  const deviceOnline = lastSeen > 0 && now.getTime() - lastSeen <= ONLINE_MIN * MIN;
  const alerts: HouseAlert[] = [];

  for (const e of events) {
    const t = Date.parse(e.at);
    if (e.kind === "help" && now.getTime() - t <= HELP_WINDOW_MIN * MIN && t <= now.getTime() + 5 * MIN) {
      alerts.push({
        key: `help:${e.id}`,
        level: "alert",
        reason: "help",
        title: `${house.elderName} asked for help`,
        detail: "The spirit heard words like \"help\" or \"I fell\". Please call now.",
        push: true,
      });
    }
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
        detail: `The spirit reminded ${house.elderName} at ${s.slot}. Waiting for "I took it".`,
        push: false,
      });
    }
  }

  if (awake) {
    // Quiet is measured from the later of the last voice and this morning's wake time,
    // so nobody gets an alert at 8:05 because the house was silent overnight.
    const wakeAt = zonedToUtc(today, `${String(house.wakeHour).padStart(2, "0")}:00`, tz).getTime();
    const ref = Math.max(lastVoice, wakeAt);
    const quietFor = now.getTime() - ref;
    if (quietFor >= house.quietHours * 60 * MIN) {
      const refIso = new Date(ref).toISOString();
      const hours = Math.floor(quietFor / (60 * MIN));
      alerts.push({
        key: `quiet:${refIso}`,
        level: "alert",
        reason: "quiet",
        title: "The house has gone quiet",
        detail: lastVoice
          ? `No voice heard near the machine for ${hours} hours.`
          : `No voice heard near the machine since ${house.wakeHour}:00 this morning.`,
        push: true,
      });
    }
    if (lastSeen > 0 && now.getTime() - lastSeen >= OFFLINE_ALERT_MIN * MIN) {
      alerts.push({
        key: `offline:${new Date(lastSeen).toISOString()}`,
        level: "watch",
        reason: "offline",
        title: "The machine is not answering",
        detail: "The device on the counter has not checked in. It may be unplugged or the page closed.",
        push: true,
      });
    }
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
  };
}
