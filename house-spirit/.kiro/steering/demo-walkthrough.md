---
inclusion: manual
---

# Demo walkthrough (run with `/demo-walkthrough` or `#demo-walkthrough`)

Use this when recording the video, rehearsing a judge demo or checking a deploy by hand. The full script is `VIDEO_SCRIPT.md`; the automated one is the `walk-demo` skill. It takes under 3 minutes.

1. Open `https://kiroween-house-spirit.vercel.app/demo` at 1440x900. A fresh sample house is seeded: her phone on the left, the family view on the right.
2. 0:00 On her phone tap **Is this a trick?**, paste "Dear customer, your account will be BLOCKED today. Update KYC now: bit.ly/kyc-upd8" and tap **Check**. The trickster looms at the window for 1.5 seconds, the lantern flares, and the spirit says it is a trick and what to do. The family view shows **A trick was turned away** with a Call button.
3. 0:40 Switch the language to हिन्दी and tap the lantern. Say or type "रवि को फ़ोन करो". The spirit asks first and shows Yes and No. Nothing opens until Yes. Switch back to English and ask for music: it asks first too.
4. 1:10 Open the medicine card and tap **Yes, I took it**. The arc on the family view fills in. Press **Skip ahead 2½ hours**: the brief says a dose is not confirmed. Press **Remind her now**: the card returns on her phone and is spoken.
5. 1:40 In the Ask box type "Did she take the tablets today?". The answer lists what the spirit looked at and does not invent a dose.
6. 2:05 On a phone open `/setup` and create a house. Type the 8-digit code at `/pair` on a second screen. The lantern is lit on her phone.
7. 2:25 Close on `.kiro/specs/trick-check`, `tests/guard.test.ts` and `npm test`.

Things that look broken but are not: the family view says her phone is offline until her phone has been opened once. A second "Ask if all is well" within 5 minutes is refused on purpose.
