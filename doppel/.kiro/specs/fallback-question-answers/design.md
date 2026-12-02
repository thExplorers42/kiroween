# Fallback Question Answers Bugfix Design

## Overview

The offline MOUTH, `fallbackDrafts` in `lib/fallback.ts`, answers personal and open questions with the wrong kind of reply. `classify()` tests the sad and invite keyword patterns before it considers what kind of message it was given. A question such as "what did you have for dinner?" becomes an invitation, "what's the worst gift you've ever gotten" becomes sad news, and "describe your perfect sunday" matches nothing and gets filler from the generic bank. The retrieved examples in the brief hold the person's own words, but they are reused only when an example's `context` overlaps the incoming message, which rarely holds for questions about the person.

The fix adds an `open` intent that is checked before the sad and invite checks. For an open question the function first tries to return the person's own words (the closest retrieved example by lexical overlap, verbatim). When nothing overlaps enough, it builds drafts from a new neutral first-person skeleton bank, restyled with the existing `restyle()`. Open questions never use the invite, sad or generic banks. Every other intent keeps its current classification, bank and random stream.

All changes stay in `lib/fallback.ts` and `lib/fallback.test.ts`. No exported name or signature changes, and the output stays deterministic.

## Glossary

- **Bug_Condition (C)**: A message that asks the person something about themselves (an open question) and does not propose a joint plan. For these, the current code returns invite, sympathy or filler replies.
- **Property (P)**: For such a message, the drafts answer as the person: the closest overlapping example of their own words first, then neutral first-person skeletons, and never an invite or sympathy reply.
- **Preservation**: Classification and replies for invitations, sad news, thanks, greetings, good news, yes/no questions and context-matched reuse, which must not change.
- **open question**: A message that is personal or open-ended and addressed to the person, such as "describe your perfect sunday" or "what's your toxic trait". Called `isOpenQuestion` in the design.
- **joint plan**: A message that proposes doing something together, for example "wanna get dinner tonight?", "let's get coffee", "are you around this weekend?".
- **classify**: The function in `lib/fallback.ts` that maps an incoming message to an `Intent`.
- **BANK**: The `Record<Intent, string[][]>` of clause skeletons in `lib/fallback.ts`.
- **brief.examples**: The retrieved `{ text, context? }` pairs of the person's own writing that `briefFor` selects for the incoming message.
- **OPEN_REUSE_MIN**: The fixed lexical threshold, applied with `lexicalScore(incoming, example.text)` from `lib/retrieve.ts`, above which an example counts as overlapping an open question.
- **restyle**: The function in `lib/fallback.ts` that applies the person's casing, punctuation, shorthand, laughs and emoji to a skeleton.

## Bug Details

### Bug Condition

The bug manifests when the incoming message is an open question about the person. `classify` runs the sad regex (which contains "worst", "tired", "bad day") and the invite regex (which contains "dinner", "tonight", "coffee", "plans") first, and the invite regex needs only a "?" to fire. A message with no matching keyword reaches the `question` or `generic` banks, which hold no answer content. Separately, `fallbackDrafts` reuses a retrieved example only through `e.context`, so the person's own words are ignored when the example has no context close to the question.

**Formal Specification:**
```
FUNCTION isBugCondition(input)
  INPUT: input of type { brief: TwinBrief, incoming: string, n: number }
  OUTPUT: boolean

  RETURN isOpenQuestion(input.incoming)
         AND NOT proposesJointPlan(input.incoming)
         AND ( classify_original(input.incoming) IN ["invite", "sad"]
               OR classify_original(input.incoming) IN ["question", "generic"]
               OR openExampleOverlaps(input.brief, input.incoming) AND NOT usedOwnWords(drafts_original) )
END FUNCTION

FUNCTION isOpenQuestion(m)
  t := lowercase(trim(m))
  RETURN  t MATCHES ^(LEADIN)?(describe|rate|tell me about)\b      // imperatives need no second-person marker
          OR ( hasSecondPersonMarker(t)                            // you, your, yours, you're/'ve/'d, u, ur
               AND ( t MATCHES ^(LEADIN)?(what|which|who|where|when|how)\b
                     OR t MATCHES ^(LEADIN)?your <noun>
                     OR t MATCHES ^if you (could|had|were)\b
                     OR t MATCHES , (what|which|who|where)$ ) )   // "you have to eat one meal forever, what"
END FUNCTION

FUNCTION proposesJointPlan(m)
  t := lowercase(trim(m))
  RETURN t MATCHES \b(wanna|want to|down to|down for|let's|lets|come over|join us|hang out|are (you|u) around|you free|free (tonight|tomorrow|later|this))\b
         OR t MATCHES \b(we|us|our)\b
END FUNCTION
```

`LEADIN` is an optional short lead-in that does not change the question: an interjection or vocative followed by a comma or space (for example "ok so", "hey,", "quick question:", "be honest,"). This keeps "contains" in requirement 2.1 from hijacking messages such as "are you coming where we said?" or "we're at the pub, where are you". Those start with a yes/no word or use "we" and fall outside `isOpenQuestion`, so requirements 3.1 and 3.4 hold.

`openExampleOverlaps(brief, m)` is true when some `e` in `brief.examples` with `e.text.length <= 240` has `lexicalScore(m, e.text) >= OPEN_REUSE_MIN`.

### Examples

- "what did you have for dinner?" currently gives `['toast', "i'm genuinely down send me the details", "can't tonight\ni'm so tired\nanother day?"]`. Expected: an open question. The first draft is Mara's own dinner example when one overlaps, followed by neutral skeleton drafts. No "i'm genuinely down", no "can't tonight".
- "which coffee place do you like?" currently opens with "i'm genuinely down send me the details". Expected: open question, no invite reply.
- "what are you doing tonight?" currently gives an invite reply. Expected: open question, since it proposes nothing. This is the one case where a real invitation could be meant, and it is treated as open on purpose, as requirement 1.1 states.
- "describe your perfect sunday" currently gives "yeah i get that". Expected: Mara's sunday example verbatim if it overlaps above `OPEN_REUSE_MIN`, otherwise a skeleton such as "honestly it depends on the day".
- "what would you do with a free plane ticket" currently gives "fair enough\nwe'll see". Expected: Mara's plane-ticket example verbatim if it overlaps, otherwise a skeleton.
- "what's the worst gift you've ever gotten" currently gives "sending u so much love call me if u want". Expected: open question, no sympathy reply.
- Edge: "you have to eat one meal forever, what" has no question mark and ends with the question word. Expected: open question through the trailing-word rule. The seed questions in `SOLO_ROUNDS` carry no "?" at all, so the check must not require one.
- Edge: "wanna get dinner tonight?" and "what time are we meeting for dinner?" propose a joint plan. Expected: not open, classified as invite as today.

### Decision on "What do you think about the new album?"

`INCOMING` in `lib/fallback.test.ts` contains "What do you think about the new album?". Today it classifies as `question` and the determinism test uses it. Under the new rule it starts with "what" and contains "you", so it is an open question. This design keeps it open and keeps the test valid unchanged, because the test's assertions all hold for the open path with an empty `examples` list:

| Assertion in the test | Why it holds for the open path |
|---|---|
| Deterministic, `n = 3` distinct drafts | The open skeleton bank has 8 entries, so 3 distinct skeletons exist. The rng seed is unchanged. |
| At most 20 words per draft | Open skeletons are one or two short clauses, and `assemble()` stops near the person's average length. |
| Lowercase, no final period | `restyle()` is unchanged and still applies casing and period rules. |
| No standalone "you" | Open skeletons avoid "you" and "your", and `restyle()` swaps any remaining "you" for "u" when the profile has "u". |
| Average likeness at least 70 | The skeletons are restyled with the same machinery as other banks. Verified by running the existing test after the change. |

The skeletons for the open bank are chosen to be short and neutral so that likeness stays at or above the 70 average over all seven `INCOMING` messages. If the average drops below 70, the fix is to shorten or replace the skeletons, not to relax the test threshold. The test's `INCOMING` list is not edited. A new test adds the album sentence to the open-question set so the intent is pinned explicitly (see Unit Tests).

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- A real invitation ("wanna get dinner tonight?", "are you around this weekend?") still classifies as `invite` and answers from the invite bank.
- Sad news ("my cat died today", "i'm so tired and stressed") still classifies as `sad` and answers with sympathy.
- Thanks and short greetings keep their classification. The thanks check still runs first.
- Yes/no questions that start with an auxiliary or pronoun ("are you coming to dinner tonight?", "can you cover for me tomorrow?") keep their current invite or `yesno` classification.
- Good news ("I got the job!!") still classifies as `news`.
- An example whose `context` closely matches the message (`lexicalScore >= 0.45`) is still returned as the first draft.
- `fallbackDrafts` and `fallbackVoiceNotes` keep their exported names and signatures and stay deterministic. The rng seed (`fnv(incoming + "\0" + brief.name)`) and the order of rng calls for non-open intents do not change, so existing drafts for those intents are byte-identical.

**Scope:**
All inputs that are not open questions are unaffected. This includes:
- Messages that propose a joint plan, with or without a "?".
- Yes/no questions that start with an auxiliary or pronoun.
- Statements, news, thanks, greetings and sad news.
- Any call to `fallbackVoiceNotes`.

## Hypothesized Root Cause

1. **Check order in `classify`**: The sad and invite patterns are tested before any check for what kind of message it is. Keyword presence decides the intent, so "worst" makes a question sad and "dinner" plus "?" makes it an invitation.
   - The invite branch needs only `q` (a "?" anywhere) beside a keyword.
   - The sad regex has no question guard.

2. **No open-question intent**: `Intent` has `question` and `generic`, but their banks ("Good question", "Fair enough") hold no content. A personal question that reaches them gets filler. `question` is also only reached when the message starts with neither a yes/no word nor a keyword.

3. **Reuse only through `context`**: `fallbackDrafts` reuses `e.text` only when `lexicalScore(incoming, e.context) >= 0.45`. For a question about the person, the relevant evidence is the example's own text ("sleep til 2, car boot sale..."), which is never compared to the question.

4. **Secondary banks add filler**: For every intent except `generic`, the `generic` bank is appended after the intent bank. If open questions were routed to a bank that lacks enough entries, the generic bank would fill in the remaining drafts with the same filler as before.

## Correctness Properties

Property 1: Bug Condition - Open questions are answered as the person

_For any_ brief, incoming message and `n` where the bug condition holds (isBugCondition returns true), the fixed `fallbackDrafts` SHALL classify the message as an open question before the sad and invite checks, SHALL return as the first draft (after any context-matched reuse) the verbatim text of the closest brief example whose `lexicalScore` against the message is at least `OPEN_REUSE_MIN`, SHALL otherwise return drafts built from the open skeleton bank restyled with the person's profile, and SHALL NOT return any reply from the invite, sad or generic banks. Applied to every question in `FRIEND_QUESTIONS` and `SOLO_ROUNDS` with Mara's brief, no draft is an invite or sympathy reply.

**Validates: Requirements 2.1, 2.2, 2.3, 2.4, 2.6**

Property 2: Determinism and distinctness - Same input gives the same distinct drafts

_For any_ brief, incoming message and `n`, including open questions, calling the fixed `fallbackDrafts` twice SHALL return identical arrays in identical order, and the array SHALL contain `n` distinct drafts for `n` up to the size reachable today (9 in the existing test).

**Validates: Requirements 2.5, 3.7**

Property 3: Preservation - Non-open messages are unchanged

_For any_ brief, incoming message and `n` where the bug condition does NOT hold (isBugCondition returns false), the fixed `fallbackDrafts` SHALL produce exactly the same drafts as the original function, preserving invite, sad, thanks, greeting, news, yes/no, question and generic replies, context-matched reuse, and the person's casing, punctuation and shorthand.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7**

## Fix Implementation

### Changes Required

Assuming the root cause analysis is correct:

**File**: `lib/fallback.ts`

**Function**: `classify`, `BANK`, `fallbackDrafts`

**Specific Changes**:
1. **Add the `open` intent**: Extend `Intent` with `"open"`. Add `BANK.open` with 8 neutral first-person skeletons that make no claim about content and use no "you" or "your". Examples: `["Honestly", "it depends on the day"]`, `["Hmm hard one", "give me a sec"]`, `["Ok I don't know", "ask me again later"]`, `["Honestly I'd have to think", "too many options"]`. None of them contains an invitation, sympathy or agreement to a plan. Skeleton content is final at implementation time, subject to the likeness average in the test.
2. **Add `isOpenQuestion` and `proposesJointPlan` helpers**: Implement them as module-private functions using the patterns above. Operate on the lowercased, trimmed message. A `?` is not required. Imperatives ("describe", "rate", "tell me about") need no second-person marker. Other forms require one.
3. **Reorder `classify`**: Keep the thanks check first. Insert `if (isOpenQuestion(t) && !proposesJointPlan(t)) return "open"` immediately after it and before the sad, invite, news, greeting, yes/no and question checks. No other branch is edited.
4. **Open-question reuse in `fallbackDrafts`**: After the existing `context` reuse step, and only when `intent === "open"`, compute `openReuse = brief.examples.filter(e => e.text.length <= 240).map(e => ({ e, s: lexicalScore(incoming, e.text) })).filter(x => x.s >= OPEN_REUSE_MIN).sort((a, b) => b.s - a.s)`, with a stable tie-break on `e.text`. Push `openReuse[0].e.text.trim()` verbatim. The `push` helper already removes duplicates, so a context-matched example that is also the closest overlap is pushed once. Verbatim text is not passed through `restyle()`.
5. **Bank selection for `open`**: In `fallbackDrafts`, build `banks` as `[BANK.open]` for the open intent, without appending `BANK.generic`. The pathological-`n` loop already cycles `banks` and varies the target length, so it works with one bank.
6. **Threshold constant**: Declare `const OPEN_REUSE_MIN` next to the other constants. The starting value is 0.25. It is a lexical blend of word overlap (0.6) and trigram overlap (0.4), so stop words alone do not reach it. Calibrate against Mara's brief: pick the lowest value at which the dinner, sunday and plane-ticket questions reuse an overlapping example while no unrelated question in `FRIEND_QUESTIONS` or `SOLO_ROUNDS` reuses a clearly unrelated one. Record the final value and the margin in a comment.

**Not changed**: `restyle`, `assemble`, `fnv`, `mulberry32`, `fallbackVoiceNotes`, the other banks, the exported signatures, and `lib/types.ts`. The `rng` is constructed before any intent-specific work, so non-open intents consume the same random stream as today.

**File**: `lib/fallback.test.ts`

**Specific Changes**: Add the tests listed in the Testing Strategy. Do not edit `INCOMING` or existing assertions.

## Testing Strategy

### Validation Approach

First surface counterexamples on the unfixed code using the failing observations from the bug report, then verify the fix for open questions and confirm that all other inputs produce identical output. Tests run with `npm test` (Node strip-types, no network). Mara's brief comes from `briefFor(twin, q, null, 14)` with the seed twin in `lib/seed.ts`.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate the bug BEFORE implementing the fix. Confirm or refute the root cause analysis. If it is refuted, re-hypothesize.

**Test Plan**: Write tests that call `fallbackDrafts` with Mara's brief for each reported question and assert that no draft matches the invite or sympathy phrases. Also print `classify`-equivalent behavior by checking the first draft. Run them on the UNFIXED code to observe failures.

**Test Cases**:
1. **Dinner question**: "what did you have for dinner?" returns a draft containing "down" or "can't tonight" (will fail on unfixed code).
2. **Coffee question**: "which coffee place do you like?" returns an invite draft (will fail on unfixed code).
3. **Worst gift**: "what's the worst gift you've ever gotten" returns "sending u so much love" (will fail on unfixed code).
4. **Sunday**: "describe your perfect sunday" returns filler and not Mara's sunday words (will fail on unfixed code).
5. **Plane ticket**: "what would you do with a free plane ticket" returns "fair enough" (will fail on unfixed code).
6. **Seed questions**: Every question in `FRIEND_QUESTIONS` and `SOLO_ROUNDS` yields no invite or sympathy draft (will fail on unfixed code for at least the dinner and worst-gift entries).

**Expected Counterexamples**:
- Invite and sympathy replies for questions that propose or share nothing.
- Filler for questions with no keyword, even when `brief.examples` holds a relevant answer.
- Possible causes: check order in `classify`, no open intent, reuse limited to `context`.

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds, the fixed function produces the expected behavior.

**Pseudocode:**
```
FOR ALL input WHERE isBugCondition(input) DO
  drafts := fallbackDrafts_fixed(input.brief, input.incoming, input.n)
  ASSERT classify_fixed(input.incoming) = "open"
  ASSERT NOT ANY d IN drafts : d IN inviteReplies OR d IN sympathyReplies OR d IN genericFiller
  IF openExampleOverlaps(input.brief, input.incoming) THEN
    ASSERT drafts contains closestOverlappingExample(input).text verbatim, before any skeleton draft
  ELSE
    ASSERT every draft is restyle(assemble(s, target)) for some s IN BANK.open
  ASSERT drafts == fallbackDrafts_fixed(input.brief, input.incoming, input.n)
  ASSERT distinct(drafts) AND length(drafts) == input.n
END FOR
```

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold, the fixed function produces the same result as the original function.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT fallbackDrafts_original(input.brief, input.incoming, input.n)
       = fallbackDrafts_fixed(input.brief, input.incoming, input.n)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because it generates many inputs across the message domain and catches keyword and punctuation edge cases that hand-written examples miss. The repository has no property-testing library and the tech rules ban new runtime dependencies without a reason, so the property tests use a small deterministic generator built from fixed word lists and `mulberry32`-style seeds inside the test file. Because the original function is gone after the fix, the preservation baseline is captured first: before editing `lib/fallback.ts`, record the original output for a fixed corpus of non-open messages and store it as a JSON snapshot next to the test (`lib/__fixtures__/fallback-baseline.json`). That file is created in the implementation phase, not in this spec.

**Test Plan**: Observe behavior on UNFIXED code first for non-open messages, then write tests that compare the fixed code with the recorded output.

**Test Cases**:
1. **Invite preservation**: "wanna get dinner tonight?", "are you around this weekend?", "let's get coffee" and "what time are we meeting for dinner?" keep their original drafts.
2. **Sad preservation**: "my cat died today", "i'm so tired and stressed" and "so me and alex broke up" keep their original drafts.
3. **Thanks, greeting and news preservation**: "Thanks so much for yesterday", "Hey" and "I got the job!!" keep their original drafts.
4. **Yes/no preservation**: "Are you coming to dinner tonight?" and "can you cover for me tomorrow?" keep their original drafts.
5. **Context reuse preservation**: The existing "lmaooo only if theres pizza" test still returns that text first.

### Unit Tests

- `classify` outcome for each reported question and for each entry of `FRIEND_QUESTIONS` and `SOLO_ROUNDS` (observed through the drafts, since `classify` is not exported; if direct assertions are needed, test through `fallbackDrafts` with a brief whose `BANK.open` skeletons are recognisable).
- "What do you think about the new album?" with an empty `examples` list returns 3 distinct, lowercase, non-invite drafts.
- Edge cases: trailing question word without "?" ("you have to eat one meal forever, what"), a lead-in ("ok so what's your comfort film"), imperatives ("rate my new haircut, honestly"), and a message that has "your" but is a yes/no request ("can you bring your charger?"), which stays out of the open path.
- Joint-plan exclusion: "wanna get dinner tonight?", "where should we eat tonight?" and "what time are we meeting?" are not open.
- Reuse: an example whose text overlaps the question above `OPEN_REUSE_MIN` is returned verbatim as the first draft. An example below the threshold is ignored. With two overlapping examples the higher score wins, and equal scores resolve by text order.
- `context` precedence: when an example's context matches (score at least 0.45) and another example's text overlaps, the context-matched text comes first and the other follows.

### Property-Based Tests

- Generate open questions from a word list (open word, second-person marker, noun, with and without "?", with injected invite and sad keywords) and check Property 1: classification, no invite, sympathy or generic filler, and determinism.
- Generate non-open messages (statements, joint-plan invitations, yes/no questions, thanks, greetings, news, sad news) and check Property 3 against the recorded baseline.
- Generate `n` from 1 to 9 for random open questions and check that `n` distinct drafts come back, and that two calls match.
- For random briefs with random examples, check that the first open-question draft equals the highest-scoring example text exactly when its score is at least `OPEN_REUSE_MIN`.

### Integration Tests

- With Mara's brief from `briefFor(twin, q, null, 14)`, run all 12 `FRIEND_QUESTIONS` and all 14 `SOLO_ROUNDS` questions through `fallbackDrafts` with `n = 3`, and assert no invite or sympathy reply and a likeness of at least 60 for each draft against Mara's profile.
- Run the `/api/draft` offline path (key missing) with an open question and confirm the response has `mode: "offline"` and the drafts come from the open path. This needs no network.
- Confirm `npm test` and `npm run typecheck` pass, and that `npm run fixtures` produces no diff in `lib/__fixtures__/mara-profile.json`, since `lib/style.ts` is untouched.
