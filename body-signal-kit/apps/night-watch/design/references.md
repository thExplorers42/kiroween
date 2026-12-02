# Night Watch: references for the design reset

Job to do: someone worried about snoring (theirs or a partner's) wants to know, in the morning, what the night
sounded like and whether anything is worth taking to a doctor. Researched 2026-12-02 with web search/read and
headless screenshots of the live sites.

| # | Reference | Link | What we take |
|---|---|---|---|
| 1 | Snore Timeline (app + site) | https://snoretimeline.com/ | The whole night as one horizontal sound timeline you tap to play; hour ticks under it. Hero is a phone showing "Last night, at a glance" with three plain rows (Asleep, Snoring, HRV) and a change vs. baseline. Big white sans headline on near-black, two-line subhead, store buttons. Privacy as a feature row ("100% Private"), not a warning. |
| 2 | SnoreSnap | https://www.snoresnapapp.com/ | Navy night palette that is still bright: white headline, lilac accent, high-contrast body. Snore Score ring plus a coloured bar timeline. Floating card "Audio stays on this device" next to the phone: privacy as a benefit. What to avoid: the eyebrow pill, three tick-boxes of reassurance and the "Not a medical device" line under the CTA (exactly what our owner banned). |
| 3 | SnoreLab | https://www.snorelab.com/how-snorelab-works and UI breakdown https://screensdesign.com/showcase/snorelab-record-your-snoring | The category leader: results screen is a colour-coded intensity graph over the night with recordings you play from it, and a Snore Score. The breakdown notes the results dashboard is overwhelming; an at-a-glance summary first is the fix. We lead with one sentence ("You snored for 1 h 38 m"), graph second, list third. Recording screen is distraction-free. |
| 4 | Sleep Cycle, Nighttime Sounds | https://sleepcycle.com/the-app/sounds | Big editorial serif headline ("Listen In on Your Nighttime Noises") on white with warm photography. Proof that a sleep app can be light and confident in the morning. Taken for variant B (Morning): serif display, cream ground, the night shown as a dark band inside a light page. "Who's snoring?" labelling idea for later. |
| 5 | Rise Science | https://www.risescience.com/ | Huge heavy sans headline, black ground, one warm gradient sun, one purple glow line. A dark product can feel energetic, not gloomy. Taken: one confident accent and generous type scale; not taken: the purple gradient. |
| 6 | Pokémon Sleep | https://www.pokemonsleep.net/en/ | "Something fun to look forward to when you wake up." A character turns the morning result into a reward. Result screen: big time asleep, score ring, a stepped graph, bright rounded cards. Taken for variant C (Ghost): one friendly character who "kept watch", rounded bold type, bright cards on midnight blue. |
| 7 | Oura, Sleep Score | https://ouraring.com/blog/sleep-score/ | Calm, warm, human photography, restrained type, numbers explained in plain words. Taken: score and contributors in plain sentences, not jargon; restraint. |
| 8 | ShutEye | https://shuteye.ai/ and https://apps.apple.com/us/app/shuteye-sleep-tracker-sound/id1490078804 | Sleep report = quality score + cycle graph, with selected snoring clips you can listen to and share. Taken: clips as first-class "moments" you play from the report. |
| 9 | Dribbble, "Sleep Tracker Mobile iOS App Design" | https://dribbble.com/shots/27690411-Sleep-Tracker-Mobile-iOS-App-Design | "Turns the night into a readable story": the hypnogram along the night timeline so a 3 AM event is obvious without digging. Taken: events pinned directly on the timeline with their clock time, not in a separate legend. |
| 10 | Dribbble, Nexila "Sleep Tracking App Design" | https://dribbble.com/shots/27038716-Sleep-Tracking-App-Design | Soft dark cards, rounded 24 px corners, a single accent per metric. Taken: one colour for snoring, one for pauses, nothing else coloured. |

## What all the good ones share (and the old Night Watch did not)

- **One number or sentence first.** Every result screen leads with a single figure (score, time asleep, snoring time) before any chart.
- **The night is one horizontal strip with hour ticks**, events pinned on it, tap to play. Nobody shows a tape counter or VHS OSD.
- **Clips are the emotional payoff.** "Hear yourself" is the hook (Snore Timeline, Sleep Cycle, SnoreLab). That is where our spooky seasoning belongs: playing a clip feels like reviewing night-cam footage.
- **Bright, legible dark UI**: near-white text on navy or black, one or two saturated accents. No grey-green mono, no pixel fonts.
- **Privacy is a benefit line**, never a paragraph. Medical wording is "worth mentioning to a doctor", never a diagnosis and never a disclaimer badge.
- **Desktop shows the product big**: a phone or a large live card beside a short headline, not a narrow column.

## Reference code: Skills Atlas exhibits (round 2, read-only)

Read in `/Users/saurabh/a/kiroween-briefs/ref/skills-atlas/apps/`. Techniques borrowed, no content.

| Exhibit | What it is | What we took |
|---|---|---|
| `afterimage` (Emil Kowalski motion) | Motion studies with a design contract (`DESIGN.md`) of measured values | Motion values: ease-out `cubic-bezier(0.23, 1, 0.32, 1)`, presses scale to 0.97, hover only under `(hover: hover) and (pointer: fine)`, reduced motion means no autoplay and values jump. Fonts self-hosted as latin `woff2` with their OFL files. One colour source per surface ("colour comes only from the avatars"); for us colour comes only from the two event kinds (snoring, possible pause). |
| `measure` (Taste Skill site, Arcolo) | A finished espresso bar site checked by the skill's finish gate | Photograph-led first screen with nothing printed on photographs except where a scrim guarantees contrast; a type pairing per site (we deal one per variant: Figtree; Instrument Serif + Geist; Bricolage + Figtree); fonts in a local `fonts/` folder with `font-display: swap`; credits in one place. |
| `clean-room` (UIZZE anti-ui-slop) | The same flight tracker built twice, slop vs. crafted, with a "quick count" read from the rendered DOM | The quick count as a self-check: one accent per role, radii on a scale, no emoji in controls, no glass, no decorative gradients, one label per action. Product composition rule: "the connection goes first" became "the night's one sentence goes first, then the timeline, then the clip". Red and green only for status, always with words. |

## Launch review folded in (round 2)

From `LAUNCH_REVIEW.md` (fresh-user walkthrough) and two skills applied to the clip only:

- **The hero moment is your own night at 03:12.** Every morning screen opens on the clip stamped `03:12:xx AM` (27 s of quiet, then a gasp), not on a stats table. It is the one real scare in the first minute, and it is true: hearing your own breathing stop.
- **No demo front door.** The first screen's primary action is `Start tonight`. A quiet text link, `Hear a night first`, is the only way to a recorded night, and nothing in the UI says sample, demo or simulated.
- **Doctor printout is the primary button** on every morning screen (`Print for your doctor`); variant Morning also shows the plain black-on-white sheet beside the clip on desktop. No disclaimers anywhere, including the sheet.
- **A reason to come back:** a week strip (quiet stretches per night, Sat to Fri) and `4 nights in a row`, plus "two fewer than Monday" in the summary sentence.
- **No tiny grey mono caps** in the product chrome. Mono survives only inside the footage OSD, at 14-15 px, white with a shadow.
- **analog-found-footage-horror** (tenets): locked security-cam language, a timestamp burned in, a mundane space made wrong, less monster and more implication. Our version: an IR still of an ordinary bedroom, a counter that keeps climbing (`QUIET 24 S`) while nothing moves, then the gasp.
- **footage-effects** (digital glitch "subtle" and chromatic aberration rules): the gasp lands as a 0.25 s hit only, never a grade: a short tear and RGB split on the footage layer, a 35% flash, deterministic (driven by clip time), and never over the OSD text. Bloom keeps the soft knee (0.55-0.85) from `src/footage/ir.ts`. Under reduced motion only the flash remains.

## Imagery (round 2)

All photographs in `design/variants/assets/` were generated with FLUX.2-pro on our Azure AI Foundry deployment, pre-rendered and compressed to WebP with `cwebp`. Nothing is generated at page load. No stock photos were used. Prompts are recorded in the generation script kept in the session scratchpad and summarised here:

- `bedside-night`, `bedside-night-tall`: calm bedroom at night, phone glowing on an oak nightstand, warm lamp, moonlight (Moonlit hero).
- `morning-bedroom`, `morning-nightstand-tall`: bright morning, sun through linen, phone and coffee on the nightstand (Morning hero).
- `ghost-cutout`: a handmade white felt ghost toy photographed on deep navy (Night light hero, masked into the page, and its avatar). A real crafted object, not a drawn character. Scene prompts that put the felt ghost beside a bed, phone or lantern were all refused by the FLUX content filter (BingBlockList_Prompt), so the studio cutout is the only ghost image.
- `ir-bedroom`, `ir-bedroom-close`: infrared baby-monitor stills of a sleeping bedroom, the base layer of the clip player. The IR sound band from `src/footage/ir.ts` is rendered live on top (screen blend), so the earlier footage look survives inside playback only.

Fonts in `design/variants/fonts/`: Figtree, Geist, Geist Mono, Instrument Serif, Bricolage Grotesque (latin subsets from Google Fonts), all SIL Open Font License 1.1.

## Screenshots captured during research

Headless captures (1280×900) of the live sites were taken for reference only and are not committed: Snore Timeline, SnoreSnap,
Sleep Cycle sounds, Rise, Oura sleep score, Pokémon Sleep, SnoreLab.
