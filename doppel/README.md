# Doppel

**Which one is really you?**

Live: https://kiroween-doppel.vercel.app · Source: https://github.com/thExplorers42/doppel · Kiroween 2026, Frankenstein category

## What it is, in 30 seconds

Doppel is a horror party game. It learns how you text from messages you sent. Then a friend asks you a question, you and your twin both answer, and the friend has to pick the real you.

**Who it is for.** Groups of friends who live in a group chat. One person builds a twin, drops a link in the chat, and everyone takes turns trying to catch it.

**Why it matters.** It is the honest test of whether an AI can pass as you. A style score can be gamed. A friend who knows how you text cannot. And it is fun to watch your friends get fooled by a copy of you.

## How to play

1. Open the live link. The first screen is a round: Sam asked Alex "what's your go-to karaoke song". One answer is Alex, one is Alex's twin. Pick one.
2. Tap **Play a round** for "Spot the real Alex": five questions against Alex's twin, then your score and a share button.
3. Tap **Build my twin**. Paste messages you sent, drop in a WhatsApp chat export, or record a voice note. Add your name. Doppel draws your voiceprint as you add messages.
4. On **Play with friends**, open a room and send the link to the group chat. A friend opens it, types their name and a question. You answer on your screen. Your twin answers at the same time and never sees your answer. The friend picks one.
5. The reveal shows who wrote which, a style match for your answer and a forgery match for the twin's, and a button to send the result to the group chat.
6. Nobody around? Practise with Theo, a pretend friend who guesses from how you text.

Rooms close by themselves after 24 hours. **Your data** in the footer deletes your twin, your scores and every room you host.

## Run it locally

```bash
npm i
npm run dev
npm test
```

Create `.env.local` first:

```
DATABASE_URL=postgres://...        # Postgres for game rooms and rate limits
AZURE_FOUNDRY_KEY=...              # optional
AZURE_FOUNDRY_RESOURCE=...         # optional
```

- `DATABASE_URL` is needed for rooms. Tables are created on first use. Solo play and building a twin work without it.
- Without the Azure Foundry values, the twin answers from a deterministic fallback built from your own phrases. Voice notes need the key.
- `npm test` runs the unit tests with Node's test runner. They need no network. `npm run typecheck` runs `tsc`.

## How it's built

- Next.js 16 App Router, React 19, TypeScript, plain CSS. Deployed on Vercel.
- Your twin lives in your browser (localStorage). `lib/style.ts` computes a style profile of 22 features and a likeness score. `lib/voiceprint.ts` turns texting style into a guilloche rosette, drawn by `components/Voiceprint.tsx`. Same text, same print.
- The twin's answers come from `gpt-5.4-mini` on Azure AI Foundry, given your style profile and your closest past messages. Retrieval uses `text-embedding-3-small` vectors stored in the browser. Voice notes go through `gpt-4o-transcribe-diarize`, and you pick which speaker is you.
- With no key, or when the daily cap is hit, `lib/fallback.ts` answers instead. It picks a topic from the question (food, films, music, places, plans, habits and more) and commits to a concrete answer in your style.
- `lib/game.ts` is the round state machine, shared by solo play and rooms. It puts the human answer in slot A or B at random, and never in the same slot three times running.
- Rooms live in Postgres (Neon) and expire after 24 hours. Clients poll every 1.5 s. The room stores a short brief of your style and about 20 of your messages, never your full twin.
- Per-IP rate limits and a global daily cap protect the model budget.
- Images (Alex's party photo and the clay ghost stickers) were generated with FLUX.2-pro and committed as WebP.

## Built with Kiro

Specs, steering, hooks, a custom QA agent, skills, a power and MCP servers. The full account, with commands and what Kiro did, is in [KIRO.md](KIRO.md). The `.kiro/` folder is at the repo root.

## Project map

- `app/page.tsx`: landing with a live round.
- `app/(app)/`: `play` (solo), `build`, `twin`, `friends`, `r/[code]` (the room), `settings` (your data).
- `app/api/`: draft, embed, transcribe, voice, rooms.
- `lib/`: style, voiceprint, fallback, game, parse, retrieve, store. `lib/server/` is server only.
- `.kiro/`: steering, specs, hooks, agents, skills, MCP settings.

MIT licensed. See [LICENSE](LICENSE).
