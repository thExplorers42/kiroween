import { houseNow } from "./house";
import { doseSlots, slotsToConfirm } from "./status";
import { store } from "./store";
import type { DoseSlot, Household } from "./types";

export interface ConfirmResult {
  confirmed: DoseSlot[];
  late: boolean;
  next: DoseSlot | null;
}

/** Marks every dose that is due, missed or about to be due as taken. */
export async function confirmDoses(house: Household, via: "button" | "voice"): Promise<ConfirmResult> {
  const now = houseNow(house);
  const s = store();
  const [meds, events] = await Promise.all([s.listMeds(house.id), s.listEvents(house.id, new Date(now.getTime() - 36 * 3600_000))]);
  const slots = doseSlots(meds, events, now, house.tz, house.graceMin);
  const targets = slotsToConfirm(slots, now);
  for (const sl of targets) {
    await s.addEvent(house.id, "dose_taken", { medId: sl.medId, slot: sl.slot, date: sl.date, via }, now);
  }
  const next = slots.find((sl) => sl.state === "upcoming" && !targets.includes(sl)) ?? null;
  return { confirmed: targets, late: targets.some((t) => t.state === "missed"), next };
}
