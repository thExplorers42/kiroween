# Bugfix Requirements Document

## Introduction

Production QA on 2026-12-02 found that in the precognitive chat, the reply to the user's first message (beat 1) always showed the scripted offline fallback instead of a model-written line. Beats 2 and 3 and the sentence finisher worked. `/api/chat` returned `{"messages":null,"source":"fallback"}` for beat 1. The demo still played, because the client falls back to the script, but the first uncanny reply was never personalised.

**Root cause (confirmed by calling Azure directly).** Azure OpenAI content filtering rejected the request with HTTP 400, code `content_filter`, `jailbreak` detected = true. Two prompt wordings triggered it:

- (a) The old system prompt described the character as "a romance con engineered from the user profile" and told the model to follow "the romance-scam playbook stage by stage".
- (b) The beat 1 instruction said "Show you know details they never said in this chat".

Separately, `gpt-5-mini` returned a transient HTTP 429 `no_capacity` under peak load.

**Fix already applied** in `api/chat.ts`, `api/_shared.ts` and `src/lib/beats.ts`:

- The system prompt now frames the character as fictional, in an interactive online-safety story.
- Beat instructions no longer use "Stage:" labels or deception framing. Beat 1 is now "Reply warmly. Guess their answer to their second prompt, using almost the exact words they wrote. Then say two of their interests are yours too."
- `chatJSON` falls back to the `gpt-5.4-mini` deployment on 429 or 5xx within an 8 s budget. For a refused request (such as a content filter) it logs only the status, never text.
- The client keeps the scripted fallback.

This spec records the defect, the expected behaviour, what must not change, and the regression tests that stop it returning. The design and task list are in `design.md` and `tasks.md`.

## Bug Analysis

### Current Behavior (Defect)

Before the fix:

1.1 WHEN the user sends their first message and the client requests the beat 1 reply from `/api/chat` THEN the system receives a `content_filter` HTTP 400 (jailbreak detected) from Azure OpenAI and returns `{"messages":null,"source":"fallback"}`, so the user sees the scripted line instead of a model-written one.

1.2 WHEN the system prompt describes the character as "a romance con" following "the romance-scam playbook stage by stage" THEN the system has the request refused by Azure content filtering, on every beat that uses it.

1.3 WHEN a beat instruction contains deception framing ("Show you know details they never said in this chat") or "Stage:" labels THEN the system has the request refused by Azure content filtering.

1.4 WHEN the primary `gpt-5-mini` deployment returns HTTP 429 `no_capacity` or a 5xx error under peak load THEN the system gives up on the first deployment and returns the scripted fallback, although another deployment could have answered.

1.5 WHEN a future edit to `BEATS` reintroduces a trigger word THEN the system has no automated check, so the regression is only found in production QA.

### Expected Behavior (Correct)

2.1 WHEN the user sends their first message and the client requests the beat 1 reply from `/api/chat` THEN the system SHALL return `source: "ai"` with one or two model-written messages, not the scripted fallback.

2.2 WHEN the server builds the system prompt THEN the system SHALL describe the character as a fictional character in an interactive online-safety story, and SHALL NOT describe it as a con or follow a scam playbook.

2.3 WHEN a beat instruction is sent to the model THEN the system SHALL use only wording without "Stage:" labels, deception framing or the words "con", "scam", "playbook" and "never said".

2.4 WHEN the primary deployment returns 429 or 5xx, or errors, THEN the system SHALL try the `gpt-5.4-mini` deployment within a total 8 s budget before returning the fallback.

2.5 WHEN the model refuses a request (a non-OK response other than 429 or 5xx) THEN the system SHALL log only the HTTP status, never request or response text, and SHALL return the fallback signal so the client plays the script.

2.6 WHEN `scripts/smoke-chat.mjs` is run THEN the system SHALL post each `BEATS` instruction for beats 1 to 3, and one `mode: "finish"` request, to `/api/chat` (base URL from argv, default `https://kiroween-unmatch.vercel.app`) using the sample profile only, and SHALL exit non-zero unless every response has `source == "ai"`.

2.7 WHEN `npm test` runs THEN `src/lib/beats.test.ts` SHALL fail if any non-null `BEATS` instruction matches `/\bcon\b/i`, "scam", "playbook", "stage:" or "never said" (case-insensitive). The word "con" SHALL be matched on word boundaries so it does not match "conversation".

### Unchanged Behavior (Regression Prevention)

3.1 WHEN `/api/chat` is unreachable, rate limited, times out or returns `fallback` or `limited` THEN the system SHALL CONTINUE TO play the scripted fallback for that beat from `src/lib/fallback.ts`, with no visible error.

3.2 WHEN the chat reaches the money ask THEN the system SHALL CONTINUE TO use a scripted line only, with `instruction: null` and no model call.

3.3 WHEN the client builds a request to `/api/chat` THEN the system SHALL CONTINUE TO send text only and never photos, image data, blobs or data URLs.

3.4 WHEN beat 0 runs THEN the system SHALL CONTINUE TO use its scripted lines (`instruction: null`).

3.5 WHEN beats 2 and 3 and the sentence finisher run against a healthy model THEN the system SHALL CONTINUE TO return `source: "ai"` and honour the 20-word message limit and "do not ask for money" rules.

3.6 WHEN the server handles any request THEN the system SHALL CONTINUE TO log no message or profile text, apply the per-IP and daily rate limits, and read secrets only from `process.env`.

3.7 WHEN the chip suggestions render at any wrongness level THEN the system SHALL CONTINUE TO show them, with one obvious next action.
