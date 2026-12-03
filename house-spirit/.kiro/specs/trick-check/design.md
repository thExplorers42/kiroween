# Design Document

## Overview

Trick-check is a small pure module plus thin glue. `lib/guard.ts` decides. A route and a device panel carry the text in and the verdict out. The only thing stored is one event with the verdict and kind. The verdicts never depend on a model, so the feature works offline and without keys.

## Architecture

| Piece | File | Job |
| --- | --- | --- |
| Guard | `lib/guard.ts` | `checkMessage(text)` returns `{ verdict, kind, signals }`. Pure. |
| Check route | `app/api/household/[code]/trick/route.ts` | Validates the body, runs the guard, stores the event. |
| Store | `lib/store.ts` | `addEvent` with kind `trick_checked`. |
| Status | `lib/status.ts` | Counts today's `trick_checked` events of verdict `trick`. |
| Device panel | `components/` (later) | Paste box, share target, voice, verdict card. |
| Dashboard line | `components/` (later) | "N tricks turned away today" and kind labels. |
| Lines | `lib/i18n.ts`, `lib/spirits.ts` | Verdict sentences per language. |

The guard can run on the device too (it imports nothing), so a paste can be judged before any network call. The route exists so the family event is recorded and so the same text rule runs on the server for the voice path.

## Sequence

```mermaid
sequenceDiagram
    autonumber
    participant E as Elder
    participant D as Device (/home)
    participant S as /api/stt (voice only)
    participant R as /api/household/[code]/trick
    participant G as lib/guard.ts
    participant DB as store (events)
    participant F as Family dashboard

    alt Paste
        E->>D: pastes the text
    else Share
        E->>D: shares text to the app (share target)
    else Voice
        E->>D: speaks the message or what happened
        D->>S: audio clip (not stored)
        S-->>D: transcript (not stored)
    end
    D->>R: POST { text, via } (body under 16 KB)
    R->>G: checkMessage(text)
    G-->>R: { verdict, kind, signals }
    alt verdict is trick or careful
        R->>DB: addEvent trick_checked { verdict, kind, via }
    else verdict is safe
        R-->>R: store nothing
    end
    R-->>D: { verdict, kind, signals }
    D-->>E: flare under 1 s if trick, then calm sentence and next step
    F->>DB: GET state
    DB-->>F: "1 trick turned away", label from TRICK_KIND_LABEL
```

## Guard design

### Normalising

Lowercase, strip Latin accents, drop the Devanagari nukta and joiners, turn chandrabindu into anusvara, turn Devanagari digits into ASCII, and collapse spaces. Patterns are written against that normal form. Latin patterns use letter and digit edges. Devanagari patterns use a leading edge only because suffixes vary.

### Signals

Each signal is a regular expression over the normal form, in English, Hindi, Hinglish and Spanish. `asks_code` is the only signal built from a window: a request verb within 40 characters of a code word, in either order and inside one sentence, or an "asked for" word within 30 characters. Before that test the guard removes negations ("do not share", "never ask", "share na karein", "no lo comparta", "नहीं मांगता") and shared household secrets (wifi password). `contains_code` needs a code word and a 4 to 8 digit number.

`new_number` is set by an explicit "new number" phrase, or by "it's me" or "abuela soy yo" together with money. A bare "it's me" is not a signal.

### Rules and order

The first matching rule wins.

| Order | Rule | Condition | Result |
| --- | --- | --- | --- |
| 1 | R1, R9 | `asks_code` | trick, `asks_code` |
| 2 | R2 | `remote_app` | trick, `remote_access` |
| 3 | R7 | `contains_code` and every signal is one of `contains_code`, `bank`, `urgency`, `money` | careful, kind null |
| 4 | R6 | `authority` and (`threat` or `money`) | trick, `impersonation` |
| 5 | R5 | `money` and (`new_number`, "it's me", or accident or arrest words) | trick, `family_emergency` |
| 6 | R4 | `prize` and (`money` or `link`) | trick, `prize` |
| 7 | R3 | `bank` and (`link` or `urgency` or `threat`) | trick, `bank_kyc` |
| 8 | R8.5 | `money`, `link` and (`urgency`, `threat` or `delivery`), or a gift card, Western Union or crypto demand | trick, `payment` |
| 9 | R8.6 | `link`, `urgency`, `threat` | trick, `link` |
| 10 | R8 | `link` | careful, `link` |
| 11 | R8 | `urgency`, `prize`, `secrecy` or `new_number` | careful, `other` |
| 12 | R7 | `contains_code` | careful, null |
| 13 | R8.4 | none | safe, null |

Impersonation sits above the bank rule because "CBI case on your account" is a government threat first. The one-time-code rule sits above the bank rule because a real bank SMS names the bank.

### Accepted trade-offs

- "Account blocked" alone is a trick, because the words count as both bank and threat.
- "My son had an accident, the bill is Rs 5000" from a real relative is flagged. The family hears about it and can call her.
- Messages with several weak signals but no rule are `careful`, not `trick`.

## Data model

New event kind, added to `EventKind` in `lib/types.ts` and to the privacy steering table before any route stores it:

| kind | data |
| --- | --- |
| `trick_checked` | `{ verdict: "trick" \| "careful", kind: TrickKind \| null, via: "paste" \| "share" \| "voice" }` |

Why it is safe: it holds three enum values. The text, the transcript and the matched words are never part of it.

Status adds `tricksToday: { count: number, kinds: TrickKind[] }`, computed in `lib/status.ts` from events of the household's local day. No new table, no new column.

## Error handling

- Bad body (not JSON, no `text`, `text` not a string, over 2,000 characters, `via` not one of three values): `400 { error }`.
- Unknown household code: `404`.
- The guard never throws. Non-string input returns `safe`.
- If the event write fails, the route still returns the verdict. The elder never hears an error.
- The guard has no network dependency, so there is no fallback path to maintain. The optional model rephrase falls back to the canned line in `lib/i18n.ts`.
- Logs carry route name, status and latency only. The body is never logged.

## Testing strategy

- `tests/guard.test.ts`, `node:test`, run by `npm test`. Test names carry the requirement number (`R1 ...`).
- At least 40 cases across English, Hindi, Hinglish and Spanish: each of rules 1 to 6 in every language that can say it, plus the false-positive guards: a legitimate OTP SMS in five languages, a bank balance alert without a link, "Call me when free", a wifi password request, and a bank warning that says it never asks for an OTP.
- Shape tests: stable signal order without duplicates, a label for every kind, non-string input.
- Later: route tests for 400, 404 and for the stored event holding no text (`tests/trick-routes.test.ts`), and a status test for `tricksToday`.
- Walk the deployed demo with the Playwright MCP server: paste a fake KYC text, see the flare and the family line.
