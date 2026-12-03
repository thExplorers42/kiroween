# House Spirit

**A lantern on Mum's phone that sees through tricks.** She talks to it in her own language. It unmasks scam messages before she taps a link, reminds her about her tablets with one big Yes, and calls you when she asks. You see her day in one line.

**Live:** https://kiroween-house-spirit.vercel.app · **Both screens side by side:** https://kiroween-house-spirit.vercel.app/demo
**Kiroween 2026** · Built with [Kiro](KIRO.md) · Source: https://github.com/thExplorers42/house-spirit

![Her phone on the left: a scam text unmasked by the lantern. Your view on the right: one line about her day, the alert, and her day on an arc](docs/screens/demo-desktop.png)

## In 30 seconds

- **Who it is for:** an older parent who has a smartphone but finds it hostile, and the son, daughter or grandchild who worries from another city.
- **The problem:** scam texts are written for exactly her (fake bank KYC, "share the OTP", "you won a prize", "your grandson is in trouble"). Tablets get forgotten or doubled. And her phone is full of tiny English menus.
- **What it does:** a talking lantern on her phone. She asks **"Is this a trick?"** and the lantern pulls the mask off the message. At dose time it shows the medicine and asks for one tap. "Call Ravi", "Play bhajans", "The way to the temple": it asks for her yes, then opens her phone's own call, YouTube or Maps. Your view shows one sentence about her day, alerts you can act on in one tap, and an Ask box that answers from what actually happened.
- **The Halloween part is the function:** on Halloween a lantern in the window keeps tricksters from the door. When a message is a trick, a masked figure looms at her window, the lantern flares, and the mask falls off the text. Notes from the family arrive as treats.

## Where it comes from

House Spirit rebuilds [**Maga** by Sidd](https://github.com/SiddarthAA/maga) (MIT), "a voice AI that lives on her phone, talks in her language, remembers her meds, blocks scam texts and alerts the family when something's off". Maga is an Android app. House Spirit makes the same promise as an installable web app a family sets up in two minutes on the phone she already has. From Maga we took: the voice-first companion in her language, the scam guard, medicine memory, the family's day view drawn as an arc, and "nothing happens without her yes". New here: the trick unmasking, the family Ask box with "Looked at", requests the family can send to her phone, and the lantern.

## The flows

1. **Set up and pair.** `/setup` on your phone: her name and language, your name, relation and number (so "call Ravi" works), her medicines. The house is created on the server, then the last step shows a QR code, a link and an 8-number code (4821 7730). On her phone, scan it or open `/pair` and type the numbers. Your setup screen says "Connected. The lantern is lit on Amma's phone."
2. **A message worries her.** She taps **Is this a trick?** (or, on Android with House Spirit on her home screen, shares the text to it from her messages app), pastes or reads it out. A trick gets "This is a trick." in big red words, one plain reason, and what to do. Your view shows "A trick was turned away at 10:42" with **Call Amma**.
3. **Dose time.** Her phone shows the medicine and says it aloud: **Yes, I took it** or **Later** (asks again in 15 minutes). Miss it and your view leads with "Amma has not confirmed a dose", with **Remind Amma now**, which puts the card back on her phone.
4. **Every day for you.** One line, her day on an arc from wake to sleep, the Ask box ("Did Amma take the tablets today?"), and three requests that run on her phone: remind about medicine, ask her to call you, ask if all is well.

## Screens

| Her phone (`/home/<code>`) | Your view (`/family/<code>`) |
|---|---|
| A night window with the lantern in it. Tap it and talk; it glows while it listens. | One sentence about her day on a night card, with doses, tricks, talks and last heard. |
| Big buttons: **Call Ravi**, **Is this a trick?**, **My medicines**, treats waiting. | Alerts with one-tap actions: Call, Remind now, Ask if all is well, I've checked. |
| Every call, video or map asks "Shall I?" first. | Her day as an arc, a list of moments, and the Ask box with what it looked at. |
| English, हिन्दी, Español. If the microphone is blocked she can type. | What the spirit knows (people, places, notes), medicines, her phone, notifications. |

## Privacy

Kept: doses taken, the kind of each checked message ("fake bank warning"), how long each talk was, what was opened (a call to Ravi, music), and the notes the family leaves. Never kept: her voice, the words she says, or the text of any message she checks. They are used once to answer, then dropped. No accounts and no passwords: a house is two codes, one for the family and an 8-digit one for her phone, and her phone's code cannot open the family view.

## Try it

1. Open **/demo**: your own sample house. Her phone on the left, your view on the right (tabs on a phone or iPad).
2. On her phone tap **Is this a trick?**, paste "Your account will be BLOCKED today. Update KYC: bit.ly/x" and press **Check**. Watch your view.
3. Tap **Yes, I took it** on the medicine card. In your view press **Skip ahead 2½ hours** to see a missed dose, then **Remind Amma now**.
4. Ask: "Did Amma take the tablets today?"

## Run it for your family

No signup. The spirit is the first screen. Clone the repo, install, and start. With no API key the house, her phone, a dose, a scam check and the family day all finish on canned lines and the browser's own voice.

```bash
cd house-spirit
npm install
npm test           # no keys
npm run build && npm start   # http://localhost:3000
```

1. Open `/setup`. Her name, her language (English, Hindi, Kannada or Spanish), your name, her medicines. The server makes the house. You get a QR code and an 8-digit code. Nothing to password.
2. On her phone, open `/pair` and type the digits, or scan the QR. Add it to the home screen.
3. She talks, or types if the microphone is blocked. "Call Ravi", "play bhajans" and "the way to the temple" each show what will open and wait for yes. The app opens the dialer, YouTube or Maps. It never books, pays or calls by itself.
4. You watch `/family/<your code>`: one line, her day, Ask ("Did Amma take her tablets today?"), and requests (remind a medicine, ask about a ride). A missed dose, a trick and an emergency show there. At bedtime the line is the spirit shutting the house.

`npm run dev` is the same app with a faster reload. Copy `.env.example` to `.env.local` only when you want a real brain.

| Key | Unlocks | Needed? |
|---|---|---|
| `AZURE_FOUNDRY_KEY`, `AZURE_FOUNDRY_OPENAI_V1`, `AZURE_FOUNDRY_RESOURCE` | A model for open chat, a warmer voice, speech-to-text | No. Without them the guard, doses, tricks, Ask and the night line still run |
| `DATABASE_URL` | Postgres, so the house survives a restart | No. Without it the house lives in memory |
| Web Push (`VAPID_*`) | A buzz on your phone and hers | No. The screens still update while they are open |

Maga, by [Sidd](https://github.com/SiddarthAA/maga) (MIT), is the product this rebuild follows: a voice on her phone, medicines, scam texts, and a family view. House Spirit does that as the web app she already has. Where Maga drives YouTube, the dialer or a ride through an Android accessibility service, this app asks yes and then opens YouTube, `tel:` or Maps.

## Stack

Next.js 15 (App Router), TypeScript, plain CSS tokens ("lantern night" and paper), Atkinson Hyperlegible and Fraunces. Neon Postgres, Vercel functions, Web Push (VAPID) to both the family and her phone, a GitHub Actions pinger for reminders. Azure AI Foundry models called only from the server, behind per-IP rate limits and a daily cap, and always after the deterministic code: `lib/guard.ts` decides tricks (a model may only make a verdict stricter) and `lib/intent.ts` handles help, doses, calls, music and directions before any model is asked. The lantern, the window and the mask are SVG drawn in code.

## Built with Kiro

Kiro wrote the trick guard spec and `lib/guard.ts` with 66 tests (run 13), the intent parser spec and `lib/intent.ts` with about 60 tests (run 14), and refreshed the steering, hooks and custom agent for the rebuild (run 15). The `.kiro/` folder holds steering, 14 specs, hooks, a custom agent, skills and a Kiro power. **[KIRO.md](KIRO.md)** tells the story; raw logs are in `docs/kiro-logs/`.

## License

MIT. See [LICENSE](LICENSE). Maga by Sidd is MIT as well.
