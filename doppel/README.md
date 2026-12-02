# Doppel

**Feed it your words. It learns to be you. Then your friends have to guess which one is real.**

Live: **https://kiroween-doppel.vercel.app** · Source: https://github.com/thExplorers42/doppel · Kiroween 2026, Frankenstein category

![Doppel: landing, anatomy, and the Who's real? reveal](docs/screens.png)

## What it is, in 30 seconds

Doppel builds a twin of how you write. You give it your own messages (paste them, drop a WhatsApp export, or record a voice note), and it learns your length, casing, punctuation, laugh, emoji and pet phrases. Then it drafts replies in your voice, each with a meter that says how much it sounds like you.

**Who it is for:** people who owe a lot of replies and want them to still sound like themselves. Busy people answering everything at midnight. Non-native writers who already have a voice in English and don't want the flat assistant tone. People with RSI or low-energy days, for whom every typed message costs something.

**Why it matters:** generic AI replies sound like customer support, and your friends notice. Doppel keeps your voice, and it measures it. The "Who's real?" game puts your twin in front of the people who know you best: a friend asks a question, you and your twin both answer, and they guess which one is you. That score is the honest test of the twin.

**The look:** Victorian spirit photography. You are the sitter in a sepia cabinet card; your twin is the faint cyanotype double behind you, and it steps closer as it learns you.

**The twist:** the twin that takes your place. Day 1 it drafts when you ask. Then it suggests replies you didn't ask for. Then it pre-types answers before you finish reading. Then, in the game, your friends start picking it as the real you. A replacement meter tracks that arc across sessions.

## Try it without setup

1. Open the live link. The first screen is a round of the game: two answers to "what's your hottest take", one by Mara and one by her twin. Pick one.
2. Go to **Who's real? → Spot the real Mara** for more rounds against Mara's seeded twin.
3. **Build your twin** walks through consent, feeding (there is a sample voice note if you have no mic), the anatomy plate, drafting and the inbox.
4. **Open a room** and open the link on a second device to play the multiplayer game.

## Seven organs, each one technology

The stitching is the point, so the app shows it. The twin's anatomy is drawn as a 19th-century engraved plate. Seven numbered organs are joined by a visible seam, and each one lights up in cyanotype blue while it works. The same seven seals sit under the header on every screen.

| Organ | Technology | Job |
|---|---|---|
| Memory | `text-embedding-3-small`, 256 dims, int8 in the browser | Finds the past replies closest to the message you are answering |
| Ear | `gpt-4o-transcribe-diarize` | Transcribes voice notes and splits speakers; you pick yours |
| Gut | chat export parser (`lib/parse.ts`, `lib/unzip.ts`) | Reads WhatsApp `.txt`/`.zip` exports in the browser and keeps only your lines |
| Tongue | stylometry (`lib/style.ts`) | 22 style features and the deterministic likeness score |
| Mouth | `gpt-5.4-mini` | Writes drafts from your profile and your retrieved examples |
| Voice box | `gpt-4o-mini-tts`, stock voices only | Reads a draft aloud; it never clones your voice |
| Heart | Neon Postgres + 1.5 s polling | Carries a game room between host, twin and friend |

When a model is unavailable or the daily cap is reached, each organ falls back to a deterministic stand-in built from your own phrases, and the strip marks it.

## Rules it keeps

- Only your own writing. A consent screen comes before any ingest.
- The twin lives in your browser (localStorage). The server gets a small brief per request (style numbers and about 14 of your messages) and keeps nothing.
- A game room stores its brief for at most 24 hours, and the host can delete it at once.
- Copied drafts carry a "drafted with my Doppel" label by default, and twin answers in the game are stamped after the reveal.
- One tap in Settings deletes everything, including rooms you host.
- Per-IP rate limits and a global daily cap protect the model budget.

## Run it locally

```bash
npm install
cp .env.example .env.local   # fill in the values, or skip: the app runs offline without them
npm run dev
npm test          # node:test, strip-types: style, parse, retrieve, fallback, game, replacement
npm run typecheck
```

Environment variables (all optional; without them every organ uses its offline stand-in and game rooms are unavailable):

- `AZURE_FOUNDRY_KEY`, `AZURE_FOUNDRY_RESOURCE`: Azure AI Foundry deployment for the four models.
- `DATABASE_URL`: Neon Postgres for game rooms and rate limits. Tables are created on first use.

## How it was built with Kiro

Specs per organ, steering for consent and labelling, hooks that regenerate the style-profile fixtures and run the game state machine tests, a custom Kiro agent and MCP servers. The full account, with commands and what Kiro did versus what Claude Code did, is in [KIRO.md](KIRO.md). The `.kiro/` folder is at the root of this repo.

## Project map

- `app/`: screens (landing, consent, feed, anatomy, draft, inbox, play, room, settings) and API routes under `app/api/`.
- `lib/`: the organs. `types.ts` is the contract between client and server; `game.ts` is the pure round state machine; `replacement.ts` is the meter.
- `lib/server/`: model calls with timeouts, Neon, rate limits. Server only.
- `.kiro/`: steering, specs, hooks, agents, skills, MCP settings.

MIT licensed. See [LICENSE](LICENSE).
