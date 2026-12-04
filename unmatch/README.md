# Unmatch

**A dating app where one of your matches slowly becomes you.**

## How Kiro built this

```mermaid
flowchart LR
  subgraph ST["Steering .kiro/steering/"]
    S1["Always on:<br/>product.md, tech.md, structure.md"]
    S2["File match:<br/>design-tone.md, privacy.md,<br/>red-flags.md, design-system.md"]
    S3["Manual:<br/>scam-facts.md, playwright-walk.md"]
  end
  subgraph SP["Specs .kiro/specs/"]
    R["requirements.md or bugfix.md<br/>EARS criteria"]
    D["design.md"]
    T["tasks.md"]
    R --> D --> T
  end
  MODE["kiro-cli --mode spec<br/>wrote multi-match-chat, open-ended-clone,<br/>scam-backstage and the bugfix specs<br/>chat-content-filter, checker-calibration"]
  subgraph AGS["Custom agents .kiro/agents/"]
    A1["unmatch-builder.json<br/>executes spec tasks<br/>writes src, api, public, tasks.md<br/>denied .env"]
    A2["scam-copy-reviewer.md<br/>read-only copy and facts review"]
  end
  subgraph HK["Hooks .kiro/hooks/ on PostFileSave"]
    H1["copy-tone-check<br/>src tsx and src/data"]
    H2["privacy-guard<br/>src/lib and api"]
    H3["scam-facts-guard<br/>src/data/awareness.ts"]
    H4["redflag-taxonomy-sync<br/>red-flags.md and redflags.ts"]
    H5["spec-sync<br/>requirements.md"]
    H6["ui-check<br/>screens, components, styles"]
  end
  subgraph CODE["App code"]
    LIB["src/lib<br/>redflags, redact, threads,<br/>replies, beats, clone, arc"]
    UI["src/screens + src/components"]
    API["api/chat.ts, api/check.ts"]
  end
  SK["Skills .kiro/skills/<br/>add-playbook-beat + 7 design skills"]
  MCP["MCP .kiro/settings/mcp.json<br/>playwright, fetch, scam-check"]
  PW["Power powers/romance-scam-check<br/>MCP server: check_messages,<br/>list_red_flags"]

  ST --> MODE
  MODE --> SP
  ST --> A1
  ST --> A2
  SP --> A1
  SK -. "haunted-ui, web-design-guidelines" .-> H6
  MCP --> A1
  T --> A1
  A1 --> LIB
  A1 --> UI
  A1 --> API
  A2 -.-> UI
  H1 -.-> UI
  H2 -.-> LIB
  H2 -.-> API
  H3 -.-> UI
  H4 -.-> LIB
  H5 -.-> D
  H5 -.-> T
  H6 -.-> UI
  LIB -- "redflags engine packaged as" --> PW
  PW --> MCP
```

- Steering: [red-flags.md](.kiro/steering/red-flags.md) (source of truth for the Safety check), [privacy.md](.kiro/steering/privacy.md), [scam-facts.md](.kiro/steering/scam-facts.md), plus six more in [.kiro/steering/](.kiro/steering)
- Specs: [scam-backstage](.kiro/specs/scam-backstage/requirements.md) (Kiro spec mode, citations checked with the fetch MCP) and the [checker-calibration](.kiro/specs/checker-calibration/bugfix.md) bugfix spec Kiro owned end to end; all in [.kiro/specs/](.kiro/specs)
- Hooks: six in [.kiro/hooks/](.kiro/hooks), e.g. [privacy-guard.json](.kiro/hooks/privacy-guard.json); agents [unmatch-builder.json](.kiro/agents/unmatch-builder.json) and [scam-copy-reviewer.md](.kiro/agents/scam-copy-reviewer.md); power [powers/romance-scam-check](powers/romance-scam-check)
- Raw Kiro CLI transcripts are in [kiro-log/](kiro-log), and [KIRO.md](KIRO.md) says which parts Kiro did and which it didn't

## Architecture

```mermaid
flowchart LR
  subgraph TAB["Browser: React 18 + Vite"]
    ONB["Onboarding<br/>SelfieCamera, PhotoCrop"]
    FACE["UncannyFace<br/>WebGL blend, photo stays in the tab"]
    APP["App.tsx + useMatches<br/>Discover, Chats, Chat, PersonaChat, Profile"]
    OFF["Offline reply engine<br/>src/lib/replies.ts, beats.ts,<br/>src/data/voices.ts"]
    CHK["Check.tsx Safety check<br/>src/lib/redflags.ts on device"]
    RED["src/lib/redact.ts<br/>strips emails, numbers, links, handles"]
    SS[("sessionStorage + localStorage<br/>own-photo flag, Effects setting")]
  end
  subgraph VERCEL["Vercel functions"]
    CHAT["api/chat.ts<br/>replies + output filter"]
    CHECK["api/check.ts<br/>opt-in AI second opinion"]
    SH["api/_shared.ts<br/>per-IP limit, hourly cap, chatJSON"]
  end
  AZ["Azure AI Foundry<br/>gpt-5-mini, fallback gpt-5.4-mini"]
  ASSETS["public/personas<br/>persona photos"]

  ONB --> FACE
  ASSETS --> APP
  ONB --> APP
  FACE --> APP
  APP --> SS
  APP -- "src/lib/chatApi.ts<br/>profile and chat text" --> CHAT
  APP -- "no key, slow or limited" --> OFF
  CHK --> RED
  RED -- "opt-in" --> CHECK
  CHAT --> SH
  CHECK --> SH
  SH --> AZ
```

The photo never leaves the device and nothing is saved between reloads except the Effects setting. Without an Azure key, or when the model is slow or rate limited, the chat runs on the offline engine and the Safety check on its on-device rules.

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
