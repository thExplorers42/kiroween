// Shared contracts for Doppel. Client and server both import from here.
// Keep this file dependency-free.

/** One thing you wrote. `context` is the message you were replying to, when known. */
export type Sample = {
  id: string;
  text: string;
  source: "paste" | "whatsapp" | "text" | "voice" | "seed";
  context?: string;
  /** Unix ms, when known. */
  at?: number;
};

/** A ranked word or phrase with how often it shows up. */
export type Ranked = { term: string; count: number };

/**
 * Deterministic stylometric profile ("the twin's anatomy").
 * Computed in the browser by lib/style.ts from the user's samples.
 */
export type StyleProfile = {
  version: 1;
  sampleCount: number;
  wordCount: number;
  /** Mean and spread of words per message. */
  avgWords: number;
  stdWords: number;
  /** Histogram of message length in words: buckets 1-3, 4-7, 8-15, 16-30, 31+. */
  lengthBuckets: number[];
  /** 0..1 share of messages with no uppercase letters at all. */
  lowercaseRate: number;
  /** 0..1 share of messages that end with "." */
  periodEndRate: number;
  /** 0..1 share of messages containing "!" */
  exclaimRate: number;
  /** 0..1 share of messages containing "?" */
  questionRate: number;
  /** 0..1 share of messages containing "..." or "…" */
  ellipsisRate: number;
  /** 0..1 share of messages with at least one emoji. */
  emojiRate: number;
  /** Most-used emoji. */
  topEmoji: Ranked[];
  /** Words this person uses much more than typical English. */
  signatureWords: Ranked[];
  /** Repeated 2-3 word phrases. */
  signaturePhrases: Ranked[];
  /** Laugh spellings: haha, lol, lmao, hehe, etc. */
  laughs: Ranked[];
  /** Texting shorthand used: u, ur, tbh, idk, rn, ngl ... */
  shorthand: Ranked[];
  /** Typical first words of a message ("ok", "wait", "omg"). */
  openers: Ranked[];
  /** 0..1 share of messages where standalone "i" is lowercase. */
  lowercaseIRate: number;
  /** 0..1 share of words written with stretched letters ("sooo", "noooo"). */
  stretchRate: number;
};

/** Everything the twin is built from. Lives only in the browser (localStorage). */
export type Twin = {
  id: string;
  name: string;
  createdAt: number;
  samples: Sample[];
  profile: StyleProfile;
  /** Short natural-language voice description written by the model (optional). */
  voiceNotes?: string;
  /** Embeddings keyed by sample id, int8-quantised base64 of a 256-dim vector. */
  vectors?: Record<string, string>;
  /** Set for the seeded demo twin. */
  demo?: boolean;
};

/** Compact twin payload sent to the server for one request. Never stored except in game rooms. */
export type TwinBrief = {
  name: string;
  profile: StyleProfile;
  voiceNotes?: string;
  /** 6-24 retrieved or sampled past messages, most relevant first. */
  examples: { text: string; context?: string }[];
};

// ---------- API contracts ----------

export type EmbedRequest = { inputs: string[] }; // max 96 strings, each max 600 chars
export type EmbedResponse = {
  /** int8-quantised base64, 256 dims, one per input. Empty when offline. */
  vectors: string[];
  mode: "model" | "offline";
};

export type DraftRequest = {
  twin: TwinBrief;
  incoming: string;
  /** Optional steer: "shorter", "warmer", "say no politely" ... */
  steer?: string;
  count?: 1 | 3;
  /** Target length in words (used by the game so the twin matches the human's length). */
  lengthHint?: number;
  /** "reply" (default): answer a message. "answer": a Who's real? question about yourself; commit to a concrete answer. */
  kind?: "reply" | "answer";
};
export type Draft = { text: string; likeness: number };
export type DraftResponse = { drafts: Draft[]; mode: "model" | "offline" };

export type VoiceRequest = { twin: TwinBrief; samples: string[] };
export type VoiceResponse = { notes: string; mode: "model" | "offline" };

export type TranscribeResponse = {
  segments: { speaker: string; text: string; start?: number; end?: number }[];
  text: string;
  mode: "model" | "offline";
};

export type SpeakRequest = { text: string; voice: StockVoice };
/** Who produced an output: the model, or the deterministic offline path. */
export type Mode = "model" | "offline";

export const STOCK_VOICES = ["alloy", "ash", "coral", "echo", "sage", "shimmer"] as const;
export type StockVoice = (typeof STOCK_VOICES)[number];

// ---------- Who's real? game ----------

export type RoomPublic = {
  code: string;
  hostName: string;
  createdAt: number;
  expiresAt: number;
  rounds: RoundPublic[];
  /** Number of rounds where the guesser picked the twin as human. */
  fooled: number;
  /** Name of the friend who joined, once they have. */
  guest?: string;
  /** The host's reference voiceprint: style features averaged over the twin's examples. */
  print?: Record<string, number>;
  /** How many messages the twin learned from (shown on the reference print). */
  learnedFrom?: number;
};

export type RoundPublic = {
  n: number;
  asker: string;
  question: string;
  askedAt: number;
  /** "waiting" until both answers exist, then "guessing", then "revealed". */
  status: "waiting" | "guessing" | "revealed";
  /** True once the human host has answered (text hidden until guessing). */
  humanAnswered: boolean;
  twinAnswered: boolean;
  /** Present from "guessing": the two answers in shuffled order, unlabelled. */
  answers?: [string, string];
  /** Present after reveal: which index (0|1) was the human. */
  humanIndex?: 0 | 1;
  guess?: 0 | 1;
  /** Present after reveal: 0-100 style match of each answer against the host's profile, in answer order. */
  match?: [number, number];
};

export type CreateRoomRequest = { twin: TwinBrief };
export type CreateRoomResponse = { code: string; hostToken: string; expiresAt: number };
export type AskRequest = { asker: string; question: string };
export type AnswerRequest = { hostToken: string; n: number; text: string };
export type GuessRequest = { n: number; guess: 0 | 1 };

export type ApiError = { error: string };
