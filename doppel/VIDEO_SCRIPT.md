# Doppel: demo video script (2:50)

Format: phone-width screen recording of the live app (https://kiroween-doppel.vercel.app), plus a laptop for the multiplayer beat and a terminal for Kiro. No music with a copyright; a low room-tone drone is fine. On-screen text is set in the app's mono label style, top left.

The recording starts with a twin already built ("Vik", about 200 messages fed in), so the first seconds show the product working, not a setup screen.

| Time | Picture | Voice-over | On-screen text |
|---|---|---|---|
| 0:00 | Landing. Two answers to "what's your hottest take". The cursor hovers, picks A. The card develops into a cyanotype print and a plate label lands: THE DOUBLE. "Fooled." | "One of these is Mara. One is a machine that learned to text like her." | `ONE IS THE TWIN` |
| 0:10 | Scroll to the hero and the spirit photograph: a sitter, and a faint double behind them. | "Doppel builds a twin of how you write. Then your friends have to guess which one is real." | `DOPPEL · A WRITING-VOICE TWIN` |
| 0:18 | Feed screen. Drop a WhatsApp export. "Which one is you?" Tap the name. Seal VII, the Gut, lights on the header. | "You feed it your own messages. A chat export, pasted text..." | `GUT · chat parser` |
| 0:28 | Voice note tab. Sample voice note. Seal II, the Ear, lights. Two speakers appear. "Speaker A is me." | "...or a voice note. It hears both people and you pick your voice." | `EAR · gpt-4o-transcribe-diarize` |
| 0:38 | Build. MEMORY counts "embedding 120 of 200". Anatomy opens: the spirit photograph, then the engraved plate with seven numbered organs joined by a stitched seam; below it the hatched length histogram, the laugh "hahahah", emoji 🫠. | "Then it takes you apart. Length, casing, how you laugh, the words you lean on." | `TONGUE · 22 style features` |
| 0:55 | Tongue test: type "Dear Sir, I am writing to confirm" → 31%. Type "ok but genuinely" → 88%. | "It can tell when something isn't you." | `LIKENESS · deterministic` |
| 1:05 | Draft. Paste "are you coming saturday?". Three drafts, meters 86, 91, 74. Open "Memory pulled 14 things you actually said". Tap Read aloud. | "Paste a message, get three replies in your voice. Each one is built from things you actually said. It can read them aloud in a stock voice. It will never clone yours." | `MOUTH · gpt-5.4-mini` / `VOICE BOX · stock voice` |
| 1:25 | Copy. Show clipboard text with the label "drafted with my Doppel". | "Anything it writes for others is labelled." | `LABELLED WHEN SHARED` |
| 1:32 | Inbox. Day 1: ask for a draft. Next: it suggested one, unasked. Next: it starts typing while Priya's message is still arriving. Next: "sending in 3", it sends itself. | "Then it gets eager. It suggests. It starts typing before you finish reading. Then it stops waiting for you." | `DAY 1 · IT DRAFTS` → `IT SUGGESTS` → `IT PRE-TYPES` → `IT SENDS` |
| 1:52 | Inbox summary: "your twin is more you than you are". Header readout climbs: REPLACED 58%. Cut to Anatomy: the double in the photograph has stepped closer. | "Its replies score as more like you than yours do." | `REPLACEMENT METER` |
| 2:00 | Laptop and phone side by side. Laptop opens a room, shares the link. Phone (friend) asks "what did you have for dinner last night". Both NRV organs light. Laptop types the human answer. Phone shows A and B. The answers arrive as a double exposure and separate. Friend picks. The twin's card develops into cyanotype. "Ana picked your twin." Scoreboard 3/5. | "The real test is your friends. They ask a question. You and your twin both answer. They guess. This number is how often the people who know you best pick the machine." | `HEART · Neon + polling` / `FOOLED 3 OF 5` |
| 2:25 | Terminal: `kiro-cli chat --mode spec` output; then `.kiro/specs/whos-real-game/tasks.md`; then the hook `fixtures-and-tests.json` firing on a save of `lib/style.ts` with the test run; then `consent-and-labelling.md` steering. | "Built with Kiro: a spec per organ, steering that encodes the consent and labelling rules, and hooks that regenerate the style fixtures and run the game's state machine tests on every save." | `BUILT WITH KIRO · specs · steering · hooks` |
| 2:42 | Settings: "Delete my twin and all data". Tap. "Gone." Back to the landing hero. | "One tap and it's gone. Your twin lives in your browser, not on a server." | `kiroween-doppel.vercel.app` |

## Shot notes

- Record at 390 x 844 with device scale 3 for crisp text. Hide the cursor except on the landing pick. Keep the haunt tier on "full" so the double exposure separates on camera.
- Pre-build "Vik" with a real-feeling corpus so the meters land in the 80s and 90s, not 100.
- For the inbox beat, let one message auto-send on camera; it is the scare.
- Keep cuts on the organ seals and the plate lighting up: it is the visible stitching the Frankenstein category asks for.
