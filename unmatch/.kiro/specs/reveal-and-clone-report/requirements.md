# Requirements: Reveal and Clone Report (Act 3)

## Introduction

The scare pays off and turns useful. The chat ends with "It's you.", then the user gets a personal Clone Report: how exposed their profile is, exactly which details the clone used and where each came from, one-tap fixes, the red flags to watch for, and where to report. The report is a card the user can save or share as a PNG made on the device. Copy follows `design-tone.md`; red flag wording follows `red-flags.md`; any number follows `scam-facts.md`.

## Glossary

- **Detail**: one thing a scammer could lift from the profile. Kinds: `photo_background`, `photo_reuse`, `job`, `town`, `routine`, `pet_name`, `family`, `preference`, `interests`, `name_age`.
- **Source**: where a Detail came from: `photo`, `prompt1`, `prompt2`, `prompt3`, `job`, `town`, `interests`, `name_age`.
- **Exposure score**: 0 to 100, computed in `src/lib/exposure.ts` from the Details found.
- **Fix**: an action that reduces exposure, keyed to a Detail kind.

## Requirement 1: Reveal sequence

**User story:** As a user who just got spooked, I want a clear, short reveal, so that the story lands and I know what happens next.

1.1 WHEN the user taps "Who are you?" THE SYSTEM SHALL switch to the near-black reveal theme and show the user's unwarped photo beside the clone face for 1.5 s, then merge them.
1.2 THE SYSTEM SHALL then show the headline "It's you." in Instrument Serif and the line "Everything it said came from your profile."
1.3 THE SYSTEM SHALL show the primary button "See your Clone Report" within 3 s of the reveal starting, and SHALL allow tapping it at any point to skip the animation.
1.4 WHERE `prefers-reduced-motion` is set THE SYSTEM SHALL show the reveal as a single static frame with the same copy.
1.5 THE SYSTEM SHALL restate "Your photo never left this device." on the reveal screen.

## Requirement 2: Clone inventory

**User story:** As a user, I want to see exactly which of my details the clone used and where it found them, so that I know what to change.

2.1 THE SYSTEM SHALL build the inventory from the Profile and from the `uses` tags on clone chat messages.
2.2 THE SYSTEM SHALL list each Detail with: a plain label, the exact text it came from (quoted, with the matched part highlighted), its Source tag ("Prompt 1", "Job", "Photo"), and one line on how a scammer would use it.
2.3 THE SYSTEM SHALL detect `routine` from time and day phrases (e.g. "Sunday", "at 9", "every morning"), `pet_name` from "my dog/cat X" phrases, `family` from relatives' mentions (e.g. "grandmother"), and `preference` from specific likes ("oat flat white, extra hot").
2.4 THE SYSTEM SHALL always include `photo_reuse` when a photo exists, and `photo_background` with the note "Check your photos for street signs, your car, your workplace or your home."
2.5 IF a Detail kind is not found THEN THE SYSTEM SHALL leave it out rather than show an empty row.
2.6 For the sample profile THE SYSTEM SHALL find at least: `routine` (Sunday farmers market at 9, long run), `pet_name` (Biscuit), `family` (grandmother's pan), `preference` (oat flat white, extra hot), `job`, `town`, `interests`, `name_age`, `photo_reuse`.

## Requirement 3: Exposure score

**User story:** As a user, I want one number that tells me how much I give away, so that I can see it go down when I fix things.

3.1 THE SYSTEM SHALL compute an exposure score from 0 to 100 with `src/lib/exposure.ts` and show it as a large number with a label: 0 to 29 "Low", 30 to 59 "Moderate", 60 to 100 "High".
3.2 WHEN the user applies a Fix THE SYSTEM SHALL recompute the score and animate the change (or update instantly under reduced motion).
3.3 THE SYSTEM SHALL explain the score in one line: "Based on {n} details a stranger could copy from your profile." The score SHALL NOT be presented as a measured probability.

## Requirement 4: One-tap fixes

**User story:** As someone who is not technical, I want fixes I can do in one tap, so that I actually do them.

4.1 THE SYSTEM SHALL show a Fix under each Detail where one exists: crop identifying backgrounds (`photo_background`), remove employer or exact town (`job`, `town`), rotate to photos not used elsewhere and run a reverse image search (`photo_reuse`), rewrite prompts to drop exact times, days, pet and family names (`routine`, `pet_name`, `family`, `preference`).
4.2 WHEN the user taps a Fix THE SYSTEM SHALL apply it to the in-memory profile preview (e.g. "Physiotherapist" becomes "Healthcare", "Portland, OR" becomes "Pacific Northwest", "my dog Biscuit" becomes "my dog") and mark the Detail as fixed.
4.3 THE SYSTEM SHALL offer "Undo" for each applied Fix.
4.4 THE SYSTEM SHALL make clear that fixes change the preview only and that the user must make the same changes in their real dating apps, with a short "How to" line per Fix.
4.5 THE SYSTEM SHALL include the reverse image search tip: "Search your own photos on Google Lens or TinEye to see where else they appear."
4.6 THE SYSTEM SHALL list the `pet_name` and `family` Fixes with the note "Pet names and family details are common security-question answers."

## Requirement 5: Red flags and reporting

**User story:** As a user, I want to know what a scam looks like and where to report it, so that I can act if it happens.

5.1 THE SYSTEM SHALL show the ten red flag categories from `red-flags.md` with name, why it matters and what to do, using the exact strings in `FLAGS`.
5.2 THE SYSTEM SHALL highlight the categories that the user's own exposed Details make easier (e.g. `interests` -> `mirroring`, `routine` -> a staged "chance" meeting) in a "What a scammer would try with your profile" list.
5.3 THE SYSTEM SHALL show reporting resources for the user's country first, guessed from `navigator.language` and the profile town, with a selector to change it: US (FTC reportfraud.ftc.gov, FBI ic3.gov), UK (Report Fraud / Action Fraud), India (cybercrime.gov.in, helpline 1930), Australia (Scamwatch), Canada (Canadian Anti-Fraud Centre).
5.4 THE SYSTEM SHALL also always show "Report the profile in the dating app" and "If money has moved, call your bank now."
5.5 THE SYSTEM SHALL show a statistic only if it has a verified source per `scam-facts.md`, with the year and a link to the source.
5.6 THE SYSTEM SHALL link to Check a match with the primary button "Check a real match".

## Requirement 6: Shareable card

**User story:** As a user, I want to share my result, so that friends and family check their profiles too.

6.1 THE SYSTEM SHALL render a 1080x1350 PNG card on a canvas with the score, label, top three exposed Detail kinds, the pitch line, and the site URL.
6.2 THE SYSTEM SHALL exclude the user's photo from the card unless the user turns on "Include my photo" (off by default).
6.3 WHEN the user taps "Share card" THE SYSTEM SHALL use `navigator.share` with the PNG file where supported, else download it as `clone-report.png`.
6.4 THE SYSTEM SHALL NOT upload the card or send it to any server.
6.5 THE SYSTEM SHALL offer "Start over", which clears the profile, revokes the photo URL and returns to Welcome.

## Requirement 7: Readability and accessibility

**User story:** As a reader in my sixties, I want the report easy to read, so that I can follow it without zooming.

7.1 THE SYSTEM SHALL use body text of at least 17px, contrast of at least 7:1 for report body text, and tap targets of at least 48px.
7.2 THE SYSTEM SHALL give the score a text alternative ("Exposure score 72 out of 100, High").
7.3 THE SYSTEM SHALL not rely on colour alone to show fixed vs not fixed (use a check icon and the word "Fixed").
