export type Lang = "en" | "hi" | "es" | "pl";
export const LANGS: Lang[] = ["en", "hi", "es", "pl"];

export interface Household {
  id: string;
  elderName: string;
  familyName: string;
  spiritName: string;
  lang: Lang;
  tz: string;
  /** Hours without voice (during waking hours) before the house counts as too quiet. */
  quietHours: number;
  wakeHour: number;
  sleepHour: number;
  /** Minutes after a dose time before it counts as missed. */
  graceMin: number;
  isDemo: boolean;
  /** Demo only: minutes the household clock runs ahead of real time ("skip ahead"). */
  clockOffsetMin: number;
  createdAt: string;
}

export interface Med {
  id: number;
  name: string;
  doseLabel: string;
  /** Local times "HH:MM" in the household timezone. */
  times: string[];
  active: boolean;
}

export type EventKind =
  | "dose_taken"
  | "voice"
  | "chat"
  | "heartbeat"
  | "alert"
  | "message_played"
  | "wake"
  | "help";

export interface HouseEvent {
  id: number;
  kind: EventKind;
  at: string;
  data: Record<string, unknown>;
}

export type Relation =
  | "daughter"
  | "son"
  | "granddaughter"
  | "grandson"
  | "niece"
  | "nephew"
  | "friend"
  | "family";
export const RELATIONS: Relation[] = [
  "daughter",
  "son",
  "granddaughter",
  "grandson",
  "niece",
  "nephew",
  "friend",
  "family",
];

export interface FamilyMessage {
  id: number;
  fromName: string;
  relation: Relation;
  text: string;
  hasAudio: boolean;
  audioMime: string | null;
  durationSec: number;
  createdAt: string;
  playedAt: string | null;
}

export type SlotState = "taken" | "upcoming" | "due" | "missed";

export interface DoseSlot {
  medId: number;
  medName: string;
  doseLabel: string;
  slot: string;
  date: string;
  dueAt: string;
  state: SlotState;
  takenAt: string | null;
}

export type AlertReason = "missed_dose" | "quiet" | "offline" | "dose_due" | "help";

export interface HouseAlert {
  key: string;
  level: "watch" | "alert";
  reason: AlertReason;
  title: string;
  detail: string;
  push: boolean;
}

export interface HouseStatus {
  now: string;
  today: string;
  mood: "calm" | "watch" | "alert";
  awake: boolean;
  slots: DoseSlot[];
  lastVoiceAt: string | null;
  lastSeenAt: string | null;
  deviceOnline: boolean;
  voiceByHour: number[];
  chatsToday: number;
  alerts: HouseAlert[];
}
