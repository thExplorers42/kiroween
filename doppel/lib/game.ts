// Pure "Who's real?" state machine. No DB, no fetch: runs on the server
// (lib/server/rooms.ts) and in the browser (solo mode) alike.

import type { RoomPublic, RoundPublic } from "./types";

/** A round as stored (server) or held in memory (solo). Answers are never hidden here. */
export type RoundState = {
  n: number;
  asker: string;
  question: string;
  askedAt: number;
  humanAnswer: string | null;
  twinAnswer: string | null;
  /** Index (0|1) of the human answer in the shuffled pair; set when both answers exist. */
  humanIndex: 0 | 1 | null;
  guess: 0 | 1 | null;
};

export type RoomState = {
  code: string;
  hostName: string;
  guest?: string;
  createdAt: number;
  expiresAt: number;
};

export type RoundStatus = RoundPublic["status"];

export type GameError =
  | "open_round"
  | "no_round"
  | "already_answered"
  | "not_waiting"
  | "not_guessing"
  | "already_guessed"
  | "bad_guess"
  | "not_host"
  | "same_answer"
  | "too_many_rounds";

export type Result<T> = { ok: true; value: T } | { ok: false; error: GameError };

export const MAX_ROUNDS = 50;

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T>(error: GameError): Result<T> => ({ ok: false, error });

export function roundStatus(r: RoundState): RoundStatus {
  if (r.guess !== null && r.humanIndex !== null) return "revealed";
  if (r.humanAnswer !== null && r.twinAnswer !== null) return "guessing";
  return "waiting";
}

export function openRound(rounds: RoundState[]): RoundState | undefined {
  return rounds.find((r) => roundStatus(r) !== "revealed");
}

/** Ask: only when no round is open. Returns the new round (n = max + 1). */
export function ask(
  rounds: RoundState[],
  asker: string,
  question: string,
  now: number,
): Result<RoundState> {
  if (openRound(rounds)) return fail("open_round");
  if (rounds.length >= MAX_ROUNDS) return fail("too_many_rounds");
  const n = rounds.reduce((m, r) => Math.max(m, r.n), 0) + 1;
  return ok({
    n,
    asker,
    question,
    askedAt: now,
    humanAnswer: null,
    twinAnswer: null,
    humanIndex: null,
    guess: null,
  });
}

/** Normalise for the "twin must not copy the human" rule. */
export function normAnswer(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}\p{Extended_Pictographic}]+/gu, " ")
    .trim();
}

/** True when the twin answer is acceptable next to the human answer. */
export function twinAnswerOk(human: string, twin: string): boolean {
  const t = twin.trim();
  if (!t) return false;
  return normAnswer(human) !== normAnswer(t);
}

/**
 * Answer: host only, only while the round is waiting and unanswered.
 * Both answers land together; humanIndex is chosen with the injected random fn.
 */
export function answer(
  round: RoundState | undefined,
  isHost: boolean,
  humanAnswer: string,
  twinAnswer: string,
  random: () => number,
  /** humanIndex of earlier rounds in this room, oldest first, so positions never run in long streaks. */
  recent: (0 | 1)[] = [],
): Result<RoundState> {
  if (!isHost) return fail("not_host");
  if (!round) return fail("no_round");
  if (round.humanAnswer !== null) return fail("already_answered");
  if (roundStatus(round) !== "waiting") return fail("not_waiting");
  if (!twinAnswerOk(humanAnswer, twinAnswer)) return fail("same_answer");
  return ok({
    ...round,
    humanAnswer,
    twinAnswer: twinAnswer.trim(),
    humanIndex: pickHumanIndex(random, recent),
  });
}

/**
 * Where the human answer goes: a coin flip, except that the same slot never comes up three
 * times running. Players read a streak ("the twin is always A") as a bug, and it gives the game away.
 */
export function pickHumanIndex(random: () => number, recent: (0 | 1)[] = []): 0 | 1 {
  const n = recent.length;
  if (n >= 2 && recent[n - 1] === recent[n - 2]) return recent[n - 1] === 0 ? 1 : 0;
  return random() < 0.5 ? 0 : 1;
}

/** Human slots for a whole solo game: random, both slots used, no run longer than two. */
export function positionDeck(rounds: number, random: () => number): (0 | 1)[] {
  for (;;) {
    const out: (0 | 1)[] = [];
    for (let i = 0; i < rounds; i++) out.push(pickHumanIndex(random, out));
    if (rounds < 2 || (out.includes(0) && out.includes(1))) return out;
  }
}

/** Guess: only while guessing, exactly once. */
export function guess(round: RoundState | undefined, g: unknown): Result<RoundState> {
  if (!round) return fail("no_round");
  if (g !== 0 && g !== 1) return fail("bad_guess");
  const s = roundStatus(round);
  if (s === "revealed" || round.guess !== null) return fail("already_guessed");
  if (s !== "guessing") return fail("not_guessing");
  return ok({ ...round, guess: g });
}

/** Rounds where the guesser picked the twin as human. */
export function fooledCount(rounds: RoundState[]): number {
  return rounds.filter((r) => roundStatus(r) === "revealed" && r.guess !== r.humanIndex).length;
}

export function roundToPublic(r: RoundState): RoundPublic {
  const status = roundStatus(r);
  const out: RoundPublic = {
    n: r.n,
    asker: r.asker,
    question: r.question,
    askedAt: r.askedAt,
    status,
    humanAnswered: r.humanAnswer !== null,
    twinAnswered: r.twinAnswer !== null,
  };
  if (status !== "waiting" && r.humanAnswer !== null && r.twinAnswer !== null && r.humanIndex !== null) {
    out.answers = r.humanIndex === 0 ? [r.humanAnswer, r.twinAnswer] : [r.twinAnswer, r.humanAnswer];
  }
  if (status === "revealed" && r.humanIndex !== null && r.guess !== null) {
    out.humanIndex = r.humanIndex;
    out.guess = r.guess;
  }
  return out;
}

export function toPublic(room: RoomState, rounds: RoundState[]): RoomPublic {
  const sorted = [...rounds].sort((a, b) => a.n - b.n);
  return {
    code: room.code,
    hostName: room.hostName,
    createdAt: room.createdAt,
    expiresAt: room.expiresAt,
    rounds: sorted.map(roundToPublic),
    fooled: fooledCount(sorted),
    ...(room.guest ? { guest: room.guest } : {}),
  };
}

/** HTTP status for each game error (used by the server; harmless on the client). */
export function errorStatus(e: GameError): number {
  switch (e) {
    case "no_round":
      return 404;
    case "not_host":
      return 403;
    case "bad_guess":
      return 400;
    default:
      return 409;
  }
}
