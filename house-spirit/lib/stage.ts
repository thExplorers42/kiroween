/**
 * The painted stage: one pure function decides which plate, pose, spotlight and LCD mode
 * the kitchen device shows. No imports, no React, no clock: time is passed in.
 */

export type Scene =
  | "night"
  | "waking"
  | "greeting"
  | "reminder"
  | "missed"
  | "quiet"
  | "taken"
  | "messages"
  | "knock"
  | "idle";
export type Plate = "night" | "day" | "missed";
export type Pose = "hidden" | "idle" | "wave" | "peek";
export type LcdMode = "clock" | "due" | "taken" | "knock" | "msg";
/** Stage pixels on a 1600x900 stage. */
export interface Spot {
  x: number;
  y: number;
  r: number;
}

export interface StageInput {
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

export interface StageView {
  scene: Scene;
  plate: Plate;
  pose: Pose;
  spot: Spot;
  dim: number;
  lcd: LcdMode;
  lampOn: boolean;
}

export const TAKEN_HOLD_MS = 6000;

export const SPOTS: Record<"machine" | "hob" | "reminder" | "light", Spot> = {
  machine: { x: 575, y: 600, r: 170 },
  hob: { x: 640, y: 470, r: 340 },
  reminder: { x: 760, y: 560, r: 330 },
  light: { x: 610, y: 610, r: 230 },
};

function spot(name: keyof typeof SPOTS): Spot {
  return { ...SPOTS[name] };
}

export function stageView(i: StageInput): StageView {
  // 1. Asleep.
  if (!i.awake && !i.waking) {
    if (i.missed) {
      return { scene: "missed", plate: "missed", pose: "hidden", spot: spot("machine"), dim: 0.84, lcd: "due", lampOn: false };
    }
    if (i.quiet) {
      return { scene: "quiet", plate: "missed", pose: "hidden", spot: spot("machine"), dim: 0.84, lcd: "clock", lampOn: false };
    }
    return { scene: "night", plate: "night", pose: "hidden", spot: spot("machine"), dim: 0.78, lcd: i.due ? "due" : "clock", lampOn: false };
  }

  // 2. The lamp is coming up.
  if (i.waking) {
    return { scene: "waking", plate: "day", pose: "wave", spot: spot("hob"), dim: 0.3, lcd: "clock", lampOn: true };
  }

  // 3. Awake. Quiet alone never dims the house.
  const plate: Plate = i.missed ? "missed" : "day";
  const dim = plate === "missed" ? 0.62 : 0.3;
  const lampOn = plate !== "missed";
  const base = { plate, dim, lampOn };

  if (i.greeting) return { ...base, scene: "greeting", pose: "wave", spot: spot("hob"), lcd: "clock" };
  if (i.knocking) return { ...base, scene: "knock", pose: "wave", spot: spot("hob"), lcd: "knock" };
  if (i.playingMessages) return { ...base, scene: "messages", pose: "idle", spot: spot("light"), lcd: "msg" };

  if (i.takenAt !== null && i.now - i.takenAt < TAKEN_HOLD_MS && !i.due && !i.missed) {
    return { scene: "taken", plate: "day", pose: "wave", spot: spot("hob"), dim: 0.3, lcd: "taken", lampOn: true };
  }

  if (i.missed) return { ...base, scene: "missed", pose: "peek", spot: spot("reminder"), lcd: "due" };
  if (i.due) return { ...base, scene: "reminder", pose: "peek", spot: spot("reminder"), lcd: "due" };

  return { ...base, scene: "idle", pose: "idle", spot: spot("hob"), lcd: "clock" };
}

export function lcdText(mode: LcdMode, clock: string, tick: number, unplayed: number): string {
  switch (mode) {
    case "due":
      return Math.floor(tick / 2) % 2 === 0 ? "DUE" : clock;
    case "taken":
      return "TAKEN";
    case "knock":
      return "KNOCK";
    case "msg":
      return unplayed > 0 ? `MSG ${unplayed}` : "MSG";
    case "clock":
      return clock;
  }
}
