import { aiConfigured } from "./ai";
import { dispatchAlerts, dispatchElder, pushConfigured } from "./push";
import { computeStatus, snoozed } from "./status";
import { dayItems, type DayItem } from "./day";
import { familyBrief, type Brief } from "./brief";
import { store, usingMemoryStore } from "./store";
import type { FamilyMessage, HouseStatus, Household, Med } from "./types";

export function houseNow(house: Household): Date {
  return new Date(Date.now() + (house.clockOffsetMin || 0) * 60_000);
}

export interface HouseState {
  house: Household;
  meds: Med[];
  status: HouseStatus;
  brief: Brief;
  /** Today's moments for the family strip. */
  day: DayItem[];
  messages: FamilyMessage[];
  unplayed: number;
  /** Dose slots held back by a recent "Later", as "medId:slot". Her phone does not show their card until it ends. */
  snoozed: string[];
  features: { ai: boolean; push: boolean; memoryStore: boolean; vapidPublicKey: string | null };
}

export function baseUrlFrom(req: Request): string {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") || "https";
  return host ? `${proto}://${host}` : process.env.PUBLIC_BASE_URL || "";
}

export async function houseState(house: Household, opts: { evaluate: boolean; baseUrl: string }): Promise<HouseState> {
  const now = houseNow(house);
  const since = new Date(now.getTime() - 36 * 3600_000);
  const s = store();
  const [meds, events, messages] = await Promise.all([s.listMeds(house.id), s.listEvents(house.id, since), s.listMessages(house.id, 20)]);
  const status = computeStatus(house, meds, events, now);
  if (opts.evaluate) {
    try {
      await dispatchAlerts(house, status.alerts, opts.baseUrl);
      await dispatchElder(house, status, events, opts.baseUrl);
    } catch (err) {
      console.error("dispatchAlerts failed", err);
    }
  }
  return {
    house,
    meds,
    status,
    brief: familyBrief(house, status),
    day: dayItems(status, events, house.tz),
    messages,
    snoozed: status.slots.filter((sl) => snoozed(events, sl, now)).map((sl) => `${sl.medId}:${sl.slot}`),
    unplayed: messages.filter((m) => !m.playedAt).length,
    features: {
      ai: aiConfigured(),
      push: pushConfigured(),
      memoryStore: usingMemoryStore(),
      vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null,
    },
  };
}

/**
 * What the kitchen device may see: the family code (house.id) is replaced by the device code and the phone number
 * is removed, so a code read off the machine cannot be turned into access to the family dashboard.
 */
export function forDevice(state: HouseState): HouseState {
  // Her phone needs the people's numbers to call them, and the places to open directions; it never gets the family code.
  return { ...state, house: { ...state.house, id: state.house.deviceCode, phone: "" } };
}

/** True when the code in the URL is the family code rather than the device code. */
export function isFamilyCode(house: Household, rawCode: string): boolean {
  return rawCode.toUpperCase().replace(/[^A-Z0-9]/g, "") === house.id;
}
