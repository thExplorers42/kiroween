# Tasks

- [x] 1. SelfieCamera component (`src/components/SelfieCamera.tsx`) _R1.1-R1.6_
  - Props: `{ onCapture(url: string): void; onUnavailable(reason: 'denied' | 'none' | 'error'): void; onCancel(): void }`.
  - getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false }).
  - Video shown mirrored (`transform: scaleX(-1)`), `playsInline muted autoPlay`, object-fit cover inside a 3:4 frame (class `cam`), with an oval guide overlay whose eye line matches TEMPLATE_EYES from `src/components/PhotoCrop.tsx` (eyes at x 0.4/0.6, y 0.4).
  - Shutter button (aria-label "Take photo"), cancel button. Capture draws the cover-fitted, mirrored frame into a 768x1024 canvas, toBlob jpeg 0.9, URL.createObjectURL.
  - Map NotAllowedError/SecurityError to 'denied', NotFoundError/OverconstrainedError/no mediaDevices to 'none', else 'error'.
  - Stop all tracks on unmount and after capture.
  - Styles: add `.cam`, `.cam video`, `.cam-guide`, `.cam-bar`, `.shutter` to `src/styles/app.css` (white UI, accent `var(--accent)`, shutter 72px white ring).
- [x] 2. Onboarding: photo step uses SelfieCamera, falls back to upload + sample photo; name/age step; two prompts with suggestion chips. _R1, R2_
- [x] 3. Deck restyle (Swipe polish) and top-pick card. _R3_
- [x] 4. Chat: early timestamps, wrapping quick replies, converging header portraits. _R4_
- [x] 5. Reveal as composite strips, report link, Scam check tab. _R5_
