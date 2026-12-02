# Draft: We built a twin that writes like you, then asked our friends to spot it

*Written as part of the Kiroween 2026 hackathon. This is a draft for the team to rewrite in their own voice before publishing.*

Live app: https://kiroween-doppel.vercel.app · Code: https://github.com/thExplorers42/doppel

## The problem

Every AI reply tool we tried wrote like a customer support agent. "Sounds great! Let me know if there's anything else I can help with." Our friends noticed at once.

What makes a message yours is small and specific. Do you capitalise? How do you spell your laugh: "haha", "lol", "hahahah"? Which emoji do you lean on? Which phrase starts half your texts? Doppel learns those habits from your own messages and drafts replies that keep them. It is for people who owe a lot of replies and still want to sound like themselves: people answering everything at midnight, non-native writers who already have a voice in English, people with RSI or low-energy days.

Then we needed a way to check that it works. The honest test turned out to be the scary part of the app. We call it "Who's real?". A friend asks a question, and you and your twin both answer, hidden. The friend has to guess which answer is you.

*Screenshot: the landing round, two answers to "what's your hottest take", one by Mara and one by her twin.*

## The chimera

Our category was Frankenstein: stitch technologies together and make the stitches visible. Doppel has seven organs, and each one is a single technology:

- **Memory:** text-embedding-3-small, stored as 256-dimension int8 vectors in your browser.
- **Ear:** gpt-4o-transcribe-diarize, for voice notes. You pick which speaker is you.
- **Tongue:** a deterministic stylometry profile with 22 features, and a "how much like me" score.
- **Mouth:** gpt-5.4-mini, writing from your profile plus the past messages Memory pulls up.
- **Voice box:** gpt-4o-mini-tts with stock voices only. It refuses to clone yours.
- **Heart:** Neon Postgres with polling, for the game rooms.
- **Gut:** a WhatsApp export parser and a small zip reader, running in the browser.

The app draws them as an engraved anatomical plate, and each organ lights up while it works. Frankenstein is from 1818 and the doppelganger is a 19th-century fear, so the whole app is printed in that century's media. You are the sepia sitter in a spirit photograph. Your twin is the faint cyanotype double standing behind you, and it steps closer as a "replacement meter" climbs.

*Screenshot: the anatomical plate with the seven numbered organs.*

## How Kiro shaped the build

We used Kiro CLI with specs, steering, hooks, a custom agent, skills and a small power. A few moments stood out.

**Spec mode read our code and argued with our assumptions.** We gave Kiro a hand-written draft of the "Who's real?" spec and told it the code was the source of truth. It came back with nine EARS requirements and a design with a sequence diagram. It also corrected us:

- the round limit is 50, not 10;
- the twin answers when the host answers, not when the question arrives.

It listed open issues it found in the code. One of them was that our practice friend's guesses counted toward the real replacement meter, which made the escalation feel unearned. We fixed it.

**Other organ specs found real bugs.**

- The voice-ingest spec noticed that the sample voice note let a user add Mara's lines to their own twin. That breaks our "own writing only" rule.
- The memory spec found that one corrupt stored vector would make drafting fail with nothing on screen.
- The style-profile spec noticed that the chat import only listed the first eight senders. Someone in a big group chat could not pick themselves.

All three are fixed now.

**A bugfix spec, written test first.** QA found that the offline stand-in treated every game question like an invitation. "What did you have for dinner?" got "yes i'm in, what time?". We asked Kiro for a bugfix spec, and it used Kiro's format for one:

- current behaviour;
- expected behaviour, as SHALL statements;
- unchanged behaviour, as SHALL CONTINUE TO statements.

Then Kiro executed it. It wrote the failing tests first, confirmed that they failed, and added an "open question" intent that only fires at the start of a message, so "we're at the pub, where are you" stays an invitation. It recorded a baseline of the old output so the preservation tests could prove that nothing else changed.

**Steering that changed the output.** Our steering bans em dashes in UI copy, keeps the twin's accent colour for the twin alone, and requires a label on anything the twin writes for others. The steering did not stop everything. When Kiro built the haunt-tier toggle, it still used the twin's accent for a selected state, which the steering forbids, and we corrected it by hand. That correction, and the others from this build, are now written into the design-system steering as "learned taste" rules with their reasons.

**Hooks that run the boring checks.** A save on the style profile, the game state machine or the seed data regenerates Mara's profile fixture and runs the tests. That makes it obvious when a tweak to the likeness score changes every number in the app. Other hooks lint UI copy against the tone steering and check API routes for logged message content.

*Screenshot: a `kiro-cli --mode spec` run, and `.kiro/specs/fallback-question-answers/bugfix.md`.*

## What surprised us

- **The meter lied before the game told the truth.** Early on, every short draft scored 100% "like you". We recalibrated it so that:
  - a person's own messages average in the 80s;
  - formal text scores under 40;
  - copies of your own lines are never returned as drafts;
  - nothing ever scores 100.
- **Hedging gives the machine away.** Our first twin dodged every personal question with "probably something stupid tbh". A tester won every round by picking the more specific answer. The twin now commits to concrete answers drawn from your own topics. It also gets a length hint from your answer, never its content.
- **Privacy is a design constraint.** The twin lives in your browser. The server gets a small brief per request and forgets it. A game room keeps one for at most 24 hours, and one tap deletes everything.

## What we learned

Voice is mostly small habits. Twenty-two features and a dozen retrieved examples get a general model most of the way to "that sounds like her". And the most honest evaluation of a voice model is a friend who knows you, so in our app the scary part of the game also measures the model.

## Try it

Open the link and pick one of the two answers on the first screen. Then build your own twin, open a room, and send the link to someone who knows how you text.

#KiroweenHackathon26
