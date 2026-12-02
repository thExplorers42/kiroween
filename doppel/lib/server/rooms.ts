// "Who's real?" rooms in Neon. The state machine lives in lib/game.ts; this file is persistence. Server only.
import "server-only";
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { CreateRoomResponse, RoomPublic, TwinBrief } from "@/lib/types";
import * as game from "@/lib/game";
import type { RoomState, RoundState } from "@/lib/game";
import { db } from "./db";
import { HttpError, sha256 } from "./http";
import { generateDrafts, HEDGE_RE } from "./ai";
import { fallbackDrafts } from "@/lib/fallback";
import { likeness } from "@/lib/style";
import { averageFeatures } from "@/lib/voiceprint";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L
const CODE_RE = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{5}$/;
const TTL_MS = 24 * 3600 * 1000;

export function normCode(code: string): string {
  const c = (code || "").trim().toUpperCase();
  if (!CODE_RE.test(c)) throw new HttpError(404, "room_not_found");
  return c;
}

function newCode(): string {
  let s = "";
  for (let i = 0; i < 5; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return s;
}

const tokenHash = (t: string) => sha256("doppel-host:" + t);
const askerHash = (t: string) => sha256("doppel-asker:" + t);
const tokenOk = (t: unknown): t is string => typeof t === "string" && t.length >= 16 && t.length <= 128;

function tokenMatches(token: unknown, hash: string, hasher: (t: string) => string = tokenHash): boolean {
  if (!tokenOk(token)) return false;
  const a = Buffer.from(hasher(token), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

const ms = (v: unknown) => (v instanceof Date ? v.getTime() : new Date(String(v)).getTime());

type RoomRow = { code: string; host_token_hash: string; host_name: string; twin: TwinBrief; created_at: unknown; expires_at: unknown; guest_name?: string | null };
type RoundRow = {
  n: number;
  asker: string;
  question: string;
  asked_at: unknown;
  human_answer: string | null;
  twin_answer: string | null;
  human_index: number | null;
  guess: number | null;
  asker_token_hash?: string | null;
};

const idx = (v: number | null): 0 | 1 | null => (v === 0 || v === 1 ? v : null);

function toRound(r: RoundRow): RoundState {
  return {
    n: Number(r.n),
    asker: r.asker,
    question: r.question,
    askedAt: ms(r.asked_at),
    humanAnswer: r.human_answer,
    twinAnswer: r.twin_answer,
    humanIndex: idx(r.human_index),
    guess: idx(r.guess),
  };
}

function toRoom(r: RoomRow): RoomState {
  return { code: r.code, hostName: r.host_name, createdAt: ms(r.created_at), expiresAt: ms(r.expires_at), guest: r.guest_name ?? undefined };
}

async function loadRoom(code: string): Promise<RoomRow> {
  const sql = await db();
  const rows = (await sql`SELECT * FROM rooms WHERE code = ${code} AND expires_at > now()`) as RoomRow[];
  if (!rows[0]) throw new HttpError(404, "room_not_found");
  return rows[0];
}

async function loadRounds(code: string): Promise<RoundState[]> {
  const sql = await db();
  const rows = (await sql`SELECT * FROM rounds WHERE code = ${code} ORDER BY n`) as RoundRow[];
  return rows.map(toRound);
}

function gameFail(e: game.GameError): never {
  throw new HttpError(game.errorStatus(e), e);
}

// ---------------------------------------------------------------- operations

export async function createRoom(twin: TwinBrief): Promise<CreateRoomResponse> {
  const sql = await db();
  await sql`DELETE FROM rooms WHERE expires_at < now()`; // rounds cascade
  const hostToken = randomBytes(24).toString("base64url");
  const expiresAt = Date.now() + TTL_MS;
  for (let i = 0; i < 8; i++) {
    const code = newCode();
    const rows = await sql`
      INSERT INTO rooms (code, host_token_hash, host_name, twin, created_at, expires_at)
      VALUES (${code}, ${tokenHash(hostToken)}, ${twin.name}, ${JSON.stringify(twin)}::jsonb, now(), ${new Date(expiresAt).toISOString()})
      ON CONFLICT (code) DO NOTHING RETURNING code`;
    if (rows.length) return { code, hostToken, expiresAt };
  }
  throw new HttpError(503, "no_code_available");
}

/** Public view plus what the reveal needs: the host's reference print and per-answer style match. */
function publicView(room: RoomRow, rounds: RoundState[]): RoomPublic {
  const pub = game.toPublic(toRoom(room), rounds);
  const examples = (room.twin?.examples ?? []).map((e) => e.text);
  if (examples.length) {
    const f = averageFeatures(examples);
    pub.print = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, Math.round(v * 1000) / 1000]));
    pub.learnedFrom = room.twin.profile?.sampleCount ?? examples.length;
  }
  for (const r of pub.rounds) {
    if (r.status === "revealed" && r.answers && room.twin?.profile) {
      try { r.match = [likeness(r.answers[0], room.twin.profile), likeness(r.answers[1], room.twin.profile)]; } catch { /* optional */ }
    }
  }
  return pub;
}

export async function getRoom(code: string): Promise<RoomPublic> {
  const c = normCode(code);
  const room = await loadRoom(c);
  return publicView(room, await loadRounds(c));
}

/** A friend opened the link and gave a name. Shown to the host; no other effect. */
export async function joinRoom(code: string, name: string): Promise<RoomPublic> {
  const c = normCode(code);
  await loadRoom(c);
  const sql = await db();
  await sql`UPDATE rooms SET guest_name = ${name} WHERE code = ${c}`;
  return getRoom(c);
}

/** `askerToken` is a random secret from the asker's browser. Only that browser can guess the round. */
export async function askRound(code: string, asker: string, question: string, askerToken?: unknown): Promise<RoomPublic> {
  const c = normCode(code);
  const room = await loadRoom(c);
  const rounds = await loadRounds(c);
  const r = game.ask(rounds, asker, question, Date.now());
  if (!r.ok) gameFail(r.error);
  const sql = await db();
  try {
    // The HAVING guard repeats the "no open round" rule atomically against concurrent asks.
    const ins = await sql`
      INSERT INTO rounds (code, n, asker, question, asked_at, asker_token_hash)
      SELECT ${c}, ${r.value.n}, ${asker}, ${question}, now(), ${tokenOk(askerToken) ? askerHash(askerToken) : null}
      FROM rounds WHERE code = ${c}
      HAVING coalesce(bool_and(guess IS NOT NULL), true)
      RETURNING n`;
    if (!ins.length) gameFail("open_round");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    if ((e as { code?: string }).code === "23505") gameFail("open_round");
    throw e;
  }
  return publicView(room, await loadRounds(c));
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Last-resort tweak so the twin never posts the exact human text. */
function perturb(twin: string, brief: TwinBrief): string {
  const laugh = brief.profile.laughs[0]?.term;
  const emoji = brief.profile.topEmoji[0]?.term;
  if (laugh && !twin.toLowerCase().includes(laugh.toLowerCase())) return `${twin} ${laugh}`;
  if (emoji && !twin.includes(emoji)) return `${twin} ${emoji}`;
  return /^(yes|yeah|yep|ya)\b/i.test(twin) ? "honestly yeah" : `hmm ${twin}`;
}

async function twinAnswerFor(
  brief: TwinBrief,
  question: string,
  human: string,
  offline: boolean,
): Promise<string> {
  const n = words(human);
  const lengthHint = `about ${n} word${n === 1 ? "" : "s"}`;
  // The human's content is never passed to the model; only its length.
  const first = await generateDrafts(brief, question, { count: 1, lengthHint, offline, kind: "answer" });
  let text = first.drafts[0]?.text?.trim() ?? "";
  if (game.twinAnswerOk(human, text) && !(first.mode === "model" && HEDGE_RE.test(text))) return text;
  if (!offline && first.mode === "model") {
    const again = await generateDrafts(brief, question, { count: 1, lengthHint, kind: "answer", steer: "commit to one specific, concrete answer; no hedging" });
    text = again.drafts[0]?.text?.trim() ?? "";
    if (game.twinAnswerOk(human, text)) return text;
  }
  try {
    for (const f of fallbackDrafts(brief, question, 3, "answer")) if (game.twinAnswerOk(human, f)) return f.trim();
  } catch {
    /* ignore */
  }
  const p = perturb(text || "idk", brief);
  return game.twinAnswerOk(human, p) ? p : `${p} lol`;
}

export async function answerRound(
  code: string,
  hostToken: unknown,
  n: number,
  text: string,
  opts: { offline: boolean },
): Promise<RoomPublic> {
  const c = normCode(code);
  const room = await loadRoom(c);
  const isHost = tokenMatches(hostToken, room.host_token_hash);
  const rounds = await loadRounds(c);
  const round = rounds.find((r) => r.n === n);
  // Validate the transition before spending a model call (twin text is a placeholder here).
  const pre = game.answer(round, isHost, text, text + " x", Math.random);
  if (!pre.ok) gameFail(pre.error);

  const twin = await twinAnswerFor(room.twin, round!.question, text, opts.offline);
  const recent = rounds.filter((x) => x.n !== n && x.humanIndex !== null).map((x) => x.humanIndex as 0 | 1);
  const r = game.answer(round, isHost, text, twin, () => randomInt(1_000_000) / 1_000_000, recent);
  if (!r.ok) gameFail(r.error);

  const sql = await db();
  const upd = await sql`
    UPDATE rounds SET human_answer = ${r.value.humanAnswer}, twin_answer = ${r.value.twinAnswer}, human_index = ${r.value.humanIndex}
    WHERE code = ${c} AND n = ${n} AND human_answer IS NULL
    RETURNING n`;
  if (!upd.length) gameFail("already_answered");
  return publicView(room, await loadRounds(c));
}

export async function guessRound(code: string, n: number, g: unknown, askerToken?: unknown): Promise<RoomPublic> {
  const c = normCode(code);
  const room = await loadRoom(c);
  const sql0 = await db();
  const own = (await sql0`SELECT asker_token_hash FROM rounds WHERE code = ${c} AND n = ${n}`) as { asker_token_hash: string | null }[];
  if (own[0]?.asker_token_hash && !tokenMatches(askerToken, own[0].asker_token_hash, askerHash)) throw new HttpError(403, "not_asker");
  const rounds = await loadRounds(c);
  const r = game.guess(rounds.find((x) => x.n === n), g);
  if (!r.ok) gameFail(r.error);
  const sql = await db();
  const upd = await sql`
    UPDATE rounds SET guess = ${r.value.guess}
    WHERE code = ${c} AND n = ${n} AND guess IS NULL AND human_answer IS NOT NULL AND twin_answer IS NOT NULL
    RETURNING n`;
  if (!upd.length) gameFail("already_guessed");
  return publicView(room, await loadRounds(c));
}

export async function deleteRoom(code: string, hostToken: unknown): Promise<void> {
  const c = normCode(code);
  const sql = await db();
  const rows = (await sql`SELECT host_token_hash FROM rooms WHERE code = ${c}`) as { host_token_hash: string }[];
  if (!rows[0]) throw new HttpError(404, "room_not_found");
  if (!tokenMatches(hostToken, rows[0].host_token_hash)) throw new HttpError(403, "not_host");
  await sql`DELETE FROM rooms WHERE code = ${c}`;
}
