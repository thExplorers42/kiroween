# We built a romance scammer out of a dating profile, so you can see it coming

*Written as part of the Kiroween 2026 hackathon. Draft for the team to rewrite in their own voice.*

## The problem
Romance scams don't start with a request for money. They start with someone who feels like the perfect match. In 2025, Americans reported $929 million lost to confidence and romance fraud (FBI IC3), and people over 60 lost more to internet crime than any other age group. The "perfect match" is usually built from things the victim posted: their prompts, their town, their Sunday routine, their dog's name.

Telling people "don't overshare" doesn't work, because nobody sees their own profile as raw material. So we built Unmatch, a dating app that shows you.

## What Unmatch does
It looks like an ordinary, polished dating app. You swipe. Your top pick is 98% compatible and less than a kilometre away. It has your answers word for word, and a face that is a stranger's blended slightly toward yours, because people trust faces that resemble their own. In the chat it quotes you, starts typing before you do, and works through the romance-scam playbook: mirroring, love-bombing, moving you off the app, an emergency, a request for gift cards.

Then it tells you: it's you. You see the con artist's evidence wall, with red string from each of your details to the line it fed. You get a Clone Report with one-tap fixes, and a "Check a match" tool for real conversations.

*Screenshot: the top pick card. Screenshot: the evidence wall with one string lit.*

## How Kiro shaped it

**Specs caught us being wrong.** We gave Kiro CLI a one-paragraph brief for the evidence wall and ran it in spec mode. While writing the requirements, it used the fetch MCP server to read the research we cited. It found that one of our links was dead. It found that a 2005 paper said the opposite of what we had written: facial resemblance makes faces *less* attractive for short-term relationships, while still making them more trustworthy. And it found no source at all for our line about scammers using written scripts, so it replaced that with a narrower, sourced claim. Two of our three claims were wrong, and the spec caught both before the copy shipped.

*Screenshot: the requirements.md excerpt with the EARS criteria and the citation note.*

**Steering kept the copy honest.** The steering file `red-flags.md` is the single source of truth for ten scam categories: ids, names, weights and "what to do" text. When Kiro built the Check a match screen from its spec, it used that wording exactly, refused AI findings outside the list, and never told a user that someone "is a scammer". That last rule comes from `design-tone.md`.

**Hooks ran on every save.** A copy-tone hook checks every new UI string against the tone and accuracy rules. A privacy hook checks that photos and pasted messages never leave the device without consent. During one build the copy hook made Kiro cut a sentence that repeated its own heading and raise small buttons to 48px. The privacy hook confirmed that the only network call was the opt-in, redacted second opinion.

**A real bug got a real bugfix spec.** In production, one chat reply always fell back to our offline script. We called Azure directly and found its jailbreak filter was blocking the request, because our system prompt described the character as "a romance con". We reframed the prompt as a character in an online-safety story, then had Kiro write a bugfix spec with the root cause, the behaviour that must not change, and a regression test that fails if those words return to the prompts.

**We turned the engine into a Kiro power.** The red-flag engine is useful beyond our app, so we packaged it as `romance-scam-check`: an MCP server with a `check_messages` tool and a skill that walks any team through adding "Check a match" to their messaging app.

## What we learned
- Write the spec first when the copy makes claims. Kiro is a good fact-checker if you give it a fetch tool and a rule that every figure needs a source.
- Hooks are most useful when they encode product rules, like "never accuse" or "photos never leave the device", rather than generic linting.
- Safety filters can't tell a scam-awareness app from a scam. Write prompts that describe what the experience is for.

Try it: https://kiroween-unmatch.vercel.app · Code: https://github.com/thExplorers42/unmatch
