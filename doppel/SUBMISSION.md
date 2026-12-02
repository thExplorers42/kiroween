# Doppel: Devpost draft

**Tagline:** Feed it your words. It learns to be you. Then your friends have to guess which one is real.

**Category:** Frankenstein

**Links:** live app https://kiroween-doppel.vercel.app · code https://github.com/thExplorers42/doppel (the `.kiro/` folder is at the repo root)

## Inspiration

Every AI reply tool we tried wrote like a customer support agent. Our friends could tell at once. The thing that makes a message yours is small and specific: whether you capitalise, how you spell your laugh, the emoji you overuse, the phrase you start half your texts with. We wanted a drafting tool that keeps that voice, and an honest way to check whether it does. The honest check turned out to be the scary part: if your friends can't tell your twin from you, what exactly is left that is you?

## What it does

Doppel builds a twin of how you write, from your own words only.

- **Feed.** Paste messages, drop a WhatsApp export (.txt or .zip, parsed in the browser), or record a voice note. A diarizing speech model splits the speakers and you pick your own voice. A consent screen comes first.
- **Anatomy.** The twin is drawn as an engraved 19th-century anatomical plate: seven numbered organs, each one technology, joined by a stitched seam. Below it: length histogram, casing and punctuation habits, laugh spelling, emoji, words you lean on, signature phrases, openers and shorthand. A "tongue test" box scores any line you type for how much it sounds like you.
- **Draft.** Paste an incoming message and get three replies in your voice. Each has a "how much like me" meter. Memory shows the past messages it drew on. Copy adds a "drafted with my Doppel" label by default. Read aloud uses a stock voice; Doppel refuses to clone voices.
- **The twin that takes your place.** In the practice inbox the twin escalates: Day 1 it drafts when asked, then it suggests unasked, then it pre-types before you finish reading, then it sends on its own unless you stop it. Its replies often score as more like you than yours. A replacement meter tracks the arc across sessions.
- **Who's real?** Open a room and share the link. A friend asks a question; you and your twin both answer, hidden; the friend guesses which one is you. The two answers arrive as a double exposure that separates into two cards, and after the guess the twin's card develops into a cyanotype print. The room keeps score: how often the people who know you best pick the machine. Solo modes with a seeded twin ("Mara") and a seeded friend ("Theo") let anyone play without a second person.

Who it is for: people who owe a lot of replies and want them to still sound like themselves, including non-native writers with an established voice in English and people with RSI or low-energy days.

## How we built it

Doppel is a deliberate chimera, and the UI shows the stitches. Frankenstein is from 1818 and the doppelganger is a 19th-century fear, so the app is printed in that century's media: you are the sepia sitter in a spirit photograph, your twin is the faint cyanotype double behind you (it steps closer as the replacement meter climbs), and the twin's anatomy is an engraved plate. Seven organs, each one technology, light up in cyanotype when they work:

- **Ear:** `gpt-4o-transcribe-diarize` for voice notes, with speaker labels.
- **Gut:** a WhatsApp export parser and a tiny zip reader using `DecompressionStream`, all in the browser.
- **Memory:** `text-embedding-3-small` at 256 dimensions, quantised to int8 and stored in the browser; cosine retrieval blended with lexical overlap.
- **Tongue:** a deterministic stylometric profile (22 features) and likeness score in `lib/style.ts`.
- **Mouth:** `gpt-5.4-mini` writes from the profile plus the retrieved examples, with a length hint in the game so the twin can't be spotted by length alone.
- **Voice box:** `gpt-4o-mini-tts` with stock voices only.
- **Heart:** Neon Postgres from the Vercel marketplace with 1.5 s polling, and a pure state machine (`lib/game.ts`) shared by the server and the solo modes.

Next.js 16 on Vercel. Models on Azure AI Foundry, called only from serverless routes, with per-IP rate limits, a global daily cap, timeouts, and a deterministic offline stand-in for every organ.

## How we used Kiro

See [KIRO.md](KIRO.md) for the full account. In short: steering files define the product, the stack, and the consent and labelling rules (with `always`, `fileMatch`, `auto` and `manual` inclusion); a spec per organ plus the game and the escalation arc; agent hooks that regenerate the style-profile fixtures and run the game state machine tests on save, lint UI copy against the tone steering, and audit API routes for privacy; a custom Kiro agent for QA walks; and MCP servers (Playwright, fetch).

## Challenges we ran into

- Making the likeness meter honest. Early on every short draft scored 100%, which made the meter meaningless. We calibrated it so a person's own messages average in the 80s, formal text scores under 50, small corpora can't claim a perfect match, and nothing ever scores 100.
- Keeping the twin's data on the device while still using server-side models. The server receives a brief per request and forgets it; only a game room keeps one, for 24 hours at most.
- A fair game. The twin gets a length hint from the human's answer, never its content, so friends have to judge voice, not word count.

## Accomplishments that we're proud of

- The scary mechanic is the function: the game that frightens you is also the only honest evaluation of a voice model.
- Every organ works offline with a deterministic stand-in, so the app never dead-ends.
- One tap deletes everything, including rooms on the server.

## What we learned

Voice is mostly small habits. A 22-feature stylometric profile plus a dozen retrieved examples gets a general model most of the way to "that sounds like her".

## What's next

- A keyboard extension so the drafts appear where people actually reply.
- Per-contact voices: people write differently to their sister and to their landlord.
- Rooms with several friends at once and a running leaderboard of who knows you best.

## Bonus prize checklist

- [ ] **Best Startup Project:** the team has a startup; add the website and LinkedIn here before submitting.
- [ ] **Best Student Project:** only if every team member is a student.
- [ ] **Bonus Blog:** draft in [BLOG_DRAFT.md](BLOG_DRAFT.md); publish it on a third-party platform and add the link.
- [ ] **Social Blitz:** a post starting with #KiroweenHackathon26 (two entries only, team decides which).
- [x] **Best Demo:** automatic.
- Not eligible: Ghost of Kiroween Past, Kiro Crew.

## Built with

Kiro (CLI, spec mode, bugfix spec, steering, agent hooks, custom agents, skills, a custom power, MCP), Next.js 16, React 19, TypeScript, Vercel, Neon Postgres, Azure AI Foundry (gpt-5.4-mini, text-embedding-3-small, gpt-4o-transcribe-diarize, gpt-4o-mini-tts, FLUX.2-pro for the period photographs and the engraved plate), Playwright, Claude Code.
