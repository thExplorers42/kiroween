# Design: topic banks for open questions

## Where

Only `lib/fallback.ts` and `lib/fallback.test.ts`.

## How

- Add `type Topic` and `function topicOf(q: string): Topic` (lowercase keyword regexes, first match wins, ordered
  most specific first, e.g. "rate" before "food" so "rate my pasta" is a rating).
- Add `const OPEN_TOPICS: Record<Topic, string[][]>`: each entry is a list of clause arrays, the same shape as
  `BANK`, so `assemble()` and `restyle()` work unchanged. 6 or more entries per topic, written as a casual texter
  would (first clause is the answer, later clauses are colour: "Pasta again", "I'm not even sorry").
  Avoid words the existing tests flag as invite, sympathy or filler replies.
- In `fallbackDrafts`, when `intent === "open"`, the bank list becomes `[OPEN_TOPICS[topicOf(incoming)], BANK.open]`.
  The start index uses the same `rng`, so output stays deterministic. Hedges come only after the topic bank.
- `BANK` is untouched, so non-open intents produce the same bytes.

## Tests

- Every `FRIEND_QUESTIONS` and `SOLO_ROUNDS` question with Mara's brief: the first draft does not match a hedge
  regex (`give me a sec|let me think|hard one|ask me again|i need a minute|changes a lot|depends on the day|have to think`).
- `topicOf` maps a table of sample questions to the expected topic.
- Existing determinism/distinctness and baseline tests stay green. Update any recorded open-question expectation
  only if it pinned a hedge.
