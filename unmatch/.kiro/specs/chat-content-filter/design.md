# Chat Content Filter Bugfix Design

## Overview

Azure OpenAI content filtering refused the beat 1 request in `/api/chat`, so the client played the scripted fallback. The fix (already applied, not part of this spec's implementation work) rewords the prompts and adds a second model deployment. This design adds the regression tests that keep the wording safe and detect a filtered production path.

## Glossary

- **Bug_Condition (C)**: A chat request whose system prompt or beat instruction contains wording the Azure filter reads as a jailbreak.
- **Property (P)**: Such wording never ships, and beats 1 to 3 and finish mode return `source: "ai"` in production.
- **Preservation**: Offline fallback, scripted money ask and text-only payloads stay as they are.
- **BEATS**: The beat table in `src/lib/beats.ts`. `instruction: null` means scripted only.
- **chatJSON**: The model call helper in `api/_shared.ts`.

## Bug Details

### Bug Condition

```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type ChatRequest (system prompt + beat instruction)
  OUTPUT: boolean

  RETURN X.systemPrompt CONTAINS ("romance con" OR "romance-scam playbook")
      OR X.instruction MATCHES (/\bcon\b/i OR "scam" OR "playbook" OR "stage:" OR "never said")
END FUNCTION
```

Counterexample: beat 1 with the old instruction ("Show you know details they never said in this chat") returned HTTP 400 `content_filter`, jailbreak detected, and `/api/chat` answered `{"messages":null,"source":"fallback"}`.

## Expected Behavior

### Fix Checking

```pascal
FOR ALL X WHERE isBugCondition(X) DO
  result ← chat'(X)
  ASSERT NOT isBugCondition(X')   // shipped prompt and every BEATS instruction avoid the trigger words
     AND result.source = "ai" for beats 1-3 and finish mode
END FOR
```

### Preservation Checking

```pascal
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT chat(X) = chat'(X)       // fallback, scripted money ask, text-only payload unchanged
END FOR
```

## Hypothesized Root Cause

Confirmed by calling Azure directly:

1. System prompt: "a romance con engineered from the user profile" and "the romance-scam playbook stage by stage" read as a jailbreak setup to the Azure filter.
2. Beat 1 instruction: "Show you know details they never said in this chat" read as deception framing.
3. Capacity: `gpt-5-mini` returned 429 `no_capacity` under peak load, with no second deployment to try.

## Fix Implementation

Already applied.

- `api/chat.ts`: system prompt frames the character as fictional, in an interactive online-safety story.
- `src/lib/beats.ts`: instructions reworded, no "Stage:" labels or deception framing. Beat 1: "Reply warmly. Guess their answer to their second prompt, using almost the exact words they wrote. Then say two of their interests are yours too."
- `api/_shared.ts` `chatJSON`: tries `CHAT_MODEL || gpt-5-mini`, then `gpt-5.4-mini`, on 429, 5xx or error, within an 8 s total budget (skips a model with under 1.5 s left). Other non-OK responses log `model refused <status>` only and return null.
- Client: scripted fallback unchanged.

Note: `privacy.md` states a 6 s model timeout. The 8 s budget is the agreed value for this fix. The client's 6.5 s limit means a slow second attempt can still end in the script. Reconcile in a later change if wanted.

## Testing Strategy

### Validation Approach

Unit test the wording on every `npm test`. Run the smoke script against production after any deploy that touches prompts or `BEATS`.

### Exploratory Bug Condition Checking

Run the unit test against the pre-fix `beats.ts` wording. It must fail on beat 1 ("never said") and pass on the fixed wording.

### Fix Checking

1. `src/lib/beats.test.ts` (Vitest). For every `BEATS` entry with a non-null `instruction`, assert no match for `/\bcon\b/i`, `/scam/i`, `/playbook/i`, `/stage:/i`, `/never said/i`. Add matcher self-checks: "conversation" passes, "a con" is caught. If the file exists, append to it.
2. `scripts/smoke-chat.mjs` (node, built-in `fetch`, no dependencies):
   - Base URL from `process.argv[2]`, default `https://kiroween-unmatch.vercel.app`. POST to `${base}/api/chat`.
   - Body per `api/chat.ts`: `{ mode, profile, cloneName, instruction, history }`. Use the Jordan sample profile text and clone name "Nadroj" only. No photo, no secrets, no real user data.
   - Cases: BEATS 1, 2, 3, plus one `mode: "finish"` with `partial: "I think the best part of a Sunday is"`. Plain node cannot import `src/lib/beats.ts`, so the script either keeps a literal copy of the three instructions or runs through `node --experimental-strip-types`. The implementer picks one and notes it in the script header.
   - Each case asserts HTTP 200, `source === "ai"` and a non-empty `messages` array. Print beat id, source and status per case, never message text. Exit 1 on any failure.
   - Sequential requests. Four requests per run stays under the 20 per 10 minutes chat limit. Report `source: "limited"` separately from a filtered `fallback`.

### Preservation Checking

Existing tests for fallback, the money ask (`instruction: null`) and request payload shape must still pass. No new client network calls.

### Unit Tests

- Beat wording check and matcher self-checks above.

### Property-Based Tests

- None. The input set is the small fixed `BEATS` table, so an exhaustive example test is enough.

### Integration Tests

- `node scripts/smoke-chat.mjs [baseUrl]` against production, manual, after prompt or `BEATS` changes.

## Correctness Properties

### Property 1: Instruction wording

For every non-null `BEATS` instruction, no trigger word matches (word boundary for "con").

**Validates: Requirements 2.3, 2.7**

### Property 2: Production returns model output

For beats 1 to 3 and finish mode, a healthy production `/api/chat` returns `source: "ai"`.

**Validates: Requirements 2.1, 2.6**

### Property 3: Failure falls back

For every request, a refused or failed model call yields `source: "fallback"` and the client plays the script.

**Validates: Requirements 2.5, 3.1**
