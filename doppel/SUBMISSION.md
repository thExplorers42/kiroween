# Doppel: Devpost draft

**Tagline:** It learns how you text. Can your friends tell which one is really you?

**Category:** Frankenstein

**Links:** live app https://kiroween-doppel.vercel.app · code https://github.com/thExplorers42/doppel (the `.kiro/` folder is at the repo root)

## Inspiration

Everyone in a group chat has a voice. Some people never use capitals. Some spell their laugh "hahahah". Some start half their texts with "ok but". We wanted to know if an AI could copy that well enough to fool the people who know you best. The only honest way to find out was to make it a game.

## What it does

Doppel is a horror party game for a group chat.

- **Build your twin.** Paste messages you sent, drop in a WhatsApp chat export (read in the browser, only your lines kept), or record a voice note and pick your own voice. Your voiceprint, a rosette drawn from how you text, fills in as you add messages.
- **Your twin.** See what it learned: words per message, how often you use lowercase, full stops, your laugh, your emoji, your pet phrase. Type any line to see if it would pass as you.
- **Play with friends.** Open a room and send the link to the group chat. A friend opens it, no account, and asks you a question. You answer. Your twin answers at the same time, without seeing yours. The friend sees A and B and picks the real you.
- **The reveal.** Who wrote which, a style match for your answer and a forgery match for the twin's, and a button to send the result back to the group chat.
- **Solo.** "Spot the real Alex" is five rounds against a ready-made twin, so anyone can play in seconds. Practise with Theo, a pretend friend, when nobody is around.

Rooms expire after 24 hours. One button deletes your twin, your scores and every room you host.

## How we built it

The look started as three directions for the first screen. The owner picked "Double take": warm off-white paper, bold black type, blue italic serif accents, and a party photo of Alex with a see-through double that develops when you are fooled. Blue always means the twin. A second round added "Voiceprints": a deterministic guilloche rosette drawn from your texting style, so the same text always draws the same print. Clay ghost stickers mark the reveal.

- Next.js 16 on Vercel. React 19, TypeScript, plain CSS.
- The twin lives in the browser. A hand-written style profile (22 features) and likeness score in `lib/style.ts`. The voiceprint in `lib/voiceprint.ts`.
- The twin answers with `gpt-5.4-mini` on Azure AI Foundry, given the style profile and the past messages closest to the question (`text-embedding-3-small` vectors, int8, stored in the browser). It gets the length of your answer, never its content.
- Voice notes: `gpt-4o-transcribe-diarize` with speaker labels.
- Rooms: Neon Postgres, polled every 1.5 s, deleted after 24 hours. A pure state machine in `lib/game.ts` runs both solo and rooms.
- With no key or when the daily cap is hit, a deterministic fallback answers by topic, so the game never dead-ends.

## How we used Kiro

See [KIRO.md](KIRO.md). In short: steering for the product, stack, structure, tone and design (all four inclusion modes); a spec per part of the engine plus the game, written against existing code, which found real bugs; bugfix and feature specs executed task by task with failing tests first; agent hooks that regenerate the style fixture and run tests on save, lint UI copy, check contrast and motion, audit API routes for privacy and block secret reads; a custom QA agent that walked a two-browser room with Playwright; skills, a small power, and MCP servers.

## Challenges we ran into

- The offline twin dodged every open question with "hmm hard one". The real answer was always the one that said something. A Kiro spec run added topic banks so the fallback commits to a concrete answer.
- Position gave the twin away. A coin flip can put the twin in slot A five times running, and players read that as a bug. `pickHumanIndex` now never repeats a slot three times in a row.
- A fair score. Early on every short line scored 100% "like you". We calibrated it so a person's own messages average in the 80s, formal text scores low, and nothing scores over 99.

## Accomplishments that we're proud of

- A friend can open the link cold and play within seconds. No account, no rules page.
- Every AI step has a deterministic fallback, so the game works with no key.
- The voiceprint is honest: drawn from the same features the score uses, with no randomness.

## What we learned

Voice is mostly small habits. Twenty-two features and a dozen of your own messages get a general model most of the way to "that sounds like them". And the model that hedges loses: people answer questions, so the twin has to commit.

## What's next

- Rooms where the whole group guesses at once, with a running leaderboard of who knows you best.
- A daily question everyone in the chat answers, twins included.

## Bonus prize checklist

- [ ] **Best Startup Project.** The team has a startup. Add the website and LinkedIn here before submitting.
- [ ] **Best Student Project.** Only if every team member is a student.
- [ ] **Bonus Blog.** Draft in [BLOG_DRAFT.md](BLOG_DRAFT.md). Publish it on a third-party platform and add the link.
- [ ] **Social Blitz.** A post starting with #KiroweenHackathon26. Two entries only; the team decides which.
- [x] **Best Demo.** Automatic.
- Not eligible: Ghost of Kiroween Past, Kiro Crew.

## Built with

Kiro (CLI, spec mode, bugfix spec, steering, agent hooks, custom agents, skills, a custom power, MCP), Next.js 16, React 19, TypeScript, Vercel, Neon Postgres, Azure AI Foundry (gpt-5.4-mini, text-embedding-3-small, gpt-4o-transcribe-diarize, FLUX.2-pro for the party photos and clay stickers), Playwright, Claude Code.
