export type Lang = "en" | "hi" | "kn" | "es";
export const LANGS: Lang[] = ["en", "hi", "kn", "es"];

/** Someone the spirit can call for her. The family adds them; the first one is the family member who set up. */
export interface Person {
  name: string;
  relation: string;
  phone: string;
}

/** A place she goes: the spirit can open directions to it, with her yes. */
export interface Place {
  name: string;
  address: string;
}

/** A habit the family wrote down: "Morning bhajan", "after tea". */
export interface Routine {
  name: string;
  when: string;
}

/** What the spirit knows about her, written by the family. Never learned from her conversations. */
export interface Memory {
  people: Person[];
  places: Place[];
  /** Short facts the spirit may use: "Likes Hanuman Chalisa in the morning", "Dr Sharma is her doctor". */
  notes: string[];
  /** Daily habits. Optional so older saved houses still load. */
  routines?: Routine[];
}

export const EMPTY_MEMORY: Memory = { people: [], places: [], notes: [], routines: [] };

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
  memory: Memory;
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
  | "ack"
  /** Her phone checked a message. data: { verdict, kind, via }. Never the message text. */
  | "trick"
  /** Her phone opened something for her, after her yes. data: { what: "call" | "music" | "directions", label } */
  | "opened"
  /** "Later" on a medicine card. data: { medId, slot, date } */
  | "snooze"
  /** Family to her phone. data: { type: "remind" | "call_me" | "ride", fromName, place? } */
  | "task"
  /** Her phone answered a task. data: { taskId, how } */
  | "task_done"
  /** Her phone's reminder setting. data: { state: "on" | "off" | "denied" | "unsupported" } */
  | "reminders";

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

export type AlertReason = "missed_dose" | "quiet" | "offline" | "dose_due" | "help" | "emergency" | "knock_unanswered" | "trick";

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
  /** Messages checked today and how many were tricks. */
  tricksToday: number;
  checksToday: number;
  /** Things opened for her today (calls, music, directions). */
  openedToday: number;
  /** Her phone's reminder setting, from the newest "reminders" event; null before she was asked. */
  reminders: "on" | "off" | "denied" | "unsupported" | null;
  /** The newest family task her phone has not answered yet, or null. */
  task: PendingTask | null;
}

export interface PendingTask {
  id: number;
  type: "remind" | "call_me" | "ride";
  fromName: string;
  /** Where a ride would go. She still has to say yes before a map opens. */
  place: string;
  at: string;
}
