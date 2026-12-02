# Doppel: demo video script (2:50)

Format: screen recording of the live app (https://kiroween-doppel.vercel.app) on a phone and a laptop, plus a terminal and an editor for Kiro. No copyrighted music. On-screen text is short, set in the app's bold sans, top left.

Start state: the laptop browser already has a twin built ("Jo", about 200 messages), so the recording opens on the product working, not a setup screen. The phone is a clean browser, like a friend opening the link cold.

| Time | Picture | Voice-over | On-screen text |
|---|---|---|---|
| 0:00 | Landing on the laptop. Sam asked Alex "what's your go-to karaoke song". Two answers. The cursor picks the bottom one. It turns blue: "You picked the twin." | "One of these is Alex. One is a twin that learned to text like him." | `ONE IS THE TWIN` |
| 0:08 | Tap "Get it back: 5 more rounds". Round 1 of "Spot the real Alex". Pick wrong again. Alex's party photo: the see-through double develops behind him. Clay ghost sticker. "A 91% match for how Alex texts was close enough." | "Doppel is a party game. It learns how you text, and your friends try to catch it." | `SPOT THE REAL ALEX` |
| 0:25 | Skip to the final score: "The twin fooled you 3 of 5." Tap "Send my score". | "Most people lose to Alex's twin. Now make one of you." | `FOOLED 3 OF 5` |
| 0:35 | Build my twin. Paste ten lines. The voiceprint rosette draws itself and changes with each Add. Switch to "WhatsApp chat", pick the export file, "Which one is you?", tap the name. Count jumps to 214. | "Paste texts you sent, or drop in a WhatsApp export. It keeps only your lines. Every texter leaves a print." | `YOUR VOICEPRINT` |
| 0:55 | Your twin: "Jo's twin is ready." Facts: 8.2 words, 94% lowercase, laughs "hahaha". Type "Dear Sir, I am writing to confirm" in the test box: 31%, "Nobody would believe that's you." Type "ok but genuinely": 88%. | "It learns the small stuff. Lowercase, full stops, how you laugh. And it knows when something isn't you." | `WOULD IT PASS AS YOU?` |
| 1:15 | Play with friends. Open a room. "Send it to the group chat." Tap share. Cut to the phone: the link arrives in a group chat. | "Open a room and drop the link in the group chat." | `ROOM 7KQ2` |
| 1:25 | Phone: "Is it really Jo?" Type a name, "Ana", and a question: "what did you have for dinner last night". Ask. Laptop: the question appears. Type the real answer. "Your twin is answering as you…" | "A friend opens it cold. No account. They ask anything. You answer, and your twin answers at the same time. It never sees what you wrote." | `BOTH ANSWER` |
| 1:45 | Phone: A and B. Ana taps "This is Jo" on the twin's answer. Reveal: "You picked the twin." Style match 84%, forgery match 79%, the two voiceprints overlaid. Laptop shows "Ana picked the twin." | "Then they guess." | `STYLE MATCH · FORGERY MATCH` |
| 2:00 | Phone: tap "Send to the group chat". The share sheet opens with "Jo's twin fooled me." | "And the result goes straight back to the chat, so the next friend has a go." | `NEXT FRIEND` |
| 2:08 | Editor: `.kiro/specs/fallback-concrete-answers/requirements.md`, scroll to requirement 1.1. Cut to `tasks.md` with four ticked boxes. Terminal: the `kiro-cli chat` run, then `npm test` with 80 passing. | "Built with Kiro. With no AI key, the twin used to dodge every question, so the real answer was easy to spot. We wrote a spec. Kiro wrote the failing test first, then topic banks, so the twin commits to an answer." | `KIRO SPEC · 80 TESTS PASS` |
| 2:28 | Editor: `.kiro/hooks/fixtures-and-tests.json`, then a save of `lib/style.ts` and the hook output. Then `.kiro/steering/design-system.md` at the learned-taste rule "Blue means the twin". | "Hooks rerun the style fixture and the tests on every save. Steering keeps the rules, like blue only ever meaning the twin." | `HOOKS · STEERING` |
| 2:40 | Laptop: Your data. "Delete my twin", "Yes, delete everything". "Done." Back to the landing round. | "Rooms close after a day. One tap deletes the rest." | `kiroween-doppel.vercel.app` |

## Shot notes

- Record the phone at 390 x 844, device scale 3. Record the laptop at 1440 wide so the split layout shows.
- Pre-build "Jo" with a real-feeling corpus so the match numbers land in the 70s and 80s.
- Use a deployment with the AI key set, so the twin's answers are model-written. If the cap is hit on the day, the fallback still answers by topic.
- The twin's slot is random per round. Retake the landing beat until the pick lands on the twin.
- Keep the reveal at full speed: the double develops over under a second.
