# Demo walk and elder UX audit

Date: 2026-12-02, about 15:30 UTC. Target: https://kiroween-house-spirit.vercel.app (production). Browser: Playwright MCP (Chromium, headless, no microphone). No code was changed.

Demo household made for this run: `POST /api/demo {"tz":"Asia/Kolkata"}` returned 201 with `{ code: "DR4JPXZN", deviceCode: "KUKU2QZK" }`.

- Kitchen machine: `/home/KUKU2QZK`
- Family dashboard: `/family/DR4JPXZN`

Screenshots are in `docs/qa/shots/`.

## Job 1: walk-demo skill

| Step | Result | Evidence |
| --- | --- | --- |
| 1. Fresh demo house | PASS | 201 with `code` and `deviceCode` as described. |
| 2. Machine at 390x844 | PASS, with one note | The greeting caption appeared within 1 s of tapping "Wake the spirit": "Good afternoon, Asha. Hob is here, keeping watch. 1 new message." The LCD showed `12:34` and `MSG 1`. The big button read "I took it / Time for Metformin". `scrollWidth` was 390, so nothing overflowed sideways. Tapping the big button gave "Thank you. I have marked Metformin as taken. I will tell the family." Tapping Messages gave "Your granddaughter Priya left you a message.", then the caption "PRIYA: Hi Nani! I passed my driving test today...". Each station greeted in its own language: हिन्दी "नमस्ते, Asha जी। रखवाला यहीं है, सब ठीक है।", Español "Buenas tardes, Asha. Aquí está el duende, vigilando.", Polski "Dzień dobry, Asha. Domowik czuwa nad domem.", then English again. Note: the dose reminder says "Press the big button when you have taken it." It does not offer the spoken "say I took it" option that voice-and-tone.md asks for (this is open task 13 in medicine-reminders). Screenshot: `shots/en-390.png`. |
| 3. Dashboard at 390x844 and 1280x800 | PASS | Both widths show the hero "All is well in Asha's house. CALM" and "Machine online". Medicines show "2 of 4 taken" and "Metformin 12:32, Taken 12:34", so the dose taken on the machine appears. "Last voice heard: 54 minutes ago" and the hour strip from 0:00 to 18:00 are shown. Priya's message shows "Played 12:35". There is no horizontal overflow (`scrollWidth` 390 and 1280). After pressing "Skip ahead 2½ quiet hours" the hero reads "Asha may need you. 2 things noticed. ALERT", with the alerts "The house has gone quiet: No voice heard near the machine for 3 hours" and "Asha has not confirmed Vitamin D". Screenshots: `shots/family-390.png`, `shots/family-1280.png`, `shots/family-after-skip-1280.png`. |
| 4. Knock | PASS | I knocked as "Priya". The dashboard showed "Knock sent at 15:09. Waiting for a reply." and "Knock again in 4:59". The machine showed `KNOCK` on the LCD and the big button read "I am fine" 3.0 s after the knock, well inside the 20 s limit. The caption read "Your granddaughter Priya is knocking. Are you alright? Press the big button if you are fine." After I tapped the button, the machine said "Thank you. I will tell the family." and the dashboard showed "Replied at 15:09, by button." Screenshots: `shots/device-knock-390.png`, `shots/family-after-knock-1280.png`. |

Console errors: none on any page (machine, dashboard at both widths, landing page). The only console entries were warnings that a CSS file was preloaded with `link preload` and not used within a few seconds. Page errors: none.

### Notes from the walk

- `browser_resize` in this MCP session changed the screenshot size but not the layout viewport: `innerWidth` stayed 390 after resizing to 820. Every measurement at other sizes was therefore taken in a fresh browser context with the viewport set directly. Treat any 820-wide screenshot taken through `browser_resize` as unreliable.
- After the Hindi station was used, the household language stayed Hindi. Later visits showed the wake overlay in Hindi ("रखवाले को जगाइए"). This is expected, but scripts that look for "Wake the spirit" by text break. Selecting `.wake-overlay button` works in every language.

## Job 2: elder UX audit of `/home/KUKU2QZK`

This audit used the elder-voice-companion power's `elder-ux-audit` skill, with `references/measure.js` extended to also return positions, contrast and the LCD box. It ran after waking the machine, at 390x844 and 820x1180, on the English and Hindi stations. Landscape (844x390 and 1180x820) and reduced motion were checked as well.

Measured controls on the machine face:

| Control | 390x844 | 820x1180 | Label size |
| --- | --- | --- | --- |
| Big button | 148 x 148 | 210 x 210 | "Talk" / "बोलिए" 29.25 px, sub-line 16 px |
| Messages / संदेश | 81 x 84 | about 160 x 84 | 15 px (390), 19 px (820) |
| Talk or Stop side button | 81 x 84 | about 160 x 84 | 15 px (390), 19 px (820) |
| Stations (4) | 74 to 76 x 64 | about 170 x 64 | name 19 px, frequency 18 px |
| Type instead / लिखकर बताइए | 161 x 64 | same | 20 px |
| Movement tier: Full / Calm / Still | 72 to 87 x 64 | same | 22 px |
| Demo controls (2) | 196 x 44, 186 x 44 | same | 15 px |

| Rule | Result | Evidence | Fix |
| --- | --- | --- | --- |
| Touch targets at least 64x64 | FAIL (demo only) | Every machine control is at least 64 px. The two demo buttons, "Pretend someone spoke" and "See both sides at once", measure 196x44 and 186x44. | Give the demo buttons a 64 px minimum height, or hide them until the demo flag is set. |
| Big button at least 40% of the shorter side | FAIL | At 390x844 the button is 148 px, which is 38% of 390 (the rule needs 156 px). At 820x1180 it is 210 px, 26% of 820 (needs 328 px). In landscape it is 210 px at 844x390 (54% of 390, PASS) and 210 px at 1180x820 (26%, FAIL). The size seems capped at 210 px. | Size the button from `min(100vw, 100vh)` with no fixed 210 px cap, so it is at least 40% of the shorter side, about 330 px on an iPad portrait. |
| At least 16 px between targets | FAIL | At 390 the stations sit at x 40, 118, 196, 276, each 74 to 76 wide, leaving a 4 px gap. Messages ends at x 113 and the big button starts at 121, an 8 px gap. The big button ends at 269 and the side button starts at 277, another 8 px gap. | Use a 16 px gap on the dial and between the three main buttons. At 390 that means slightly narrower side buttons or the side buttons placed below the big one. |
| Text at least 22 px | FAIL | The caption passes: 22 px at 390 and 26 px at 820. Below 22 px are the station names (19 px) and frequencies (18 px), the "Next: Vitamin D at 14:14" sub-line on the big button (16 px), the microphone note (18 px), "Type instead" (20 px) and the demo panel text (13 to 15 px). The results are the same in Hindi. | Raise the station names, the sub-line, the microphone note and "Type instead" to 22 px. Devanagari needs it most: "अगली दवा: Vitamin D, 14:14 बजे" at 16 px is hard to read. |
| Button labels at least 28 px | FAIL | The big button label passes at 29.25 px. Side button labels are 15 px at 390 and 19 px at 820 ("Messages", "Talk", "Stop", "संदेश", "रोकिए"). Station labels are 19 px. | Set the side button labels to 28 px, or at least 22 px with an icon if 28 px will not fit at 390. |
| LCD clock at least 64 px tall | FAIL | The clock element is 42 px tall (font 46.8 px) at 390 and 58 px tall (font 64 px) at 820. At 820 the last digit touches the right edge of the LCD window (`shots/hi-820.png`). | Make the clock at least 64 px tall at every width, and give the LCD window room so no digit is clipped. |
| One primary action | PASS, with a note | The big button is clearly the primary action and the side buttons are quieter. Below the machine there are still four more controls: "Type instead", the Movement tier (Full / Calm / Still) and the demo panel. | Hide the Movement tier on real (non-demo) households, or move it to the family dashboard. |
| No jargon | PASS, with notes | None of the banned words (sync, upload, notification, settings, AI, error) appear. "Microphone is off. The spirit cannot hear the room." and "Movement" are mild. The demo panel stays in English on the Hindi station ("Demo controls", "Pretend someone spoke", "Voice activity is counted on this device and sent as seconds per minute"), which breaks the "every word in four languages" check. | Translate the demo panel strings in `lib/i18n.ts`. On real households, word the microphone note in the elder's terms, for example "I cannot hear the room. Tap the big button to talk." |
| Tap only | PASS | Stations change on one tap, and every flow in Job 1 was done with single taps. No long press, swipe or drag was needed. |  |
| Slow speech | Not measured | Headless Chromium has no audio output, so the speech rate could not be measured. Captions appeared for every line. | Check by ear on a real tablet. |
| High contrast (AA, AAA for labels and LCD) | PASS, with one marginal item | Big button label 8.17:1, side labels 12.61:1, caption 11.09:1, LCD 9.9:1, selected station 11.04:1, "Type instead" 13.86:1. Unselected station names (amber at 60% opacity on brown) are 5.37:1, which passes AA but falls short of the AAA level this rule asks for on buttons. The message light also shows a word and a count, and the big button changes its label, so colour is never used alone. | Raise the unselected station opacity to about 0.8 so they reach 7:1. |
| Reduced motion | PASS | With `reducedMotion: 'reduce'` set at load, `html[data-haunt]` is `off` and no element has an infinite animation. The reels and LED do not loop. If reduced motion is turned on after the page loads, the tier stays `full`, but a real device sets it before load. |  |
| Every spoken line shown as text | PASS | The greeting, dose reminder, confirmation, message intro, message body, station greetings and knock line all appeared as captions. |  |
| No scrolling | FAIL | Page height is 1219 px at 390x844 in English and 1176 px in Hindi. It is 1150 px at 844x390 and 1033 px at 1180x820. It fits only at 820x1180 (1180 px). The machine face fits on screen, but "Type instead", the Movement tier and the demo panel sit below it. | Leave only the machine face on the device screen. Move or collapse everything below it (the demo panel can stay on `/demo` only) so the page fits in one screen in both orientations. |
| No modals except the wake overlay | PASS | The only modal is the wake overlay. |  |
| No raw errors | PASS | None was seen. With no microphone, the machine showed a friendly line and the big button kept working. |  |
| Wake Lock | PASS (API present) | `'wakeLock' in navigator` is true. Whether the lock is actually held was not checked. |  |
| Pressed state within 100 ms | PASS | 60 ms after pointer-down, the big button's transform was `matrix(1,0,0,1,0,6)`, so it sank 6 px. The design steering says 5 px, a cosmetic difference. A click sound cannot be checked headless. |  |
| Language only through the dial | PASS | No language menu exists. The dial is the only way to change language. |  |

### Three fixes that matter most for an 80-year-old using it alone

1. **Make the big button bigger and keep the side buttons away from it.** It is 148 px on a phone and 210 px on a tablet, against a rule of 40% of the short side (156 px and 328 px). It sits 8 px from Messages and from Talk/Stop. Shaky hands that miss it hit Stop or Messages instead. This is the one action that confirms a dose and answers a knock.
2. **Raise the small text on the machine face to at least 22 px, and button labels to 28 px.** The text that says which medicine is due ("Next: Vitamin D at 14:14", "अगली दवा ...") is 16 px. The side button labels are 15 px on a phone. The station names are 19 px, and the clock is 42 px tall instead of 64 px. At arm's length on a kitchen counter, these are the parts she most needs to read.
3. **Fit the device on one screen with nothing below the machine.** On a phone the page is 1219 px tall for an 844 px screen, and in landscape on both sizes it scrolls. The extra controls (Movement tier, demo panel) are English-only on the Hindi station and are not for her. If the page scrolls, the big button can end up off screen.
