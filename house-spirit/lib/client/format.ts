/**
 * Small formatting helpers for the family side. Browser safe: Intl only, no server imports.
 * Relative times are always measured against the household clock (status.now), which can run
 * ahead of real time in a demo.
 */

const MIN = 60_000;

/** Numeric pairing codes: "48217730" -> "4821 7730". Older letter codes: "K7Q4MX9P" -> "K7Q4-MX9P". */
export function prettyCode(code: string): string {
  const c = code.toUpperCase();
  if (c.length !== 8) return c;
  return `${c.slice(0, 4)}${/^\d{8}$/.test(c) ? " " : "-"}${c.slice(4)}`;
}

/** Accepts "4821 7730", "k7q4-mx9p" and so on. Returns null if it cannot be a code. */
export function normalizeCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{8}$/.test(s) ? s : null;
}

/** "Asha" -> "Asha's", "James" -> "James's". */
export function possessive(name: string): string {
  return `${name}'s`;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "just now", "12 minutes ago", "2 hours 10 minutes ago", "yesterday at 14:12". */
export function relativeTime(iso: string | null | undefined, nowIso: string, tz: string): string {
  if (!iso) return "never";
  const t = Date.parse(iso);
  const now = Date.parse(nowIso);
  if (!Number.isFinite(t) || !Number.isFinite(now)) return "";
  const diff = Math.max(0, now - t);
  const mins = Math.floor(diff / MIN);
  if (mins < 1) return "just now";
  if (mins < 60) return `${plural(mins, "minute", "minutes")} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 3) {
    const rest = mins % 60;
    return rest >= 5
      ? `${plural(hours, "hour", "hours")} ${plural(rest, "minute", "minutes")} ago`
      : `${plural(hours, "hour", "hours")} ago`;
  }
  if (sameDay(iso, nowIso, tz)) return `${plural(hours, "hour", "hours")} ago`;
  const yesterday = new Date(now - 24 * 60 * MIN).toISOString();
  if (sameDay(iso, yesterday, tz)) return `yesterday at ${formatTime(iso, tz)}`;
  return `${formatDate(iso, tz)} at ${formatTime(iso, tz)}`;
}

const timeFmt = new Map<string, Intl.DateTimeFormat>();
function tf(tz: string, opts: Intl.DateTimeFormatOptions, key: string): Intl.DateTimeFormat {
  const k = `${tz}|${key}`;
  let f = timeFmt.get(k);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, ...opts });
    } catch {
      f = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...opts });
    }
    timeFmt.set(k, f);
  }
  return f;
}

/** "14:12" in the household timezone. */
export function formatTime(iso: string, tz: string): string {
  return tf(tz, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, "hm").format(new Date(iso));
}

/** "Mon 3 Nov" in the household timezone. */
export function formatDate(iso: string, tz: string): string {
  return tf(tz, { weekday: "short", day: "numeric", month: "short" }, "date").format(new Date(iso));
}

function dateKey(iso: string, tz: string): string {
  return tf(tz, { year: "numeric", month: "2-digit", day: "2-digit" }, "key").format(new Date(iso));
}

export function sameDay(a: string, b: string, tz: string): boolean {
  return dateKey(a, tz) === dateKey(b, tz);
}

/** "14:12" if same day as now, otherwise "Mon 3 Nov, 14:12". */
export function formatWhen(iso: string, nowIso: string, tz: string): string {
  return sameDay(iso, nowIso, tz) ? formatTime(iso, tz) : `${formatDate(iso, tz)}, ${formatTime(iso, tz)}`;
}

/** Local hour (0-23) of a timestamp in the household timezone. */
export function hourIn(iso: string, tz: string): number {
  const h = Number(tf(tz, { hour: "2-digit", hourCycle: "h23" }, "h").format(new Date(iso)));
  return Number.isFinite(h) ? h % 24 : 0;
}

/** 8 -> "8:00", 24 -> "midnight". */
export function hourLabel(h: number): string {
  if (h === 24 || h === 0) return h === 24 ? "midnight" : "0:00";
  return `${h}:00`;
}

/** "08:00" -> "8:00". */
export function slotLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":");
  return `${Number(h)}:${m}`;
}

/** Minutes as "1 hour 30 minutes", "45 minutes". */
export function durationLabel(min: number): string {
  if (min < 60) return plural(min, "minute", "minutes");
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${plural(h, "hour", "hours")} ${plural(m, "minute", "minutes")}` : plural(h, "hour", "hours");
}

/** Seconds as "0:24". */
export function clock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/* ---------------------------------------------------------------- remembered dashboard */

/** localStorage key holding the last household code created or opened on this browser. */
export const LAST_CODE_KEY = "house-spirit:lastCode";

export function rememberLastCode(code: string): void {
  try {
    localStorage.setItem(LAST_CODE_KEY, code);
  } catch {
    /* private mode or storage blocked: nothing to remember */
  }
}

/** Drops the remembered code if it is this one (the house no longer exists). */
export function forgetLastCode(code: string): void {
  try {
    if (normalizeCode(localStorage.getItem(LAST_CODE_KEY)) === code) localStorage.removeItem(LAST_CODE_KEY);
  } catch {
    /* storage blocked */
  }
}

export function readLastCode(): string | null {
  try {
    return normalizeCode(localStorage.getItem(LAST_CODE_KEY));
  } catch {
    return null;
  }
}

/* ---------------------------------------------------------------- her phone */

/** localStorage key holding the pairing code of the house this phone belongs to (set on /pair). */
export const PHONE_CODE_KEY = "house-spirit:herPhone";

export function rememberPhoneCode(code: string): void {
  try {
    localStorage.setItem(PHONE_CODE_KEY, code);
  } catch {}
}

export function readPhoneCode(): string | null {
  try {
    return normalizeCode(localStorage.getItem(PHONE_CODE_KEY));
  } catch {
    return null;
  }
}

export function forgetPhoneCode(code: string): void {
  try {
    if (normalizeCode(localStorage.getItem(PHONE_CODE_KEY)) === code) localStorage.removeItem(PHONE_CODE_KEY);
  } catch {}
}
