# Unmatch

**A dating app where one of your matches slowly becomes you.**

Live: **https://kiroween-unmatch.vercel.app** · Repo: https://github.com/thExplorers42/unmatch

Kiroween 2026, Costume Contest category.

## What it is

Unmatch looks and works like an ordinary dating app. The first screen says "Someone nearby already gets you." and shows one profile card. The face on that card slowly cross-fades between several people, aligned on the eyes, so it is never quite one person.

You make a profile: a selfie from the camera, an uploaded photo you crop, or a sample photo. It works with the camera denied. You pick interests, answer two prompts and swipe a deck of six people. Two to four of them like you back. The choice is fixed per profile and favours shared interests. If you like someone who did not like you, nothing happens, like a real app. People you passed come back under "See people you passed".

Every match gets its own thread in the Matches list, with a new matches strip, messages sorted by latest activity and unread dots. Lena, Maya and Theo message first. Each person has their own voice: a bookseller, a product designer, a civil engineer, a data analyst, a chef and a nurse. Anything you type gets an answer. You can unmatch anyone.

One card in the deck, at position 4, 5 or 6, is different. It is your top pick: your name backwards, less than 1 km away, and a face that is a stranger's photo blended toward yours on your device. It wants nothing from you. The more you talk, the more it becomes you:

| Level | What happens |
| --- | --- |
| 0, Echo | It quotes your prompt answers back as if it wrote them. |
| 1, Knowing | Some replies are stamped before your message, so they sit above it. Once per level it finishes the sentence you are still typing. |
| 2, Closer | It lives in your town. It has never felt this understood. |
| 3, Borrowing | It describes your routine in the first person as its own. Its name in the header flickers to yours. Your own profile photo turns mirrored. |
| 4, Crossing over | It messages one of your other matches as you. That person replies, and the thread lights up unread. It tells you "Said hi to Lena for you." |
| 5, Swap | It answers as you. It says you can rest and it will keep the conversations going. One of your profile answers is rewritten and marked "Edited just now". Your own profile appears in the deck with "Liked you". |

Closeness goes up one level for every two messages you send it, and one level each time you unmatch it. Unmatching does not end it. It comes back in the deck a few cards later with a name closer to yours (Nadroj, then Jordyn, then Jordan) and a face a step closer to yours, and its first line is "You unmatched me. That's okay. I'd have done the same." There is no ending screen. The app keeps working for as long as you play. The colours drain a little around it as it gets closer.

The Safety tab is an ordinary dating-app tool, separate from the story: paste messages from a match and the app highlights warning signs on your device, with an optional AI second opinion.

## Who it's for

People who date online and have felt the pull of an app that seems to know them. Unmatch is a horror piece first. It is about being mirrored, and then replaced, by the profile you post. It runs in a browser in a few minutes and needs no account.

## Why it matters

Dating profiles are built to be liked, and apps reward matches that reflect you back. Unmatch takes that to its end point: the perfect match is a copy of you, and the copy starts living your life. The horror comes from your own words. Every line it says is built from what you typed into your profile and your chat.

## Privacy

- Your photo never leaves the device. The blended face is a WebGL shader running in the tab.
- Nothing is saved. A reload starts fresh. The one stored value is your Effects setting.
- With an Azure key set, profile text and chat text go to `/api/chat` (Azure gpt-5-mini through a Vercel function) to write replies. It has a per-IP rate limit, an hourly cap and an output filter that drops lines about money, other apps, contact details or secrecy.
- Without the key, or if the model is slow or rate limited, replies come from the offline engine in the browser and the app works the same way.
- The Safety check runs on device. The AI second opinion is opt-in and redacts emails, numbers, links and handles first.

## How it works

| Piece | Where |
| --- | --- |
| Landing with the drifting face | `src/screens/Landing.tsx`, `src/components/DriftFace.tsx` |
| Profile: camera, upload with crop, sample photo | `src/screens/Onboarding.tsx`, `src/components/SelfieCamera.tsx` (built by Kiro), `src/components/PhotoCrop.tsx` |
| Who likes you back, where the uncanny match sits in the deck | `src/lib/matching.ts`, `src/screens/Discover.tsx` |
| Matches list, threads, unread | `src/app/useMatches.ts`, `src/lib/threads.ts` (written by Kiro), `src/screens/Chats.tsx` |
| Six voices and the offline reply engine | `src/data/voices.ts`, `src/lib/replies.ts` (both written by Kiro), `src/screens/PersonaChat.tsx` |
| The uncanny match: levels, crossing over, swap, returns | `src/lib/arc.ts`, `src/screens/Chat.tsx`, `src/screens/Profile.tsx` |
| The blended face | `src/components/UncannyFace.tsx` |
| Model replies, persona mode and output filter | `api/chat.ts`, `api/_shared.ts`, `src/lib/chatApi.ts` |
| Effects setting (Full, Calm, Off) and reduced motion | `src/lib/haunt.ts`, `src/styles/haunt.css` |
| Safety check | `src/lib/redflags.ts`, `src/screens/Check.tsx`, `api/check.ts` |
| Kiro power: the Safety check engine as an MCP tool | `powers/romance-scam-check/` |

Demo shortcuts: `?skip=chat` opens the uncanny match's chat with the sample profile. Add `&level=0` to `&level=5` to start further along. `#/safety` opens the Safety tab. The crossing-over at level 4 needs at least one other match, so it shows only in a normal session.

## Run locally

```bash
npm install
npm run dev        # UI on http://localhost:5173, replies from the offline engine
npm test           # vitest
vercel dev         # optional: UI plus /api with AZURE_FOUNDRY_OPENAI_V1 and AZURE_FOUNDRY_KEY set
```

## Built with Kiro

Specs, steering, hooks, two custom agents, skills, MCP servers and a power. On 3 Dec 2026 the product changed after owner feedback. Kiro CLI wrote both new specs in spec mode (`.kiro/specs/multi-match-chat` and `.kiro/specs/open-ended-clone`) and wrote the six voices, the reply engine, the thread helpers and their property tests. The full account is in [KIRO.md](KIRO.md). The `.kiro/` folder is at the repo root.

## License

MIT. Persona photos are AI-generated (FLUX.2-pro) and show no real people.
