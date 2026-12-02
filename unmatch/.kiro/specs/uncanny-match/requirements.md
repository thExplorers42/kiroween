# Requirements: Uncanny Match (the clone)

## Introduction

The clone is the user, seen in a slightly wrong mirror. Its text is derived from the Profile and its face is derived on-device from the user's photo. It has to be close enough to be recognisable and wrong enough to be unsettling, without looking like a cheap filter.

## Requirement 1: Clone identity

**User story:** As a user, I want the perfect match to be built from my own details, so that I slowly realise it is me.

1.1 THE SYSTEM SHALL derive the clone's name by reversing the user's first name character by character and capitalising only the first letter (Jordan becomes Nadroj).
1.2 IF the reversed name equals the original name ignoring case (a palindrome such as Anna) THEN THE SYSTEM SHALL append an extra "h" so the clone name still looks different (Anna becomes Annah).
1.3 THE SYSTEM SHALL use only the first word of the user's name, trimmed, and use "You" if it is empty. WHERE `Intl.Segmenter` is available THE SYSTEM SHOULD reverse grapheme clusters so accented names (Zoë) and emoji survive.
1.4 THE SYSTEM SHALL give the clone the user's exact age, town, job, prompts and interests.
1.5 THE SYSTEM SHALL show the clone's distance as "Less than 1 km away" and match score as exactly 98%.

## Requirement 2: Face derivation

**User story:** As a user, I want the clone's face to be mine but subtly wrong, so that the card makes me look twice.

2.1 WHEN a user photo exists THE SYSTEM SHALL render the clone face from it on a WebGL canvas with: horizontal mirror, eyes enlarged by 8 to 12%, eyes pulled 4 to 6% closer together, and a cooler colour grade (less red, slight green lift, reduced saturation).
2.2 THE SYSTEM SHALL take eye positions from `Profile.eyes`, set from the oval crop guide dots (default eyes at 40% height, 32% and 68% width), without any network model. WHERE the `FaceDetector` API exists THE SYSTEM MAY refine them on the device.
2.3 IF WebGL is unavailable or context creation fails THEN THE SYSTEM SHALL render with Canvas2D: mirror, cooler grade via a multiply/overlay pass, and a radial scale of each eye region.
2.4 WHEN the WebGL context is lost THE SYSTEM SHALL switch to the Canvas2D renderer without a blank frame longer than one animation frame.
2.5 IF no user photo exists THEN THE SYSTEM SHALL render the silhouette with the same cool grade and eye glints.
2.6 THE SYSTEM SHALL do all face processing on-device and SHALL NOT read canvas pixels back for any purpose other than display.

## Requirement 3: Eyes that follow

**User story:** As a user, I want the clone's eyes to drift toward my pointer, so that it feels like it is watching.

3.1 WHILE the clone face is visible THE SYSTEM SHALL shift the iris region up to 3% of face width toward the pointer or last touch point, eased over about 400 ms.
3.2 WHEN no pointer event has happened for 3 s THE SYSTEM SHALL ease the eyes back toward the viewer (center).
3.3 WHERE device orientation is available and permitted THE SYSTEM MAY use tilt instead of pointer on mobile; it SHALL NOT prompt for permission just for this.
3.4 THE SYSTEM SHALL cap rendering at 60 fps and stop the render loop when the canvas is off screen (IntersectionObserver) or the tab is hidden.

## Requirement 4: Reduced motion and accessibility

**User story:** As a user who is sensitive to motion, I want the effect without movement, so that I can still follow the story.

4.1 WHERE `prefers-reduced-motion: reduce` is set THE SYSTEM SHALL render a single static frame with the warp and grade and SHALL NOT animate the eyes.
4.2 THE SYSTEM SHALL give the face canvas `role="img"` and an `aria-label` of "Photo of {cloneName}".
4.3 WHEN wrongness reaches 4 THE SYSTEM SHALL be able to render the unwarped user photo in the chat avatar for the reveal, using the same component with `intensity={0}` and `mirror={false}`.
