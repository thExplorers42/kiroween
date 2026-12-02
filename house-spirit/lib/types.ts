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
  /** Minutes to wait for an answer to a knock before the family is alerted (5 to 60). */
  knockTimeoutMin: number;
  /** The elder's phone number, shown to the family as a "Call" button on alerts. Optional. */
  phone: string;
  /** How the family member who set this up is related to the elder (used to default the knock and message forms). */
  familyRelation: Relation;
  /**
   * The code typed or linked on the kitchen device. Separate from `id`, which opens the family dashboard:
   * someone who sees the machine's code can use the machine, but cannot read or change the family's settings.
   */
  deviceCode: string;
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
  | "help"
  /** Family to device. data: { fromName, relation } */
  | "knock"
  /** Device to family. data: { knockId, via } */
  | "knock_answered"
  /** Family to dashboard. data: { key, by }. The family marks the alert with this key as dealt with. */
  | "ack";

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

export type AlertReason = "missed_dose" | "quiet" | "offline" | "dose_due" | "help" | "knock_unanswered";

export interface HouseAlert {
  key: string;
  level: "watch" | "alert";
  reason: AlertReason;
  title: string;
  detail: string;
  push: boolean;
}

export type KnockState = "waiting" | "unanswered" | "answered" | "expired";

export interface KnockStatus {
  id: number;
  fromName: string;
  relation: Relation;
  at: string;
  state: KnockState;
  /** Whole minutes since the knock. */
  ageMin: number;
  answeredAt: string | null;
  via: "button" | "voice" | null;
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
  /** Newest knock in the loaded events, or null. */
  knock: KnockStatus | null;
  /** ISO instant when the knock cooldown ends, or null when a knock is allowed. */
  knockNextAllowedAt: string | null;
}
