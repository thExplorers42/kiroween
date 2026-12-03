---
inclusion: always
---

# Product: Unmatch

Kiroween 2026 entry.

**Pitch:** a dating app where one of your matches slowly becomes you.

Unmatch looks and behaves like a real, polished dating app. Nothing on the landing page or in onboarding hints at the twist beyond a faint unease (a profile face that is never quite one person). No disclaimers, no spoilers, no lectures. The horror comes from imitation and knowledge, never from threats, money or gore.

## How it works (rewritten 3 Dec 2026 after owner feedback)

1. **Profile.** Selfie (camera, upload with crop, or sample photo; camera denied must still work), name, age, optional town, 3 to 5 interests, two prompts. Or log in as the sample profile (Jordan).
2. **Deck.** Six ordinary people plus one uncanny match, placed among them (index 3 to 5). 2 or 3 of the six like you back, decided deterministically per profile (`src/lib/matching.ts`). A like that is not mutual is silent. Passed people can come back ("See people you passed").
3. **Matches and chats.** Every match has its own thread, unread dot and "..." menu with Unmatch. Some people message first. Anything typed gets an answer: the model when a key is set, otherwise the intent-based reply engine (`src/lib/replies.ts`) in that person's voice (`src/data/voices.ts`). Suggested replies are only a nudge.
4. **The uncanny match: it wants nothing, it becomes you.** Closeness 0 to 5 rises with conversation and with each unmatch (`src/lib/arc.ts`, spec `.kiro/specs/open-ended-clone/`): echo, knowing (replies stamped before yours, finishing your sentence), closer, borrowing (lives your routine; your own photo turns mirrored), crossing over (messages one of your matches as you), swap (answers as you, rewrites a profile answer, your own profile appears in the deck). Unmatching it brings it back later, its name and face a step closer to yours. Nothing ends. The app keeps working however long someone plays.

## Safety tab

An ordinary dating-app safety tool: paste messages from someone, see common warning signs (`src/lib/redflags.ts`, taxonomy in `red-flags.md`), optional AI second opinion. It is not part of the story and is never linked from it.

## Rules every feature must respect

- **Scare me, then make it easy.** Every screen has one obvious next action, even at peak wrongness.
- **Blend, not rewrite.** Keep what works; change what the owner flagged.
- **No disclaimers or spoilers** in the landing, onboarding or chats. Plain privacy facts live on the Profile tab only.
- **Nobody asks for anything.** No persona or clone line asks for money, gifts, contact details, secrecy or a move to another app (tests enforce it).
- **The photo never leaves the device.** Nothing is persisted; a reload starts fresh.
- **Works offline.** No key, rate limited or timed out: deterministic replies that still answer what was asked.
- **Mobile first.** Designed at 390px; on desktop the app sits in a phone frame with a side panel.

## Sample profile (default login)

- Jordan, 31, physiotherapist, Portland, OR. Prompts: "My Sunday ritual", "The way to win me over", "I'm weirdly attached to". Interests: trail running, film photography, ramen, board games, bouldering.
- The uncanny match starts as **Nadroj**, then Jordyn, then Jordan.

## Out of scope

Real accounts, real people, storing anything server side, analytics on photos.
