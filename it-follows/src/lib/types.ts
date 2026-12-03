/** [longitude, latitude, timestamp ms] */
export type Pt = [number, number, number];

export type StepSource = 'motion' | 'estimate' | 'manual';

export interface Walk {
  id: string;
  name?: string;
  start: number;
  end: number;
  /** Route points. Empty for steps logged without GPS. */
  points: Pt[];
  /** Metres. */
  distance: number;
  steps: number;
  stepSource: StepSource;
}

/** A period where It has lost your trail and stands still. */
export interface Stall {
  at: number;
  duration: number;
  reason: 'shook-off' | 'rest-day';
}

export interface Settings {
  goalSteps: number;
  strideM: number;
  /** How far It walks per day, in metres. */
  paceMPerDay: number;
  calm: boolean;
  sound: boolean;
  glimpses: boolean;
  /** System notification when the dusk alert fires while the app is in the background. */
  duskAlerts: boolean;
}

export type Mode = 'demo' | 'real';

/** At time `at`, It stood at trail distance `dist`. Set by importing history. */
export interface Origin {
  /** Shared-clock ms. */
  at: number;
  /** Metres along the sorted trail, imported walks included. */
  dist: number;
  /** Catches counted at `at`, before the import. Absent in older data: counts as 0. */
  catches?: number;
}

export interface AppData {
  version: 1;
  mode: Mode;
  walks: Walk[];
  stalls: Stall[];
  settings: Settings;
  /** Demo only: milliseconds added to the real clock. */
  clockOffset: number;
  lastGlimpseAt: number;
  /** Last time the weekly tape was watched. */
  lastTapeAt: number;
  /** Set once the first-run intro is done. */
  onboarded: boolean;
  createdAt: number;
  /** Optional. Absent in data saved before imports set it, and in demo data. */
  origin?: Origin;
  /** When the last dusk alert fired (shared clock). */
  lastDuskAt?: number;
}

export const DEFAULT_SETTINGS: Settings = {
  goalSteps: 6000,
  strideM: 0.74,
  paceMPerDay: 3500,
  calm: false,
  sound: false,
  glimpses: true,
  duskAlerts: false,
};
