import { randomInt } from "node:crypto";

/**
 * Two kinds of code:
 * - The pairing code (Household.deviceCode) is typed on the kitchen tablet, so it is digits only: 8 of them,
 *   shown as "4821 7730" and entered on a plain number pad. 10^8 possibilities, so it cannot be guessed by trying.
 * - The family code (Household.id) only travels inside links, never typed. It keeps letters, and always contains at
 *   least one letter, so it can never be mistaken for (or collide with) a numeric pairing code.
 * Older houses made before numeric codes have letter-and-number pairing codes; `normalizeCode` still accepts them.
 */
const FAMILY_ALPHABET = "234679ACDEFGHJKMNPQRTUVWXYZ";
const LETTERS = "ACDEFGHJKMNPQRTUVWXYZ";
export const CODE_LEN = 8;

export function newCode(prefix = ""): string {
  let s = prefix;
  while (s.length < CODE_LEN) s += FAMILY_ALPHABET[randomInt(FAMILY_ALPHABET.length)];
  // A family code must never be all digits, or it could be the same as someone's pairing code.
  if (/^\d+$/.test(s)) s = s.slice(0, -1) + LETTERS[randomInt(LETTERS.length)];
  return s;
}

/** A new pairing code for the kitchen tablet: 8 digits, any of 0-9. */
export function newPairingCode(): string {
  let s = "";
  while (s.length < CODE_LEN) s += String(randomInt(10));
  return s;
}

export function isPairingCode(s: string): boolean {
  return /^\d{8}$/.test(s);
}

/** Accepts "4821 7730", "4821-7730", and old codes like "k7q4-mx9p". Returns null if it cannot be a code. */
export function normalizeCode(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{8}$/.test(s) ? s : null;
}

/** "48217730" -> "4821 7730"; old letter codes keep their dash: "K7Q4-MX9P". */
export function prettyCode(code: string): string {
  return `${code.slice(0, 4)}${isPairingCode(code) ? " " : "-"}${code.slice(4)}`;
}

/**
 * A pairing code nobody else has. `taken` looks the code up in the store. Ten tries out of 10^8 codes is
 * never exhausted in practice; the database's unique index on device_code is the final guard.
 */
export async function freshPairingCode(taken: (code: string) => Promise<boolean>): Promise<string> {
  let code = newPairingCode();
  for (let i = 0; i < 10 && (await taken(code)); i++) code = newPairingCode();
  return code;
}
