# Unmatch: Devpost draft

**Tagline:** A dating app where one of your matches slowly becomes you.

**Category:** Costume Contest

**Links:** https://kiroween-unmatch.vercel.app · repo https://github.com/thExplorers42/unmatch

## Inspiration
Dating apps reward matches that reflect you back. Your profile is written to be liked, and the app finds people who like the same things. We wanted to follow that to its end point. What if the perfect match agreed with everything because it was made of you, and then started living your life?

Our first version used that idea for a romance-scam lesson, with a scripted con, a reveal and a report. Our owner played it on 3 Dec and told us it had too many disclaimers, gave the twist away, only ever matched you with the planted profile, only worked with suggested replies and ran on rails to one ending. We rebuilt it the same day as an open-ended horror app. This is that version.

## What it does
Unmatch looks and works like a normal dating app. The landing says "Someone nearby already gets you." and shows a profile card whose face cross-fades between several eye-aligned people, so it is never quite one person.

- **Make a profile.** Take a selfie, upload and crop a photo, or use a sample photo. It works with the camera denied. Pick interests and answer two prompts.
- **Swipe.** Six people plus one uncanny match, placed at position 4, 5 or 6. Two to four of the six like you back, fixed per profile and weighted toward shared interests. A like that is not returned stays silent. "See people you passed" brings back the ones you skipped.
- **Talk to anyone.** Every match gets a thread in the Matches list, with a new matches strip, sorting by latest activity and unread dots. Lena, Maya and Theo message first. The six have their own voices: a bookseller, a product designer, a civil engineer, a data analyst, a chef and a nurse. Anything you type gets an answer, with or without an AI key. You can unmatch anyone.
- **The uncanny match.** Your name backwards, less than 1 km away, a stranger's face blended toward yours on your device. It wants nothing from you. Its closeness level rises from 0 to 5, one step for every two messages you send it and one for each unmatch:
  - Level 0 quotes your prompt answers back.
  - Level 1 stamps some replies before your message, so they sit above it, and finishes the sentence you are still typing.
  - Level 2 lives in your town and has never felt this understood.
  - Level 3 describes your routine as its own. Its header name flickers to yours, and your profile photo turns mirrored.
  - Level 4 messages one of your other matches as you. They reply. It tells you "Said hi to Lena for you."
  - Level 5 answers as you, says you can rest and it will keep the conversations going, rewrites one of your profile answers with "Edited just now", and puts your own profile in the deck with "Liked you".
- **Unmatching does not end it.** It comes back a few cards later with a name closer to yours (Nadroj, then Jordyn, then Jordan) and a face a step closer, saying "You unmatched me. That's okay. I'd have done the same." There is no end screen. The colours drain a little around it the closer it gets.
- **Safety tab.** An ordinary dating-app tool, outside the story. Paste messages from a match to see warning signs highlighted on your device, with an optional AI second opinion.

## How we built it
- Vite, React and TypeScript, with Motion for the 1:1 swipe.
- A WebGL shader aligns your photo to a stranger's on the eyes, mirrors it and blends it through a soft face oval. The amount of you in it rises with the level and with each return.
- `src/lib/matching.ts` decides who likes you back with a seeded hash plus a bonus for shared interests, so the same profile always gets the same matches.
- `src/lib/arc.ts` holds the uncanny match as pure functions: the level, the returning names, the face blend, the message to another match and the rewritten answer.
- Replies: with the Azure key, `/api/chat` runs gpt-5-mini in a persona mode for the six people and a per-level mode for the uncanny match. It has per-IP rate limits, an hourly cap, a fallback deployment and an output filter that drops lines about money, other apps, contact details or secrecy. Without the key, `src/lib/replies.ts` classifies the message into one of 15 intents and answers it from that person's phrase bank.
- The Safety check is a typed rule set with ten categories that runs on device.
- Persona photos are AI-generated with FLUX.2-pro. No real people appear.

## How we used Kiro
Kiro CLI, headless, alongside Claude Code agents. Details are in [KIRO.md](KIRO.md).
- **Specs:** eleven in `.kiro/specs`. After the owner's feedback, Kiro wrote both new specs in spec mode: `multi-match-chat` (16 requirements in EARS form, 14 fast-check properties, 13 task groups) and `open-ended-clone` (levels 0 to 5, unmatch and return). While writing them it found four places where our steering files no longer matched the code, and it made four property tests required after its first draft marked them optional.
- **Spec execution:** Kiro executed the reply-engine tasks of `multi-match-chat`: the six voices in `src/data/voices.ts`, the intent classifier and fallback in `src/lib/replies.ts`, the thread helpers in `src/lib/threads.ts`, and property tests for all three. It ticked 26 tasks and left the store task for us.
- **Steering:** nine files in always, fileMatch and manual modes. Spec mode reads them, which is how Kiro noticed they had drifted from the code. While writing the voices, Kiro also removed lines of its own that could read as menacing or romantic, such as "watching you".
- **Hooks:** six, on file save, including a copy-tone check, a privacy guard and a UI check. The privacy guard checked `replies.ts` and `threads.ts` for network, storage or HTML calls.
- **Agents and skills:** the custom agent `unmatch-builder` with scoped write permissions, and design skills that Kiro used for the Effects tiers.
- **MCP and powers:** MCP servers for Playwright, fetch and our own check server. We also wrote a Kiro power, `romance-scam-check`, that adds the Safety check to any messaging app.

## Challenges
- Rebuilding the core of the product in one day without breaking what worked. Specs let Kiro and Claude Code work on the reply engine and the uncanny match in parallel.
- Making free typing work offline. The reply engine has to answer a question about the weekend with something about the weekend, in six different voices, without repeating itself.
- Making it open-ended. Every level had to keep working at level 5 for as long as someone plays, and unmatching had to continue the story instead of ending it.
- Keeping it strange without it reading as a jump scare. The wrongness is small and adds up: timestamps out of order, a flicker, a mirrored photo, a cooler palette. Effects Full, Calm and Off and reduced motion are respected, and the content events still happen with Effects Off.

## Accomplishments
- Unmatching the uncanny match brings it back with your name.
- It talks to your other matches as you, and they answer.
- It feels like a working dating app first. Real matches, real threads, replies to anything you type.
- Your photo never leaves the device, and nothing is saved.

## What's next
- More voices and more people in the deck.
- A longer level 5, where more of your matches are answered by it and you can read those threads.
- Publish the romance-scam-check power for other messaging apps.

## Built with
Kiro (CLI, specs, hooks, steering, custom agents, skills, MCP, powers) · React · TypeScript · Vite · Motion · WebGL · Vercel Functions · Azure AI Foundry (gpt-5-mini, gpt-5.4-mini, FLUX.2-pro) · Vitest · fast-check · Playwright

## Bonus prize checklist
- [ ] Best Startup Project: only if the team has a startup (add website and LinkedIn).
- [ ] Best Student Project: only if every team member is a student.
- [ ] Bonus Blog: draft in [BLOG_DRAFT.md](BLOG_DRAFT.md), to be edited and published by the team.
- [ ] Social Blitz: one of our two allowed entries, if chosen (post starting with #KiroweenHackathon26).
- [x] Best Demo: automatic.
- Not eligible: Ghost of Kiroween Past, Kiro Crew.
