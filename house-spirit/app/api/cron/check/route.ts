import { bad, json } from "@/lib/http";
import { houseState } from "@/lib/house";
import { store } from "@/lib/store";

/**
 * Daily safety net (Vercel Hobby crons run once a day). Alerts are normally raised when the device
 * checks in or the family opens the dashboard; this catches a device that went silent and a family
 * that has not looked.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  // In production the check must be called with the secret (Vercel cron and the GitHub Actions pinger both send it).
  // Locally, with no secret set, it stays open for development.
  if (!secret && process.env.NODE_ENV === "production") return bad("CRON_SECRET is not set", 503);
  if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) return bad("Unauthorized", 401);
  const s = store();
  const ids = await s.listActiveHouseholdIds();
  const base = process.env.PUBLIC_BASE_URL || `https://${req.headers.get("host")}`;
  let checked = 0;
  for (const id of ids.slice(0, 500)) {
    const house = await s.getHousehold(id);
    if (!house || house.isDemo) continue;
    await houseState(house, { evaluate: true, baseUrl: base }).catch(() => null);
    checked++;
  }
  const cleaned = await s.cleanup();
  return json({ checked, cleaned });
}
