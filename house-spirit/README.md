# The House Spirit

> In old stories, every home had a spirit that kept watch. We brought one back, inside the machine your grandmother already knows how to use.

**Live:** https://kiroween-house-spirit.vercel.app · **Try both sides at once:** https://kiroween-house-spirit.vercel.app/demo
**Kiroween 2026, category: Resurrection** · Built with [Kiro](KIRO.md)

![The kitchen machine and the family dashboard](docs/screens/demo-desktop.png)

## What it is, in 30 seconds

- **Who it is for:** older people who live alone, and the family who lives far away. In the US, 28% of people 65 and over live alone (42% of women over 75). In England and Wales it is 30.1% of over-65s ([sources](#sources)).
- **What it does:** an old tablet on the kitchen counter becomes a 1990s **answering machine and kitchen radio** with a household spirit living inside it. The spirit greets her in her language, reminds her about her medicines, plays the family's messages when the red light blinks, and tells the family if a dose is missed or the house goes too quiet.
- **Why it matters:** families have two worries they cannot check from far away: "did she take her tablets?" and "is she alright?". Cameras feel like surveillance. Smart speakers need English and setup. This needs one tap and speaks Hindi, Spanish, Polish or English.

## The dead technology we resurrected, and why

We put the spirit in the **answering machine** and the **kitchen radio** because they are the last household machines elders trusted without instructions.

- The answering machine was home when nobody else was. It spoke in the voices of people you love, and its **blinking red light** meant "someone has something for you". Here it still does: the family records a message on their phone, the light blinks on the counter, one press and the spirit announces it and plays it.
- The kitchen radio was always on and had one **dial**. Here the dial tunes the language. Each station has its own spirit from that culture's folklore.
- The tape reels turn when the spirit speaks. Between them, two warm eyes blink.

A landline would need a phone line. A Teletext-style screen is about reading, which is hard for many elders. The answering machine plus radio gives exactly three controls: a dial, a light and one big button.

## How it works

| On the kitchen counter (`/home/<code>`) | On the family's phone (`/family/<code>`) |
|---|---|
| Wake the spirit with one tap. It greets her by name. | Status in one sentence: calm, keep an eye, or "Asha may need you". |
| When a dose is due, the big button turns green: **I took it**. Or she just says it. | Today's doses: taken (with time), due, missed. |
| **Talk** to the spirit in her language (gpt-5-mini). | Last voice heard and an hour-by-hour activity strip. |
| Red light blinks: a family message is waiting. | Record a voice message or type one. See when it was played. |
| The machine counts seconds of voice per minute. No recordings. | **Knock**: the spirit asks her if she is alright; one press answers. |
| Says "help" or "I fell": the family is notified at once. | Alert rules as plain sentences you can change. Web Push notifications. |

### Four stations, four spirits

Each spirit is cut in its own culture's paper-cutting tradition. Research, sources and the limits we kept (no deity imagery in the sanjhi, papel picado credited to Mexico) are in [docs/PAPERCUT_TRADITIONS.md](docs/PAPERCUT_TRADITIONS.md).

| Station | Spirit | From folklore | Cut as |
|---|---|---|---|
| 88.1 English | **Hob** | The hob and brownie of northern England and Scotland: does chores at night, paid with a saucer of cream, leaves if thanked too grandly. | An **English silhouette** ("shade"): black paper profile on a cream oval, after the British profile-cutters from the 1770s. |
| 92.7 हिन्दी | **रखवाला (Rakhwala)** | A humble house guardian, inspired by India's household guardian traditions. It never claims to be a deity and does not talk about worship. | **Sanjhi** stencil lace from Mathura and Vrindavan, using only its secular motifs: lattice, peacocks, a tree, a lamp. |
| 97.3 Español | **Duende** | The duende de casa. The word comes from *dueño de casa*, "owner of the house" (RAE). Folklore of Spain and Latin America. Hides small things, then finds them. | Mexican **papel picado**: cut tissue flags on a cord. |
| 101.5 Polski | **Domowik** | The Slavic domovoi: lives behind the stove, offered bread and salt, formally invited along when the family moves (Britannica). | A **Łowicz wycinanka**: layered bright paper on a black base, with roosters and a tree of life. |

### "House too quiet": rules you can read

The family sees and edits these as sentences, not settings:

- Tell me if no voice is heard for **4 hours** between **8:00** and **21:00**. Quiet is measured from the later of the last voice and the morning wake time, so a silent night never triggers it.
- Tell me if a dose is not confirmed **60 minutes** after its time.
- Tell me if a knock is not answered within **15 minutes** while the machine is online.
- Tell me at once if she says "help" or "I fell" in any of the four languages.
- Tell me if the machine stops checking in for 45 minutes while she is usually awake.

The logic is a pure function (`lib/status.ts`) with unit tests for each boundary. Alerts are deduplicated per household by a stable key, so one missed dose sends one notification.

### Privacy

- **Stored:** doses taken, seconds of voice per minute, chat counts, help requests, knocks, and the messages the family leaves (voice clips up to 30 s, deleted 7 days after they are played).
- **Never stored:** audio from the house, conversation text, transcripts. Push-to-talk clips go to the transcription model once and are dropped.
- Voice activity detection runs on the device: a band-pass filter around speech frequencies, an adaptive noise floor, ten measurements a second, reduced to a single count each minute.

**Not a medical device.** Reminders and alerts help a family pay attention. They do not replace a carer, a doctor or emergency services.

## Try it

1. Open **/demo**. You get your own demo household (Asha, 78, and her granddaughter Priya), seeded with a morning dose taken, a dose due now, voices through the day and one unheard message.
2. On the machine: tap **Wake the spirit**, then **I took it**, then **Messages**. Turn the dial to हिन्दी, Español, Polski.
3. On the dashboard: press **Skip ahead 2½ quiet hours** in the demo banner. The due dose becomes missed and the house goes quiet. Turn on notifications first to get the push.
4. Press **Knock** on the dashboard, then answer **I am fine** on the machine.

No microphone? Use **Type instead** and **Pretend someone spoke** on the machine.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:3000, in-memory store, offline spirit replies
npm test           # node:test unit tests (status, knock, i18n, painted stage)
```

With the in-memory store, two households are ready to open: `/home/KITCHEN1` (a dose due now, one new message; its family view is `/family/FAMILY01`) and `/home/KITCHEN2` (an evening dose missed: the dim "missed" kitchen). They are seeded the first time their code is opened.

Every external service is optional. Copy `.env.example` to `.env.local` to add Postgres (Neon), Azure AI Foundry (gpt-5-mini, gpt-4o-mini-tts, gpt-4o-transcribe-diarize) and Web Push keys. With none set, the app still works end to end: an in-memory store, canned multilingual replies with keyword dose detection, and the browser's own speech synthesis and recognition.

## Stack

Next.js 15 (App Router) and TypeScript, plain CSS with tokens, Neon Postgres via the Vercel marketplace, Vercel functions and a daily Vercel cron, Web Push (VAPID), Azure AI Foundry models called only from the server with per-IP rate limits, a daily hard cap and deterministic fallbacks. Fonts: Atkinson Hyperlegible (designed for low vision), Fraunces, VT323.

## Built with Kiro

The `.kiro/` folder is the project's brain: steering per language and for elder UX, six feature specs (one generated and implemented end to end by Kiro), product-specific hooks, a custom agent, a workspace skill, and a Kiro power we wrote (`kiro-power/elder-voice-companion`). **[KIRO.md](KIRO.md)** tells the whole story honestly, with the raw Kiro CLI logs in `docs/kiro-logs/`.

## Sources

Statistics: [ACL 2023 Profile of Older Americans](https://www.acl.gov/sites/default/files/Profile%20of%20OA/ACL_ProfileOlderAmericans2023_508.pdf), [ONS Census 2021](https://www.ons.gov.uk/peoplepopulationandcommunity/birthsdeathsandmarriages/ageing/articles/profileoftheolderpopulationlivinginenglandandwalesin2021andchangessince2011/2023-04-03), [WHO Commission on Social Connection 2025](https://www.who.int/news/item/30-06-2025-social-connection-linked-to-improved-heath-and-reduced-risk-of-early-death), [India Ageing Report 2023 via PARI](https://ruralindiaonline.org/library/resource/india-ageing-report-2023), [WHO 2003 on adherence](https://www.who.int/news/item/01-07-2003-failure-to-take-prescribed-medicine-for-chronic-diseases-is-a-massive-world-wide-problem).
Folklore: [Britannica: domovoy](https://www.britannica.com/topic/domovoy), [RAE: duende](https://dle.rae.es/duende), [Brownie (folklore)](https://en.wikipedia.org/wiki/Brownie_(folklore)), [Hob (folklore)](https://en.wikipedia.org/wiki/Hob_(folklore)), [Kuladevata](https://en.wikipedia.org/wiki/Kuladevata).
Answering machines: [Smithsonian NMAH, PhoneMate Model 400](https://www.si.edu/object/telephone-answering-machine:nmah_1292439).
Full notes with quotes: [docs/RESEARCH.md](docs/RESEARCH.md).

## License

MIT. See [LICENSE](LICENSE).
