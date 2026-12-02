# Requirements: Onboarding and Deck (Act 1)

## Introduction

Act 1 sells the costume. The user lands in what looks like a real dating app called Kindred, either as the sample profile Jordan or as a profile they make in under a minute. They swipe a deck of plausible people. The deck slowly gets closer to home and ends on the clone card.

## Glossary

- **Profile**: the user's name, age, town, job, three prompt answers, interests, and optional photo.
- **Persona**: a fictional Act 1 match from `src/data/personas.ts`.
- **Clone card**: the last card in the deck, built from the Profile by `buildClone` (see uncanny-match spec).
- **Wrongness**: integer 0 to 4 that drives palette and effects (see design-tone steering).

## Requirement 1: Start as the sample profile

**User story:** As a judge with two minutes, I want to start immediately as a ready-made profile, so that I see the whole story without filling in a form.

1.1 WHEN the app loads THE SYSTEM SHALL show the Welcome screen with a primary "Continue as Jordan" button and a secondary "Make your own" link.
1.2 WHEN the user taps "Continue as Jordan" THE SYSTEM SHALL load `SAMPLE_PROFILE` from `src/data/sample.ts` and open the Deck within 300 ms.
1.3 THE SYSTEM SHALL use a bundled sample photo for Jordan so the clone face works without any upload.
1.4 WHEN the sample profile is active THE SYSTEM SHALL show a small "Sample profile" badge in the deck header so the user knows these are not their details.

## Requirement 2: Make your own profile

**User story:** As a curious user, I want to make my own profile, so that the clone is built from me and the ending hits harder.

2.1 WHEN the user taps "Make your own" THE SYSTEM SHALL show a four-step onboarding: Photo, Basics, Prompts, Interests, with a step indicator.
2.2 THE SYSTEM SHALL require first name (1 to 40 chars), age (18 to 99), town (1 to 60 chars) and job (1 to 60 chars) on the Basics step.
2.3 THE SYSTEM SHALL offer at least six prompt questions and require exactly three answers of 1 to 200 characters each.
2.4 THE SYSTEM SHALL require between 3 and 8 interests chosen from chips or typed (each up to 30 chars).
2.5 WHEN a required field is invalid THE SYSTEM SHALL keep the Next button disabled and show one short inline hint under the field.
2.6 IF the user skips the photo THEN THE SYSTEM SHALL use a neutral silhouette and still build the clone with a Canvas2D silhouette treatment.
2.7 WHEN onboarding completes THE SYSTEM SHALL store the Profile in memory only and open the Deck.

## Requirement 3: On-device photo crop

**User story:** As a privacy-minded user, I want my photo to stay on my phone, so that I can try the app without handing over my face.

3.1 WHEN the user picks a photo THE SYSTEM SHALL decode it in the browser and show it inside a face-oval mask that can be dragged and pinch-zoomed.
3.2 WHEN the user confirms the crop THE SYSTEM SHALL render the cropped region to a 512x640 canvas and keep it as an in-memory `ImageBitmap` and object URL.
3.3 THE SYSTEM SHALL show the line "Your photo stays on this device. We never upload it." on the Photo step.
3.4 THE SYSTEM SHALL NOT send the photo, or any data derived from it, over the network, and SHALL NOT write it to any browser storage.
3.5 IF the file is not an image or is over 15 MB THEN THE SYSTEM SHALL show "That file didn't work. Try a JPG or PNG." and keep the user on the Photo step.
3.6 WHEN the user restarts the experience THE SYSTEM SHALL revoke the photo object URL and release the bitmap.

## Requirement 4: Swipe deck

**User story:** As a user, I want a deck that feels like a real dating app, so that I believe it before it turns.

4.1 THE SYSTEM SHALL show one card at a time with the next card peeking behind it, each with photo, name, age, distance, job, one prompt and up to three interests.
4.2 WHEN the user drags a card past 30% of the card width or flings it faster than 600 px/s THE SYSTEM SHALL animate it off screen and record like (right) or pass (left).
4.3 WHEN the drag is released below the threshold THE SYSTEM SHALL spring the card back to center.
4.4 THE SYSTEM SHALL always show visible Pass and Like buttons that do the same as a swipe.
4.5 WHERE `prefers-reduced-motion` is set THE SYSTEM SHALL disable drag rotation and use a short fade for card exits.
4.6 THE SYSTEM SHALL support keyboard: Left arrow passes, Right arrow likes, and both buttons are focusable with visible focus rings.
4.7 THE SYSTEM SHALL deal 6 Persona cards followed by the Clone card, regardless of like or pass choices.

## Requirement 5: Escalation through the deck

**User story:** As a user, I want each card to feel slightly closer to me, so that the clone card feels like the end of a slope, not a cliff.

5.1 THE SYSTEM SHALL set Wrongness to 0 for cards 1 and 2, and 1 for cards 3 to 6.
5.2 THE SYSTEM SHALL give each Persona card one more of the user's interests than the card before it (card 1 shares none, card 2 shares one, and so on), up to 5 interests shown.
5.3 THE SYSTEM SHALL decrease displayed distance across cards so the final Persona is under 3 km and the Clone card is under 1 km.
5.4 WHEN the Clone card is shown THE SYSTEM SHALL set Wrongness to 2.

## Requirement 6: Clone card

**User story:** As a user, I want the last card to be uncannily perfect, so that I feel the hook.

6.1 THE SYSTEM SHALL show the Clone card with the reversed name, the user's age, "Less than 1 km away", a "98% match" badge, the user's three exact prompt answers and the user's interests.
6.2 THE SYSTEM SHALL render the Clone card photo with the `UncannyFace` component from the uncanny-match spec.
6.3 WHEN the user likes the Clone card THE SYSTEM SHALL show "It's a match" with the primary button "Say hi" that opens the Chat.
6.4 IF the user passes on the Clone card THEN THE SYSTEM SHALL bring it back once with the caption "Are you sure? You two have everything in common." and only the Like action enabled, labelled "Give them a chance".
