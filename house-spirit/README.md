# House Spirit

**Know Mum's day is going well.** An old tablet in her kitchen reminds her about her medicines with one huge button. On your phone you see each dose taken, every chat, and a nudge if a dose is missed or the house goes too quiet.

**Live:** https://kiroween-house-spirit.vercel.app · **Both screens side by side:** https://kiroween-house-spirit.vercel.app/demo
**Kiroween 2026, category: Resurrection** · Built with [Kiro](KIRO.md) · Source: https://github.com/thExplorers42/house-spirit

![The family view: Mum's day as paper tickets, the papercraft house, and the whole day at a glance](docs/screens/family-desktop.png)

## In 30 seconds

- **Who it is for:** adult children looking after a parent who lives alone. In the US, 28% of people 65 and over live alone (42% of women over 75); in England and Wales it is 30.1% of over-65s ([sources](#sources)).
- **The problem:** two worries you cannot check from far away: "did she take her tablets?" and "is she alright?". Cameras feel like spying. Smart speakers need setup and English.
- **What it does:** you set up her house in two minutes. Her tablet greets her, says when a dose is due and asks for one tap: **I took it**. Your phone shows the day as a strip of paper tickets in real time. If a dose is missed or nothing is heard for hours, the house dims to dusk and your phone buzzes.
- **The spooky part is the function:** a small house spirit lives in the tablet. When the house goes too quiet, the papercraft house on your phone goes dark and the spirit waits at the door with a lantern.

## The two flows

1. **Set up and pair.** `/setup`: what you call her, your name, the tablet's language, her medicines. The last step shows a QR code, a link and an 8-number pairing code (for example 4821 7730). On the kitchen tablet: scan, or open `/pair` and type the numbers on a plain number pad. Your page shows "Tablet on" the moment it checks in.
2. **A dose comes due.** The tablet's big button turns green, **I took it**, and the spirit says it aloud. One tap and your phone's strip shows **Taken** within seconds. Miss it, and after the grace time your phone shows **Not taken** with **Call Mum**, **Knock** and **I've checked**.

Also: **Knock** (her button becomes "I am fine"), **Leave a note** (voice or text, played when she taps Messages), push notifications, and alert rules written as sentences you can edit.

## Screens

| Family phone (`/family/<code>`) | Kitchen tablet (`/home/<code>`) |
|---|---|
| The day as die-cut tickets pinned down a paper strip, with a "Now" flag and blind prints for doses still to come. | One huge button that always says what it does: **Tap to start**, **I took it**, **I am fine** or **Talk**. |
| The papercraft house close up: daylight when all is well, dusk with the spirit at the door when something needs you. | The spirit with a face drawn in code: it blinks, talks while speaking, and looks worried when a dose is missed. |
| "Whole day": the house on its hill, and the waking day as one ribbon of voice per hour, dose dots and now. | Today's medicines in large type: Taken, Take now, Later. |

## Privacy

Stored: doses taken, seconds of voice per minute (counted on the tablet), chat counts, knocks, and the notes the family leaves. Never stored: audio from the house or conversation text. Speech for Talk is sent once to be understood, then dropped.

## Try it

1. Open **/demo**: your own sample house with Mum's tablet on the left and your phone on the right. Tap **Tap to start**, then **I took it**, and watch the right side.
2. On the right, **Skip ahead 2½ quiet hours** runs the house clock forward: the next doses are missed, the house goes quiet and dims to dusk.
3. Press **Knock**, then **I am fine** on the tablet.

Test controls on any house page: add `?debug=1`.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000, in-memory store, offline spirit replies
npm test           # node:test unit tests (status, day strip, elder screen, knock, i18n)
```

Every external service is optional. Copy `.env.example` to `.env.local` to add Postgres (Neon), Azure AI Foundry (gpt-5-mini, gpt-4o-mini-tts, gpt-4o-transcribe-diarize) and Web Push keys. With none set the app still works end to end: in-memory store, canned replies with keyword dose detection, and the browser's own speech.

## Stack

Next.js 15 (App Router), TypeScript, plain CSS with paper tokens (die-cut ticket shadows, SVG fibre texture), Nunito. Neon Postgres, Vercel functions and cron, Web Push (VAPID), Azure AI Foundry models called only from the server with per-IP rate limits and deterministic fallbacks. Art: the papercraft house and the faceless clay spirit were pre-rendered with FLUX.2-pro and compressed to WebP; the spirit's face is SVG drawn in code.

## Built with Kiro

The `.kiro/` folder holds steering (product, elder UX, design system, privacy, per-language voice), feature specs (several generated and implemented by Kiro CLI), product hooks, a custom agent, workspace skills and a Kiro power we wrote (`kiro-power/elder-voice-companion`). **[KIRO.md](KIRO.md)** tells the story, with raw Kiro CLI logs in `docs/kiro-logs/`.

## Sources

[ACL 2023 Profile of Older Americans](https://www.acl.gov/sites/default/files/Profile%20of%20OA/ACL_ProfileOlderAmericans2023_508.pdf), [ONS Census 2021](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/ageing/articles/profileoftheolderpopulationlivinginenglandandwalesin2021andchangessince2011/2023-04-03), [WHO Commission on Social Connection 2025](https://www.who.int/news/item/30-06-2025-social-connection-linked-to-improved-heath-and-reduced-risk-of-early-death), [WHO 2003 on adherence](https://www.who.int/news/item/01-07-2003-failure-to-take-prescribed-medicine-for-chronic-diseases-is-a-massive-world-wide-problem). More in [docs/RESEARCH.md](docs/RESEARCH.md).

## License

MIT. See [LICENSE](LICENSE).
