import { randomInt } from "node:crypto";

/** No 0/O, 1/I/L, 5/S: the code is read aloud over the phone and typed by an elder. */
const ALPHABET = "234679ACDEFGHJKMNPQRTUVWXYZ";

export function newCode(prefix = ""): string {
  let s = prefix;
  while (s.length < 8) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

/** Accepts "k7q4-mx9p", "K7Q4 MX9P" etc. Returns null if it cannot be a code. */
export function normalizeCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{8}$/.test(s) ? s : null;
}

export function prettyCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}
