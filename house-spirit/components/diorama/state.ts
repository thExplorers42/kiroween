/**
 * What the diorama shows, derived from the household's status. Pure and synchronous: the React component calls it on
 * every props change and hands the result to the three.js scene, which only animates toward it.
 *
 * Windows are hours of the day, not rooms. The device sits in the kitchen, so the house cannot know which room a
 * voice came from; instead today's waking hours (house.wakeHour .. house.sleepHour) are split evenly into one block
 * per window, read left to right like a clock: kitchen (morning) -> sitting room -> bedroom (evening).
 *   lit    : a voice was heard in that block
 *   dark   : the block has passed (or is mostly over) and nobody was heard
 *   future : the block has not happened yet (plain cream paper)
 */
import type { HouseStatus, KnockStatus, SlotState } from "@/lib/types";
import { localParts, safeTz } from "@/lib/time";

export type Mood = "calm" | "watch" | "alert";
export type WindowState = "lit" | "dark" | "future";
/** Where the spirit stands: by the stove (sitting), mid-kitchen looking to the hall, at the front door, by the machine. */
export type SpiritSpot = "stove" | "kitchen" | "door" | "machine";

export interface DioramaHouse {
  elderName: string;
  lang: string;
  tz: string;
  wakeHour: number;
  sleepHour: number;
}

export interface DioramaState {
  mood: Mood;
  /** One per window, left to right = earliest to latest block of waking hours. */
  windows: WindowState[];
  /** Today's dose slots in time order (at most MAX_DOSES; the pill box has room for that many cards). */
  doses: SlotState[];
  /** The machine's red LED: a family message waits to be played. */
  led: boolean;
  spirit: SpiritSpot;
}

export const WINDOW_COUNT = 4;
export const MAX_DOSES = 6;

/** The waking day split into WINDOW_COUNT blocks, in local hours (sleep after midnight runs past 24). */
export function windowBlocks(wakeHour: number, sleepHour: number): { from: number; to: number }[] {
  const wake = clampHour(wakeHour, 7);
  let sleep = clampHour(sleepHour, 22);
  if (sleep <= wake) sleep += 24;
  const span = sleep - wake;
  return Array.from({ length: WINDOW_COUNT }, (_, i) => ({ from: wake + (span * i) / WINDOW_COUNT, to: wake + (span * (i + 1)) / WINDOW_COUNT }));
}

function clampHour(h: number, dflt: number): number {
  return Number.isFinite(h) ? Math.min(24, Math.max(0, h)) : dflt;
}

/** Local time of day as fractional hours, moved past 24 when the waking day runs over midnight. */
function nowHours(status: HouseStatus, house: DioramaHouse): number {
  const t = Date.parse(status.now);
  const at = Number.isFinite(t) ? new Date(t) : new Date();
  const p = localParts(at, safeTz(house.tz));
  let h = p.hh + p.mm / 60;
  const wake = clampHour(house.wakeHour, 7);
  const sleep = clampHour(house.sleepHour, 22);
  if (sleep <= wake && h < sleep) h += 24; // e.g. 01:00 inside a 08:00 -> 02:00 day
  return h;
}

export function windowStates(status: HouseStatus, house: DioramaHouse): WindowState[] {
  const blocks = windowBlocks(house.wakeHour, house.sleepHour);
  const now = nowHours(status, house);
  const voice = Array.isArray(status.voiceByHour) ? status.voiceByHour : [];
  return blocks.map(({ from, to }) => {
    let heard = 0;
    // an hour belongs to the block that holds its middle, so fractional block edges never count an hour twice
    for (let h = Math.floor(from); h < Math.ceil(to); h++) {
      if (h + 0.5 >= from && h + 0.5 < to) heard += Number(voice[h % 24]) || 0;
    }
    if (from >= now) return "future";
    if (heard > 0) return "lit";
    if (to <= now) return "dark";
    // the block now running: still cream until half of it has gone by in silence
    return (now - from) / (to - from) > 0.5 ? "dark" : "future";
  });
}

export function deriveState(args: {
  house: DioramaHouse;
  status: HouseStatus;
  unplayed: number;
  knock?: KnockStatus | null;
}): DioramaState {
  const { house, status, unplayed } = args;
  const knock = args.knock === undefined ? status.knock : args.knock;
  const mood: Mood = status.mood === "alert" || status.mood === "watch" ? status.mood : "calm";
  const doses = [...(status.slots || [])]
    .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt))
    .slice(0, MAX_DOSES)
    .map((s) => s.state);
  // the knock wins: the family is knocking right now, so the spirit goes to the machine to carry it
  const spirit: SpiritSpot = knock && knock.state === "waiting" ? "machine" : mood === "alert" ? "door" : mood === "watch" ? "kitchen" : "stove";
  return { mood, windows: windowStates(status, house), doses, led: unplayed > 0, spirit };
}

export function sameState(a: DioramaState | null, b: DioramaState | null): boolean {
  if (!a || !b) return a === b;
  return a.mood === b.mood && a.led === b.led && a.spirit === b.spirit && a.windows.join() === b.windows.join() && a.doses.join() === b.doses.join();
}
