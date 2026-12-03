# We rebuilt our hackathon app in a day, and Kiro wrote the specs for it

*Written as part of the Kiroween 2026 hackathon. Draft for the team to rewrite in their own voice.*

## What Unmatch is
Unmatch is a dating app where one of your matches slowly becomes you. You make a profile, swipe, match with a few people and chat with them. One match in the deck is your top pick: your name backwards, less than a kilometre away, and a stranger's face blended toward yours on your device. The more you talk to it, the more it becomes you. It stamps replies before your messages. It describes your Sunday as its own. It messages Lena, one of your other matches, as you, and Lena answers. If you unmatch it, it comes back a few cards later as Jordyn, then Jordan. There is no ending.

*Screenshot: the landing card with the drifting face. Screenshot: Lena's thread with a message Jordan never sent.*

## The version we threw away
Our first version was a romance-scam lesson. The uncanny match ran a scripted con: mirroring, love-bombing, a move to WhatsApp, an emergency, a gift card ask. Then a reveal screen, a report of what a scammer could copy from your profile, and a backstage view of how the con was built.

On 3 December our owner played it and gave us a list:
- Too many disclaimers on the homepage, and the twist was spoiled before you started.
- The selfie collage overlapped the text, and the strip-by-strip face reveal felt silly.
- Only the planted match ever matched you, so it felt forced.
- Chat only worked if you tapped the suggested replies.
- The story ran on rails to one ending with a disclaimer.
- He was not sure about the educational, payments-scam angle. He wanted something general and open-ended.

He was right on every point. We had built a lesson and dressed it as an app. We decided to make it a real dating app first, and let the horror come from one match that never stops getting closer.

## Two specs before any code
We split the rebuild into two features and asked Kiro CLI to write both in spec mode, headless, from a short brief each.

**`multi-match-chat`** makes Unmatch behave like a real app. Kiro wrote 16 requirements in EARS form, a design with TypeScript types and a mermaid sequence diagram, 14 fast-check properties and 13 task groups. One requirement, as written:

> WHEN the user likes a Persona that does not match, THE Discover_Screen SHALL advance to the next card with no message, as real dating apps do.

The useful part was what Kiro found while reading our steering files. It reported four places where they no longer matched the code. The steering mentioned a `src/lib/fallback.ts` that did not exist. It described a `useReducer` store when the app used `useState`. It gave an API response shape the endpoint did not return. And the old "wrongness" ladder keyed off deck positions that would break once the uncanny match moved to the middle of the deck. Kiro wrote the spec against the real code and listed each gap for us.

**`open-ended-clone`** replaces the scam script. The match wants nothing. A closeness level from 0 to 5 rises by one for every two messages and by one for each unmatch, and it never falls. Each level has its own requirements, from Echo to Swap. Requirement 1.8 is the one we kept coming back to:

> THE Unmatch_App SHALL keep every feature working at Closeness_Level 5, with no end screen, no counter reaching a maximum and no lock.

Two things Kiro did on its own here. Its first draft marked our four key property tests as optional. It noticed, said so, and made them required: the level never falls, the match never messages someone you unmatched, offline lines stay short and clean, and the match never asks for anything. It also flagged that our privacy rule says "nothing is persisted" while the Effects setting is saved in local storage, and asked us to accept that one exception on purpose.

*Screenshot: `.kiro/specs/open-ended-clone/requirements.md`, Requirement 10, "The Clone returns".*

## Kiro wrote the reply engine
The hardest new piece was "anything typed gets a reply" with no AI key. We gave Kiro the reply-engine tasks from `multi-match-chat`. Our task runs use the custom agent `unmatch-builder`, which can only write to `src`, `api`, `public` and `tests`.

The first run died on a connection reset. The second run finished. Kiro wrote:
- `src/data/voices.ts`: six voices with at least four lines for every intent. Sam is a dry bookseller. Lena is a playful product designer. Arjun is a patient civil engineer. Maya is a nervous-funny data analyst. Theo is a chef who always offers to cook. Rosa is a nurse who asks how your day really was. Every date idea is a public place before 6 pm.
- `src/lib/replies.ts`: a classifier that maps a message to one of 15 intents, such as `weekend`, `date_suggestion` or `is_real`, and a `replyFor` that answers from that person's bank. Every candidate line is checked before use. It must not hit a scam category from our red-flag engine, mention WhatsApp, Telegram or Signal, or repeat a recent line.
- `src/lib/threads.ts`: adding messages, unread state and sorting the Matches list.
- Property tests for all three, 37 new tests in that run.

It ticked 26 tasks and left the store task unticked for us, because the store was being changed in another session. It also removed a few lines of its own that could read as menacing or romantic, such as "watching you". Our privacy hook ran on save and passed both new modules: no network, no storage, no HTML rendering.

*Screenshot: `.kiro/specs/multi-match-chat/tasks.md` with the ticked boxes. Screenshot: a typed question to Theo and his answer, with the network tab showing no request.*

The rest of the rebuild, including the closeness levels in `src/lib/arc.ts`, the store and the screens, was written by Claude Code against Kiro's specs.

## What we learned
- Feedback that hurts is easier to act on when it goes straight into a spec. Writing the requirements first turned "it feels on rails" into a testable rule: level 5 has no end screen.
- Spec mode reads your steering files and your code, and tells you where they disagree. Ours had drifted in four places in two days.
- Run Kiro headless with answers in the prompt. In non-interactive mode it picks the recommended option for its clarifying questions and says so at the end, so we state those choices up front.
- A scoped custom agent made it easy to let Kiro write a whole module while another session worked on the screens.

Try it: https://kiroween-unmatch.vercel.app · Code: https://github.com/thExplorers42/unmatch
