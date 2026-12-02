# Requirements: the offline twin answers questions instead of dodging them

## Introduction

In the game, a friend asks the host a question, the host and the twin both answer, and the friend picks the real one.
With no model reachable (no key, cap hit), `fallbackDrafts` in `lib/fallback.ts` answers every open question from
`BANK.open`: "Hmm hard one, give me a sec", "Honestly I'd have to think", "I'd say it changes a lot". People answer
the question. So the real answer is always the one that says something, and the game is trivial whenever the twin is
offline. Seen on a local build: "what did you have for dinner" → host "pasta again lol", twin "hmm i'd say it changes a lot".

## Requirements

### 1. Open questions get a concrete answer

**User story:** As a friend guessing, I want the twin's answer to actually answer my question, so I have to read the
style, not just spot the dodge.

1.1 WHEN the intent is `open` AND no own example is reused THEN the first generated draft SHALL name a concrete
    thing (a food, a film, a place, a time, a person, an object) drawn from a topic bank that matches the question.
1.2 The topic SHALL be chosen by keywords in the question. At least these topics: food/meals, films/shows,
    music/songs/karaoke, places/travel/live anywhere, weekend/sunday/tonight plans, habits/toxic trait/annoying,
    texting/people, sleep/bed time, work/jobs, gifts/objects/owning things, feelings (cry/laugh/ruined my day),
    opinions (hot take/hill to die on/changed my mind), names (name a boat/pet), skills (good at), rating
    (rate my ..., honestly), and a catch-all.
1.3 The catch-all SHALL still commit to an answer (e.g. "probably the obvious one, i'm not complicated") rather
    than deferring.
1.4 Hedged drafts from the old `BANK.open` MAY appear only after a concrete draft, never first.

### 2. Style still comes from the person

2.1 Concrete answers SHALL go through the existing `restyle()` so casing, punctuation, laughs, shorthand, emoji and
    length follow the profile.
2.2 Length SHALL target the person's `avgWords`, as now.

### 3. Nothing else changes

3.1 Output SHALL stay deterministic for the same brief and question, with `n` distinct drafts for `n` 1..9.
3.2 Non-open intents SHALL produce byte-identical output to the current code (the baseline fixture test stays green).
3.3 Verbatim reuse of an overlapping own example (spec `fallback-question-answers`) SHALL stay first.
3.4 No new dependencies; no network.
