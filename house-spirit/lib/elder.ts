/**
 * The elder screen: one pure function decides what the kitchen tablet shows. Carried over from the painted-kitchen
 * state machine (lib/stage.ts, now removed): the wake moment, the greeting wave, the "taken" beat and the missed-dose
 * state stay; the plates, spotlights and LCD are gone. No React, no clock: time is passed in.
 */

export type ElderScene = "asleep" | "waking" | "greeting" | "knock" | "messages" | "taken" | "missed" | "due" | "quiet" | "idle";
/** Which single big button the screen shows. */
export type BigAction = "wake" | "fine" | "took" | "talk";

export interface ElderInput {
  awake: boolean;
  waking: boolean;
  greeting: boolean;
  due: boolean;
  missed: boolean;
  quiet: boolean;
  knocking: boolean;
  playingMessages: boolean;
  /** ms time of the last confirmed "I took it". */
  takenAt: number | null;
  now: number;
}

export interface ElderView {
  scene: ElderScene;
  pose: "idle" | "wave";
  mood: "happy" | "worried" | "asleep";
  /** The house picture: dusk before waking and while a dose is missed, day otherwise. */
  plate: "day" | "dusk";
  big: BigAction;
  /** Tone of the big button: sage for a yes, ink for talk. */
  tone: "sage" | "ink";
}

export const TAKEN_HOLD_MS = 6000;

export function elderView(i: ElderInput): ElderView {
  if (!i.awake && !i.waking) {
    return { scene: "asleep", pose: "idle", mood: "asleep", plate: "dusk", big: "wake", tone: "ink" };
  }
  if (i.waking) return { scene: "waking", pose: "wave", mood: "happy", plate: "day", big: "wake", tone: "ink" };

  // What the big button does never depends on the animation: a knock first, then a dose, then talk.
  const big: BigAction = i.knocking ? "fine" : i.due || i.missed ? "took" : "talk";
  const tone = big === "talk" ? "ink" : "sage";
  const base = { big, tone } as const;

  if (i.greeting) return { ...base, scene: "greeting", pose: "wave", mood: "happy", plate: "day" };
  if (i.knocking) return { ...base, scene: "knock", pose: "wave", mood: "happy", plate: "day" };
  if (i.playingMessages) return { ...base, scene: "messages", pose: "idle", mood: "happy", plate: "day" };
  if (i.takenAt !== null && i.now - i.takenAt < TAKEN_HOLD_MS && !i.due && !i.missed) {
    return { ...base, scene: "taken", pose: "wave", mood: "happy", plate: "day" };
  }
  if (i.missed) return { ...base, scene: "missed", pose: "idle", mood: "worried", plate: "dusk" };
  if (i.due) return { ...base, scene: "due", pose: "wave", mood: "happy", plate: "day" };
  if (i.quiet) return { ...base, scene: "quiet", pose: "idle", mood: "worried", plate: "day" };
  return { ...base, scene: "idle", pose: "idle", mood: "happy", plate: "day" };
}
