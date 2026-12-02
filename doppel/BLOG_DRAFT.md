# Draft: We built a twin that texts like you, then asked our friends to catch it

*Written as part of the Kiroween 2026 hackathon. This is a draft for the team to rewrite in their own voice before publishing.*

Live app: https://kiroween-doppel.vercel.app · Code: https://github.com/thExplorers42/doppel

## The game

Doppel is a horror party game for group chats. It learns how you text from messages you sent. Then a friend asks you a question. You answer, your twin answers, and the friend has to pick the real you.

We started somewhere else. The first version was a reply-drafting helper with an inbox, an anatomy chart of the twin and a "replacement meter". The game was one screen of many, and the app was hard to explain. So on 3 December we cut everything else. Doppel now makes one promise: a twin that texts like you, and friends who try to catch it.

Why a game? Because it is the honest test. Any app can print "92% like you". Whether your friends pick the twin is a number you can't fake.

*Screenshot: the landing round, Sam asked Alex for a karaoke song, two answers, one is the twin.*

## How it works

What makes a message yours is small. Do you capitalise? How do you spell your laugh: "haha", "lol", "hahahah"? Which emoji do you overuse? Doppel measures 22 of those habits from your own messages. It also draws ten of them as a voiceprint, a guilloche rosette that is the same every time for the same text. Kiro wrote the first version of that module in a single CLI run.

In a room, the twin answers with a language model, given your style numbers, the past messages closest to the question, and the length of your answer. It never sees what you wrote. With no AI key, or when our daily cap is hit, a deterministic fallback answers instead. That fallback turned out to be the most important Kiro story of the build.

*Screenshot: a reveal, with the style match, the forgery match and the two voiceprints.*

## How Kiro shaped the build

We used Kiro CLI with specs, steering, hooks, a custom agent, skills and a small power.

**The offline twin dodged every question.** Late in the build we played on a local copy with no AI key. A friend asked "what did you have for dinner". The host wrote "pasta again lol". The twin wrote "hmm i'd say it changes a lot". Every open question got a hedge: "give me a sec", "let me think", "it depends on the day". People answer questions, so the real answer was always the one that said something. The game was trivial whenever the twin was offline.

We wrote a spec, `.kiro/specs/fallback-concrete-answers`. Requirement 1.1 reads:

> WHEN the intent is `open` AND no own example is reused THEN the first generated draft SHALL name a concrete thing (a food, a film, a place, a time, a person, an object) drawn from a topic bank that matches the question.

Then Kiro executed the four tasks in 2 min 38 s. It wrote the failing test first: no game question may lead with a hedge. Then it added `topicOf()` and topic banks for food, films, music, places, plans, habits, sleep, work, gifts, opinions, names, skills and ratings, plus a catch-all that still commits to an answer. It went past the spec in two places and said so. It split "feelings" into laugh, cry and ruined, because one bank can't answer all three. And it stopped the style pass from putting "no" in front of a concrete answer, which read as a refusal ("no bacon sandwich").

We read every first answer it produced. "What's your go-to karaoke song" now gets "bohemian rhapsody all the parts, i'll do the high bit". One gap was left: free-form questions like "fav film ever" have no "what" or "your", so they still fell through to reply filler. We added an answer mode that treats any game question as open. 80 tests pass.

*Screenshot: `requirements.md` and `tasks.md` of that spec, with all four tasks ticked.*

**An earlier bugfix spec, written test first.** QA had found that the offline twin treated every game question like an invitation. "What did you have for dinner?" got "yes i'm in, what time?". Kiro wrote a bugfix spec in its own format: current behaviour, expected behaviour as SHALL statements, unchanged behaviour as SHALL CONTINUE TO statements. Then it wrote failing tests, confirmed they failed, and added an "open question" intent that only fires at the start of a message, so "we're at the pub, where are you" stays an invitation. It recorded a baseline of the old output so the preservation tests could prove nothing else changed. The concrete-answers spec built on that work.

**Spec mode read our code and argued with our assumptions.** We gave Kiro a hand-written draft of the game spec and told it the code was the source of truth. It came back with nine EARS requirements and a design with a sequence diagram. It also corrected us: the round limit is 50, not 10, and the twin answers when the host answers, not when the question arrives.

**Other specs found real bugs.**

- The voice-ingest spec noticed that the sample voice note let a user add the demo persona's lines to their own twin. That breaks our "own messages only" rule.
- The memory spec found that one corrupt stored vector would make the twin fail with nothing on screen.
- The style-profile spec noticed that the chat import only listed the first eight senders. Someone in a big group chat could not pick themselves.

All three are fixed.

**Hooks that run the boring checks.** A save on the style profile, the game state machine, the fallback or the seed data regenerates the demo twin's style fixture and runs the tests. That makes it obvious when a tweak to the score changes every number in the app. Other hooks lint UI copy against the tone steering, check contrast and motion, and check API routes for logged message content. One hook also caught something stale: during the concrete-answers run, `ui-check` flagged a missing rule for a motion toggle we had removed in the rebuild. The hook was out of date, not the code, and we fixed the hook.

**Steering that changed the output.** Our steering bans em dashes in UI copy and keeps the accent colour for the twin alone. It did not stop everything. In the earlier build, Kiro used the twin's accent for a neutral selected state, which the steering forbids, and we corrected it by hand. That correction and others are written into the design-system steering as "learned taste" rules with their reasons.

*Screenshot: a `kiro-cli` spec run in the terminal.*

## What surprised us

- **Hedging gives the machine away.** It happened twice. First with the model: a tester won every round by picking the more specific answer, so the twin now gets told to commit. Then with the offline fallback, as above.
- **Position gives it away too.** A fair coin can put the twin in slot A five times running. Players read that as a bug. The human answer now never lands in the same slot three times in a row.
- **The score lied before the game told the truth.** Early on, every short line scored 100% "like you". We recalibrated it so a person's own messages average in the 80s, formal text scores low, and nothing scores over 99.

## What we learned

Voice is mostly small habits. Twenty-two features and a dozen of your own messages get a general model most of the way to "that sounds like them". The best test of a voice model is a friend who knows you. And Kiro was most useful when we gave it a narrow spec, a failing test to write first, and a clear list of files it could touch.

## Try it

Open the link and pick one of the two answers on the first screen. Then build your twin, open a room, and send the link to your group chat.

#KiroweenHackathon26
