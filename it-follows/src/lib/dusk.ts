/**
 * Sunrise, sunset and the dusk alert. Pure arithmetic: coordinates are never
 * stored, logged or sent anywhere, and the clock only arrives as `now`.
 */

const DUSK_LEAD_MS = 30 * 60_000;
const ALERT_LEAD_M = 1000;
const ALERT_ETA_MS = 8 * 3_600_000;
const ALERT_INTERVAL_MS = 10 * 3_600_000;
const FALLBACK_FROM_MIN = 17 * 60 + 30;
const FALLBACK_TO_MIN = 6 * 60;

const DAY_MS = 86_400_000;
const UNIX_EPOCH_JD = 2440587.5;
const J2000 = 2451545.0;
const RAD = Math.PI / 180;

function mod(a: number, m: number): number {
  return ((a % m) + m) % m;
}

/**
 * Sunrise and sunset (epoch ms) for the mean solar day containing `t` at the
 * given place, longitude east positive. Null when the sun does not rise or set,
 * or the input is unusable. Does not depend on the machine's time zone.
 */
export function sunTimes(t: number, lat: number, lon: number): { sunrise: number; sunset: number } | null {
  if (!Number.isFinite(t) || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90) return null;

  const solarDay = Math.floor((t + (lon / 15) * 3_600_000) / DAY_MS);
  // Days from J2000.0 to noon UTC of that day number.
  const n = solarDay + UNIX_EPOCH_JD + 0.5 - J2000;
  const jStar = n - lon / 360; // mean solar noon: east of Greenwich comes earlier
  const M = mod(357.5291 + 0.98560028 * jStar, 360) * RAD;
  const C = 1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M);
  const lambda = mod(M / RAD + C + 180 + 102.9372, 360) * RAD;
  const jTransit = J2000 + jStar + 0.0053 * Math.sin(M) - 0.0069 * Math.sin(2 * lambda);
  const sinDelta = Math.sin(lambda) * Math.sin(23.4397 * RAD);
  const cosDelta = Math.cos(Math.asin(sinDelta));
  const latR = lat * RAD;
  const cosOmega = (Math.sin(-0.833 * RAD) - Math.sin(latR) * sinDelta) / (Math.cos(latR) * cosDelta);
  if (!Number.isFinite(cosOmega) || cosOmega > 1 || cosOmega < -1) return null;

  const omega = Math.acos(cosOmega) / RAD;
  const jRise = jTransit - omega / 360;
  const jSet = jTransit + omega / 360;
  const sunrise = (jRise - UNIX_EPOCH_JD) * DAY_MS;
  const sunset = (jSet - UNIX_EPOCH_JD) * DAY_MS;
  if (!(sunrise < sunset)) return null;
  return { sunrise, sunset };
}

/** True from 30 minutes before sunset until sunrise. Falls back to 17:30 to 06:00 on the local clock. */
export function isDusk(now: number, lonLat: [number, number] | null): boolean {
  if (lonLat) {
    const s = sunTimes(now, lonLat[1], lonLat[0]);
    if (s) return now >= s.sunset - DUSK_LEAD_MS || now < s.sunrise;
  }
  const d = new Date(now);
  const m = d.getHours() * 60 + d.getMinutes();
  return m >= FALLBACK_FROM_MIN || m < FALLBACK_TO_MIN;
}

export function duskAlertDue(o: {
  now: number;
  lonLat: [number, number] | null;
  lead: number;
  eta: number;
  caught: boolean;
  walks: number;
  lastAlertAt: number;
}): boolean {
  return (
    o.walks > 0 &&
    !o.caught &&
    (o.lead < ALERT_LEAD_M || o.eta < ALERT_ETA_MS) &&
    o.now - o.lastAlertAt > ALERT_INTERVAL_MS &&
    isDusk(o.now, o.lonLat)
  );
}
