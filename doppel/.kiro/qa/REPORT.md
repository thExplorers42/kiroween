# QA report: Doppel production walk

- Date: 2 Dec 2026
- URL: https://kiroween-doppel.vercel.app (production, as instructed; nothing deployed)
- Viewports: 390x844 for every screen, 1280x800 for landing and play
- Method: Playwright MCP. Fresh browser profile. The hosted-room friend used a second, isolated browser context (separate storage, so it had no host token).
- Screenshots: `.kiro/qa/<step>-<screen>-<width>.png`
- Final state: Delete everything run twice (once after the walk, once after an extra inbox check). `localStorage` and `sessionStorage` empty. Room BAYA5 returns 404 from `/api/rooms/BAYA5` and shows "This room is gone." No room is left.

## Result per ship-check step

| Step | Result |
|---|---|
| 5.1 Landing | PASS |
| 5.2 Play the demo loads Mara, anatomy | FAIL |
| 5.3 Draft and copy | FAIL |
| 5.4 Inbox, reduced motion | PASS (with a note) |
| 5.5 Solo game | PASS (meter check not applicable, see note) |
| 5.6 Hosted room, two tabs | PASS |
| 5.7 Delete everything | FAIL |
| 6 Console | PASS (no errors, no React key or hydration warnings) |
| 7 Tap targets and horizontal scroll | FAIL (tap targets), PASS (no horizontal scroll) |
| 8 Report | this file |

## Failures

### F1. Copy line says "drafted with my Doppel" and is optional
- Screen: /draft, 390 px (`5.3-draft-390.png`, `5.3-copy-390.png`)
- Saw: clipboard text was `yeah i think so, just might be a bit late tho\n· drafted with my Doppel`. A checkbox "Add "drafted with my Doppel" when copying" is on and can be turned off. The Copy button says only "Copy".
- Expected: text ends with a new line and exactly "drafted with Doppel", no opt out, and the button states the line before the tap (consent rule 6).
- Spec: escalation-and-replacement tasks 13.1 (Fix OI-1); organ-mouth-drafting task 2 (Fix OI-1); consent-and-labelling task 3.2 (marked done in the spec, but production does not match).

### F2. Organ labels missing or reworded
- Screens: /draft ("Written by the mouth"), /inbox ("twin · gpt-5.4-mini"), /anatomy (plate captions "I. Memory ... VII. Gut")
- Expected: "Fig. 5 · Mouth, gpt-5.4-mini" (or the offline label), and figure numbers matching the plate (1 Ear, 2 Gut, 3 Memory, 4 Tongue, 5 Mouth, 6 Voice box, 7 Heart). The anatomy plate numbers Memory as I and Gut as VII.
- Spec: organ-mouth-drafting tasks 3.2 and 3.3 (Fix OI-2); consent-and-labelling task 1 (labels), status line says draft caption, anatomy and inbox are still open.

### F3. Tap targets under 44 px at 390 px
- /draft: six tone chips (shorter, warmer, say yes, say no kindly, buy me time, funnier) are 40 px high. The copy-label checkbox is 20x22. The read-aloud voice select is 41 px high. The "Build your own" link is 19 px high.
- /inbox: "use what Mara really sent" is 40 px high.
- /settings: "Read the three rules again" link is 42 px high.
- Landing, anatomy (excluding the fixed tab bar), play, solo game and room screens: none under 44 px.
- Expected: 44 px or more (design system; `--tap`).
- Spec: escalation-and-replacement task 11 (haunt toggle, `var(--tap)`, 11.22) covers only the haunt control. No task covers the draft chips, checkbox, select or inline links. Gap: needs a new task. Closest: organ-mouth-drafting task 2 (the checkbox goes away with F1).

### F4. Delete everything does not return to the landing page
- Screen: /settings, 390 px (`5.7-delete-step1-390.png`, `5.7-delete-done-390.png`)
- Saw: after "Yes, delete everything", `doppel.*` keys were removed and the page showed "No twin", but the URL stayed at /settings after 3.5 s on both runs.
- Expected: "Gone." status, then `router.replace("/")` after 1.5 s when no rooms failed (consent rule 10).
- Spec: consent-and-labelling task 5.4 (Fix OI-10, marked done).
- Passed: every `doppel.*` key removed, the hosted room was deleted on the server (404), and the friend tab and a fresh load showed "This room is gone."

## Notes (not failures)

- N1. Step 5.2 "Play the demo" goes to /play, and Mara is only loaded after "Look at Mara's" on /anatomy or by using the demo on /play. The anatomy then shows seven organs, numbered, with no empty cells. Fine, but the ship-check wording assumes the button loads Mara straight into the anatomy.
- N2. Step 5.5 expects the replacement meter to move after a solo round where the twin was picked. The app does not show the meter for the demo twin and the counters `friendGuesses` and `friendPickedTwin` stay 0 in practice modes. This follows the Learned taste rule and escalation-and-replacement task 4.3 ("Demo_Twin changes no counter"). The ship-check wording should be updated. The fool count did update: "round 2 of 5 · fooled 1" after picking the twin.
- N3. Step 5.4 with reduced motion: html `data-haunt` was `off`. The twin's draft (82% like Mara, gpt-5.4-mini) appeared whole, with no partial text at 150 ms, 400 ms or 1.2 s. Jo's incoming messages still arrive one at a time, which the spec allows (task 6.4: 500 ms then 1300 ms). The day-1 demo inbox does not pre-type, so pre-typing itself was not exercised.
- N4. Revealed answer cards print the twin's text twice in the DOM text (the "double" card). Looks like a visually hidden duplicate for the double exposure. Check that screen readers do not read it twice. No spec task found.
- N5. Hosted room timing: friend's question reached the host in 1.8 s, the friend's guess reached the host in under 1 s, the host's answer reached the friend in under 8 s (loop was mis-specified, see screenshots `5.6-room-friend-guess-390.png`). The joined state reached the host within 2.5 s. The friend-side answer arrival was not timed precisely.

## Console

- Errors: 0 on every page.
- Warnings: 33 in total, all one kind: "resource ... .css was preloaded using link preload but not used within a few seconds" on /play, /anatomy and other routes. No React key or hydration warnings.
- Not a spec failure. Worth a task: stray CSS preloads from Next on routes that do not use those chunks.

## Horizontal scroll

None. `scrollWidth` equals `clientWidth` at 390 on landing, anatomy, draft, inbox, play, solo, room (host and friend) and settings, and at 1280 on landing and play. The tone-chip row on /draft clips "say no, kindly" at the right edge (it scrolls inside its own row).

## Screenshots

5.1-landing-390, 5.1-landing-1280, 5.2-demo-390 (play), 5.2-anatomy-390 (empty), 5.2-anatomy-mara-390, 5.3-draft-390, 5.3-copy-390, 5.4-inbox-390, 5.4-inbox-twin-draft-reduced-390, 5.5-solo-question-390, 5.5-solo-reveal-390, 5.5-solo-fooled-390, 5.5-play-1280, 5.6-room-host-390, 5.6-room-friend-join-390, 5.6-room-friend-ask-390, 5.6-room-host-joined-390, 5.6-room-host-question-390, 5.6-room-friend-guess-390, 5.6-room-friend-reveal-390, 5.6-room-host-reveal-390, 5.7-settings-390, 5.7-delete-step1-390, 5.7-delete-done-390, 5.7-room-gone-friend-390, 5.7-room-gone-reload-390.
