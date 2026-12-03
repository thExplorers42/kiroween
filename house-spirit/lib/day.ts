/**
 * Today's timeline for the family view: one entry per moment worth a ticket on the paper strip.
 * Pure: the server builds it from the same events computeStatus reads, so the strip and the status always agree.
 */
import type { DoseSlot, HouseEvent, HouseStatus } from "./types.ts";
import { localParts } from "./time.ts";

export type DayKind = "wake" | "dose" | "chat" | "message" | "knock" | "knock_answered" | "help" | "voice" | "trick" | "opened";

export interface DayItem {
  /** Stable key for React. */
  key: string;
  kind: DayKind;
  /** ISO instant the ticket is pinned at. A dose is pinned at its slot time until it is taken. */
  at: string;
  /** "HH:MM" in the house timezone. */
  time: string;
  /** Doses only. */
  dose?: { medName: string; doseLabel: string; slot: string; state: DoseSlot["state"]; takenAt: string | null };
  /** Chat: seconds talked (the UI rounds to minutes). Knock: who knocked. Answer: how. */
  detail?: string;
  future: boolean;
}

const MIN = 60_000;

function hhmm(iso: string, tz: string): string {
  const p = localParts(new Date(iso), tz);
  return `${String(p.hh).padStart(2, "0")}:${String(p.mm).padStart(2, "0")}`;
}

/**
 * Builds the strip. Voice is folded into "first heard" (only when no wake tap came first) so the strip stays a
 * short list of moments, not a log. Chats closer than 20 minutes merge into one ticket.
 */
export function dayItems(status: HouseStatus, events: HouseEvent[], tz: string): DayItem[] {
  const today = status.today;
  const now = Date.parse(status.now);
  const items: DayItem[] = [];
  const todays = events
    .filter((e) => {
      const t = Date.parse(e.at);
      return Number.isFinite(t) && t <= now + 5 * MIN && localParts(new Date(t), tz).dateKey === today;
    })
    .sort((a, b) => a.at.localeCompare(b.at) || a.id - b.id);

  const wake = todays.find((e) => e.kind === "wake");
  const firstVoice = todays.find((e) => (e.kind === "voice" && Number(e.data.seconds) > 0) || e.kind === "chat");
  const up = [wake, firstVoice].filter(Boolean).sort((a, b) => a!.at.localeCompare(b!.at))[0];
  if (up) items.push({ key: `up:${up.id}`, kind: up.kind === "wake" ? "wake" : "voice", at: up.at, time: hhmm(up.at, tz), future: false });

  let lastChat: DayItem | null = null;
  let lastChatAt = 0;
  for (const e of todays) {
    const t = Date.parse(e.at);
    if (e.kind === "chat") {
      const secs = Math.max(10, Number(e.data.seconds) || 0);
      if (lastChat && t - lastChatAt < 20 * MIN) {
        const total = Number(lastChat.detail ?? 0) + secs;
        lastChat.detail = String(total);
      } else {
        lastChat = { key: `chat:${e.id}`, kind: "chat", at: e.at, time: hhmm(e.at, tz), detail: String(secs), future: false };
        items.push(lastChat);
      }
      lastChatAt = t;
    } else if (e.kind === "message_played") {
      items.push({ key: `msg:${e.id}`, kind: "message", at: e.at, time: hhmm(e.at, tz), future: false });
    } else if (e.kind === "knock") {
      items.push({ key: `knock:${e.id}`, kind: "knock", at: e.at, time: hhmm(e.at, tz), detail: String(e.data.fromName ?? ""), future: false });
    } else if (e.kind === "knock_answered") {
      items.push({ key: `ans:${e.id}`, kind: "knock_answered", at: e.at, time: hhmm(e.at, tz), detail: e.data.via === "voice" ? "voice" : "button", future: false });
    } else if (e.kind === "trick") {
      // Detail: "trick|Fake bank or KYC warning", "careful|", "safe|". Never the message itself.
      items.push({ key: `trick:${e.id}`, kind: "trick", at: e.at, time: hhmm(e.at, tz), detail: `${String(e.data.verdict ?? "")}|${String(e.data.label ?? "")}`, future: false });
    } else if (e.kind === "opened") {
      items.push({ key: `open:${e.id}`, kind: "opened", at: e.at, time: hhmm(e.at, tz), detail: `${String(e.data.what ?? "")}|${String(e.data.label ?? "")}`, future: false });
    } else if (e.kind === "help") {
      items.push({ key: `help:${e.id}`, kind: "help", at: e.at, time: hhmm(e.at, tz), future: false });
    }
  }

  for (const s of status.slots) {
    const at = s.takenAt ?? s.dueAt;
    items.push({
      key: `dose:${s.medId}:${s.slot}`,
      kind: "dose",
      at,
      time: s.takenAt ? hhmm(s.takenAt, tz) : s.slot,
      dose: { medName: s.medName, doseLabel: s.doseLabel, slot: s.slot, state: s.state, takenAt: s.takenAt },
      future: s.state === "upcoming",
    });
  }

  return items.sort((a, b) => a.at.localeCompare(b.at) || a.key.localeCompare(b.key));
}
