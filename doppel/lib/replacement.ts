// The replacement meter: how much of your place the twin has taken, across sessions.
// Pure and deterministic so it can be tested and explained.

export type ReplacementInput = {
  /** Drafts you copied to send (stage 1: it drafts). */
  draftsCopied: number;
  /** Inbox drafts it offered before you asked (stage 2: it suggests). */
  suggested: number;
  /** Inbox replies it finished before you started yours (stage 3: it pre-types). */
  twinFirst: number;
  /** Inbox replies sent, and how many of them were the twin's. */
  inboxReplies: number;
  inboxByTwin: number;
  /** Game rounds where a friend guessed, and how often they picked the twin as you (stage 4: it wins). */
  friendGuesses: number;
  friendPickedTwin: number;
};

export const STAGES = [
  { at: 0, name: "dormant", line: "It has read you. It is waiting." },
  { at: 1, name: "drafting", line: "It writes when you ask." },
  { at: 20, name: "suggesting", line: "It offers before you ask." },
  { at: 40, name: "pre-typing", line: "It answers before you finish reading." },
  { at: 60, name: "winning", line: "Your friends pick it as you." },
  { at: 85, name: "replaced", line: "It is the one they talk to now." },
] as const;

const sat = (n: number, full: number) => Math.max(0, Math.min(1, n / full));

/** 0..100. Weights: drafting 10, suggesting 10, pre-typing 20, sending 25, winning 35. */
export function replacement(x: ReplacementInput): { value: number; stage: (typeof STAGES)[number]; parts: { label: string; value: number; weight: number }[] } {
  const parts = [
    { label: "drafts you used", value: sat(x.draftsCopied, 5), weight: 10 },
    { label: "drafts it offered unasked", value: sat(x.suggested, 5), weight: 10 },
    { label: "replies it finished first", value: sat(x.twinFirst, 10), weight: 20 },
    { label: "replies it sent", value: x.inboxReplies ? x.inboxByTwin / x.inboxReplies : 0, weight: 25 },
    // Winning needs evidence from real friends in real rooms: confidence grows with the number of guesses.
    { label: "friends in real rooms who picked it as you", value: x.friendGuesses ? (x.friendPickedTwin / x.friendGuesses) * sat(x.friendGuesses, 5) * 2 : 0, weight: 35 },
  ].map((p) => ({ ...p, value: Math.max(0, Math.min(1, p.value)) }));
  const value = Math.round(parts.reduce((a, p) => a + p.value * p.weight, 0));
  const touched = x.draftsCopied + x.suggested + x.twinFirst + x.inboxReplies + x.friendGuesses > 0;
  let stage: (typeof STAGES)[number] = STAGES[0];
  for (const st of STAGES) if ((touched ? Math.max(1, value) : 0) >= st.at) stage = st;
  return { value, stage, parts };
}
