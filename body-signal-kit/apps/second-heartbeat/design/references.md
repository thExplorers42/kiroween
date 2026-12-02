# References for the Second Heartbeat design reset

Job to be done: someone wound up wants to feel calmer in about two and a half minutes. The two heartbeats are the hero; the breathing guide is the pacer. What each reference does well, and exactly what we take.

| # | Reference | Link | What we take |
|---|---|---|---|
| 1 | Apple Mindfulness / Breathe (watchOS, iOS) | https://support.apple.com/guide/watch/start-a-reflect-or-breathe-session-apd371dfe3d7/watchos | The breath is one shape that grows on the in-breath and shrinks on the out-breath; no gauge, no numbers needed. Soft overlapping translucent petals on near-black. One word on screen ("Breathe in"). We take: a single luminous breathing form with the phase word inside it (Variant A), and 4 s grow / 6 s shrink with a sine-eased plateau. |
| 2 | Calm "Breathe Bubble" | https://www.calm.com/breathe, https://support.calm.com/hc/en-us/articles/360000069973 | A bubble you watch "and the breath follows". Deep blue gradient skies, one big serif headline, white pill button. We take: night gradient that is blue and bright, never brown or muddy; a light pill as the only primary button; large, airy serif. |
| 3 | Headspace (brand system, illustration) | https://blakecrosley.com/guides/design/headspace, https://liztran.fyi/headspace:-brand-systems, https://developer.apple.com/news/?id=fkfnhq8u | Rounded friendly characters (two dots for eyes), flat warm palette (orange, coral, peach, sage), no pure black. "Funnel a stressed user to content in 1-2 taps." We take: Variant C's two heart characters and warm peach ground; one tap from first screen into the session. |
| 4 | Oura app (2024-26 redesign, Today / Vitals) | https://ouraring.com/blog/new-oura-app-experience/, https://support.ouraring.com/hc/en-us/articles/4410656562579-Heart-Rate-Graph | One big number per card, thin precise lines, generous white space, data that reads in a glance ("Top Stories" for your body). We take: Variant B's clean daylight cards, a large tabular number beside each trace, hairline structure instead of grids. |
| 5 | Welltory (camera PPG measurement) | https://screensdesign.com/showcase/welltory-heart-rate-monitor, https://help.welltory.com/en/articles/4412277 | The fingertip-on-camera flow is the product's hook; it uses animated explainers instead of text for finger placement, and its weakness is too little live feedback while measuring. We take: show the live pulse trace the moment the finger is down; explain placement with a picture, not a paragraph. |
| 6 | Gentler Streak (Apple Design Award 2024, Social Impact) | https://developer.apple.com/news/?id=3m0ht22s | Health data with a kind tone and a friendly character (Yorhart); never guilt. We take: the coach line praises and invites ("Follow it down"), never warns. |
| 7 | Endel | https://endel.io/ | Generative visuals that react to your heart rate, minimal chrome, one shape on a colour field. We take: the visual is alive and driven by the signal, not decoration. |
| 8 | Dribbble: "Becalm - Breathing app" (Filippo Zanfini) | https://dribbble.com/shots/9781692-Becalm-Breathing-app-UI-Design | Single centred breathing circle, big phase word, minimal timer; soft gradient ground. We take: the count lives inside the circle, the timer is quiet at the top. |
| 9 | Dribbble: "Pulso - Heart Rate Monitor App", "GlowPulse - heart-rate monitor for macOS" | https://dribbble.com/shots/27881126-Pulso-Heart-Rate-Monitor-App, https://dribbble.com/shots/27437394-GlowPulse-Heart-rate-monitor-for-macOS | A glowing PPG line with a leading dot and the BPM set big next to it. We take: the leading dot at the pen position and a soft glow on the night variant only. |
| 10 | Dribbble tag "breathing app ui" (Kris Anfalova "Meditation Mobile App", strangehelix "freud v3 Meditation Timer States") | https://dribbble.com/tags/breathing-app-ui | Timer states as one soft blob with rounded type; muted pastel grounds with one strong accent. We take: the progress through Before, Breathe, After as a thin three-part bar, not lamps and labels. |

## What we explicitly leave behind (from the chart-recorder build)
- Mono uppercase engraved labels everywhere, salmon ECG grid, enamel keys: reads as a lab instrument, not a calm app.
- Four lines of explanation plus three info columns on the first screen.
- "Demo", "Not medical", "Pen 1 / Pen 2" jargon in the product UI.

Kept as an idea, made soft: the vertical distance between the two traces shows how far apart the hearts are, and closes as you sync.

## Waveform realism
All variants draw a photoplethysmography (PPG) pulse, not an ECG spike: a fast systolic upstroke, rounded peak, a small dicrotic notch, a second diastolic bump, then a slow decay. Your heart rate rises a little on each in-breath and falls on each out-breath (respiratory sinus arrhythmia), with slight baseline wander. The other heart is steadier and slower.

## Round 2: Skills Atlas exhibits (read-only code at kiroween-briefs/ref/skills-atlas/apps)

| Exhibit | What we read | What we took |
|---|---|---|
| afterimage (Emil Kowalski motion) | `DESIGN.md`, `app/globals.css` | One easing set used everywhere: `--ease-out: cubic-bezier(.23,1,.32,1)` for presses and entrances, `--ease-in-out: cubic-bezier(.77,0,.175,1)` for on-screen moves. Presses scale to 0.97 in 140-160 ms; hover styles only under `(hover: hover) and (pointer: fine)`; reduced motion means no autoplay and values jump, opacity stays. Tabular digits for every changing number. Colour comes from the subject only (there the avatars, here the two hearts); the surfaces stay neutral. |
| measure (Taste Skill, "Arcolo") | `README.md`, `fonts/fonts.css`, `assets/img/credits.json` | Self-hosted fonts in a `fonts/` folder with one `fonts.css` and the OFL note; real photographs as the hero with nothing printed on them; every image pre-rendered to webp at the sizes used; credits kept in one place, not on the page. |
| clean-room (UIZZE anti-UI-slop) | `README.md`, `DESIGN.md`, `src/lib/count.ts` | The "quick count" as a self-check on each screen: one accent hue per variant beyond the two heart colours, radii on a stated scale, no emoji in controls, no glass, no gradient used as decoration, no second label for one action. One primary action per screen, states named in words. |

## Round 2: imagery
All imagery is generated with FLUX.2-pro on Azure AI Foundry, pre-rendered and compressed to webp in `design/variants/assets/`. No stock photographs are used, so no third-party credits are needed. Nothing is drawn from CSS or SVG shapes except the data (pulse traces, breathing ring and curve).

| File | Prompt idea | Used in |
|---|---|---|
| `assets/glass-hearts.webp` | Two hand-blown glass hearts on a moonlit windowsill, one warm coral glowing, one pale mint and ghostly | A first screen; blurred as A's session backdrop |
| `assets/fingertip.webp` | A hand on a sage phone, fingertip at the camera with the torch glowing red through it, daylight linen (third attempt; the first two put the finger in the middle of the phone) | B first screen |
| `assets/felt-pair.webp` | A red felt heart beside a small felt ghost hugging a mint felt heart, peach paper backdrop | C first screen and session (a second "asleep" pose was refused by the content filter three times, so C reuses this one) |

Fonts are self-hosted in `variants/fonts/` (latin subsets of Fraunces, Inter, Newsreader, Geist, Bricolage Grotesque, DM Sans; SIL OFL 1.1) through `variants/fonts/fonts.css`.

## Round 2: launch review folded in (LAUNCH_REVIEW.md)
- The camera is the front door: every first screen shows the live camera view (a fingertip over lens and torch turns the frame red and it brightens on each beat) with your own pulse trace, and the one primary button is "Start with my camera". The no-camera path is a quiet text link, "No camera? Breathe along anyway". No "demo" anywhere.
- No hand-twitch note, studies paragraph, disclaimers or mono caps.
- One playful scare in the first minute: the other heart is not on the first screen (only hinted). It arrives when breathing starts, with its trace starting mid-screen. A: "It came back." over a flickering mint ring. B: a mint banner. C: the felt ghost says "Boo!" and the screen reads "Boo. Missed me?".
- A reason to come back: the other heart remembers you ("Third night in a row").
- Extra evidence: `variants/*-arrival-390.png` shows the arrival moment for each variant.

## Round 2, second pass (2 Dec 2026): Heartlines, Paper hills, Moon log

User feedback on Round 1: Moonrise (A) was calm but "too AI generated" (rendered glass hearts, glow); Two hearts (C) was cute. Every Round 2 variant keeps the moonlit calm, drops every render, and draws its hero from the pulse model (`round2/lib/pulse-model.js`, a port of the engine's PPG demo signal, the coach's sync rules and the estimator's quality labels).

| Reference | Link | What we take |
|---|---|---|
| Skills Atlas: Papercraft (xikhar/papercraft) and its Folded Earth exhibit | https://raw.githubusercontent.com/xikhar/papercraft/main/skills/papercraft/SKILL.md, https://skills-atlas-smoky.vercel.app/papercraft/ | Paper is made in code: flat printed fills, thin lighter cut edges, layered shadows coloured by the world, never blur or glow; calm motion. R2-B's hills follow this (`lib/paper-ridge.js`). |
| Skills Atlas: Stop Making UI Slop / Unslop UI (Clean Room, Plain exhibits) | https://raw.githubusercontent.com/uizze/uizze/main/skills/anti-ui-slop/SKILL.md, https://raw.githubusercontent.com/felipebasurto/unslop-ui/main/skills/unslop-ui/SKILL.md | Finish gate on each screen: one primary action, no eyebrows/badges, no gradient as decoration, chart without legend clutter (R2-C labels lines with the characters themselves, not a legend). |
| Skills Atlas: Signet exhibit (`apps/signet/src`, motion and light) | https://skills-atlas-smoky.vercel.app/signet/ | Characters that feel alive with almost nothing: two pill eyes, their own blink rhythm with occasional double blinks (`blinkAt` in pulse-model.js), a look direction toward the other character. |
| Unknown Pleasures cover (Peter Saville, from CP 1919 pulsar plots) | https://en.wikipedia.org/wiki/Unknown_Pleasures | A real signal read as a landscape of ridges. R2-B makes the two pulse traces into hills; the near ridge is you, the far ridge is the other heart. |
| Tearaway (Media Molecule) | https://en.wikipedia.org/wiki/Tearaway_(video_game) | Cute cut-paper characters living in a paper world; R2-B's paper heart and paper ghost ride their own pulse like a boat on a swell. |
| Apple Health heart-rate chart (range bars, not a single number) | https://support.apple.com/guide/iphone/view-health-data-iph5ecc8a5f8/ios | Honest numbers: R2-C draws your rate with an error band (±bpm from the estimator's quality) and greys the number when the signal is shaky. |
| Oura app trends (calm data on warm paper) | https://ouraring.com/blog/new-oura-app-experience/ | R2-C's light "moon paper" palette and one serif headline per screen; data first, decoration none. |

What each Round 2 variant takes from Round 1: the moonlit navy and the serif breathing word from 1 (Moonrise); faces, the ghost character and the speech bubble from 3 (Two hearts). The glass hearts and FLUX images are not used anywhere in Round 2.
