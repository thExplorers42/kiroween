# Composite flow (Round 2 #5 "Composite" with Round 1 #2 "Swipe" polish)

## Introduction
A first-time user makes a dating profile (selfie + two prompts), swipes a real-feeling deck, matches with a
"top pick" that is quietly built from their own profile, chats with it, then sees the reveal (the match's face
assembled strip by strip from their selfie) and a report of what a romance scammer could copy. The concept must
be visible on screen without explanation text.

## Requirements

### R1 Selfie capture with a no-hardware path
User story: as a first-time user I want to take a selfie or choose a photo, so my match can be built from my face.
1. WHEN the photo step opens AND the browser supports getUserMedia THE SYSTEM SHALL offer "Take a selfie" which opens the front camera in a 3:4 frame with an oval face guide.
2. WHEN the user presses the shutter THE SYSTEM SHALL capture the frame, mirrored as the user saw it, cropped to the 3:4 guide, at 768x1024, as an on-device blob URL.
3. IF camera permission is denied, no camera exists, or getUserMedia throws, THEN THE SYSTEM SHALL close the camera, say "Camera is off. Choose a photo instead." and show the upload and sample-photo options. It SHALL never leave a black frame or a spinner.
4. THE SYSTEM SHALL always offer "Choose a photo" (file input) and "Use a sample photo" as alternatives.
5. WHEN the camera view unmounts THE SYSTEM SHALL stop every media track.
6. THE SYSTEM SHALL never upload the photo.

### R2 Short profile
1. THE SYSTEM SHALL ask for first name and age (18-99) on one step, and two prompts on the next, with tap-to-fill answer suggestions so the step can be done without typing.
2. WHEN the profile is complete THE SYSTEM SHALL replace the onboarding history entry so Back from the deck does not reopen an empty form.

### R3 The deck knows you
1. Each card SHALL show how many interests it shares with the user, rising card by card.
2. The top-pick card SHALL show the user's own prompt answer, word for word, and a face that is a blend of a stranger and the user.

### R4 Chat that arrives early
1. WHEN the user sends a message THE SYSTEM SHALL show the match's reply with a timestamp earlier than the user's message and the label "before you said it".
2. Quick replies SHALL wrap onto lines and never be cut off at 320px width.
3. The match photo at the top of the chat SHALL move closer to the user's face with each exchange.

### R5 Reveal and scam check
1. The reveal SHALL assemble the match's face strip by strip (hair, eyes, nose, mouth, chin), each strip switching from the stranger to the user's selfie and labelled "from your selfie".
2. The reveal SHALL show the early-timestamp transcript and lead to "What a scammer could copy" (the clone report).
3. The paste-a-chat scam checker SHALL be a main tab ("Scam check") reachable at #/check at all times.
