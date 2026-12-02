# Unmatch

**Romance scammers build the perfect match out of what you post. Unmatch builds it out of you first, so you see it before they do.**

Live: **https://kiroween-unmatch.vercel.app** · Scam check: **https://kiroween-unmatch.vercel.app/#/check** · Repo: https://github.com/thExplorers42/unmatch

Kiroween 2026, Costume Contest category.

## What it is

Unmatch looks like an ordinary dating app. You make a profile in under a minute: a selfie (or an uploaded or sample photo) and two prompt answers. You swipe. Each person has a bit more in common with you. Then your top pick arrives: 98% match, less than 1 km away, your own answer on its card, and a face you almost recognise.

The match is a con engineered from your profile. Its face is a stranger's photo blended toward yours, because people trust faces that resemble their own ([DeBruine 2002](https://pmc.ncbi.nlm.nih.gov/articles/PMC1691034/)). It quotes your prompts, starts typing before you do, finishes your sentences, and its messages are stamped before yours. It runs the real romance-scam playbook in order: mirroring, love-bombing, isolation, the emergency, the money ask.

Then the reveal: the match's face comes apart into identikit strips (hair, eyes, nose, mouth, chin) and every strip turns into your selfie, next to the transcript of its messages stamped before yours. "It's you." You can go backstage to see how the con was built, line by line, and which of your details fed each line. You get **What a scammer could copy**: an exposure score, every detail the clone used, one-tap fixes, a re-run that shows how much less the clone knows afterwards, and a shareable card. And you keep **Scam check**, a main tab: paste messages from a real match and see the warning signs highlighted, with the right place to report.

## Who it's for

Everyone on dating apps, and especially adults 60 and over, who reported $7.7 billion lost to internet crime in 2025, more than any other age group ([FBI IC3 2025](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf)). Also the adult children who want to send their parents something that lands better than a warning leaflet, and trust and safety teams who need a demo that makes the risk felt.

## Why it matters

- $929M lost to confidence and romance fraud in the US in 2025, across 23,159 complaints ([FBI IC3 2025](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf)).
- £102M lost to romance fraud in the UK in 2025, with reports up 29% ([Report Fraud](https://www.reportfraud.police.uk/romance-fraud-costs-uk-victims-102-million/)).
- Advice like "don't overshare" doesn't land, because nobody sees their own profile as raw material. Unmatch shows you the raw material being used on you.

## Privacy

- Your photo never leaves the device. The blended face is a WebGL shader running in the tab. Nothing is stored.
- Only profile text and chat text go to the model (Azure gpt-5-mini through a Vercel function), only to write the match's replies. Per-IP rate limit and an hourly cap. With no network, no key or the cap reached, a scripted fallback runs and the experience is the same.
- Scam check runs on device. The AI second opinion is opt-in and redacts emails, numbers, links and handles first.

## How it works

| Piece | Where |
| --- | --- |
| Swipe deck, escalating wrongness | `src/screens/Discover.tsx`, `src/styles/app.css` (`data-wrong` palette) |
| Engineered face (stranger + you, eye-aligned, mirrored) | `src/components/UncannyFace.tsx` |
| Playbook chat, typing before you, sentence finishing | `src/lib/beats.ts`, `src/screens/Chat.tsx`, `api/chat.ts` |
| Landing, composite face, reveal | `src/screens/Landing.tsx`, `src/components/CompositeFace.tsx`, `src/screens/Reveal.tsx` |
| Selfie camera with upload and sample fallback | `src/components/SelfieCamera.tsx` (built by Kiro), `src/screens/Onboarding.tsx` |
| Backstage | `src/screens/Backstage.tsx` |
| Clone Report: exposure score, fixes, re-run, share card | `src/lib/exposure.ts`, `src/screens/Report.tsx`, `src/lib/shareCard.ts` |
| Check a match: on-device red-flag engine | `src/lib/redflags.ts`, `src/screens/Check.tsx`, `api/check.ts` |
| Kiro power: the engine as an MCP tool for any app | `powers/romance-scam-check/` |

Demo shortcuts for judges: `?skip=chat`, `?skip=reveal`, `?skip=backstage`, `?skip=report`, and `#/check`.

## Run locally

```bash
npm install
npm run dev        # UI on http://localhost:5173 (the chat uses the offline script)
npm test           # vitest
vercel dev         # optional: UI plus /api with AZURE_FOUNDRY_OPENAI_V1 and AZURE_FOUNDRY_KEY set
```

## Built with Kiro

Specs, steering, hooks, two custom agents, a skill, MCP servers and a power. Kiro CLI generated specs in spec mode and implemented the Check a match and backstage screens from them. The full account is in [KIRO.md](KIRO.md). The `.kiro/` folder is at the repo root.

## License

MIT. Persona photos are AI-generated (FLUX.2-pro) and show no real people. Kindred is a fictional app.
