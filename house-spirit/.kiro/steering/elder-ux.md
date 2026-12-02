---
inclusion: fileMatch
fileMatchPattern: ["app/home/**", "components/**"]
---

# Elder UX rules

These rules apply to the grandparent device (`/home/[code]`, `/pair`) and to any component it uses. The family dashboard may be denser, but shared components must still meet them.

## Hard rules

- **Touch targets at least 64 by 64 CSS pixels.** The main button is far larger (at least 40 percent of the shorter screen side). Keep at least 16 px between targets.
- **Text at least 22 CSS pixels.** Button labels at least 28 px. The LCD clock at least 64 px tall.
- **One primary action per screen.** On the device it is the huge button (TALK, or I TOOK IT when a dose is due). Everything else is secondary and visually quieter.
- **No jargon.** Not "sync", "upload", "notification", "settings", "AI", "error". Use "message", "talk", "light", "the family".
- **Tap only.** No long press, swipe, pinch, double tap, drag, or hover. The tuning dial turns by tapping its left and right halves or the station names; dragging it is an extra, never required.
- **Slow speech.** TTS speed about 0.9, browser fallback `rate = 0.9`. Pause about 400 ms between sentences.
- **High contrast.** WCAG AA at minimum, AAA (7:1) for button labels and the LCD. Do not use colour alone: the message light also shows the word "MESSAGE" and the button also changes its label.
- **Reduced motion honoured.** Under `prefers-reduced-motion: reduce`, reels do not spin (show a static "playing" marker instead) and the message light glows steadily instead of blinking.
- **Every spoken line is also shown as text,** large, on screen, for as long as it plays and 5 seconds after.

## Also

- No scrolling on the device screen at tablet or phone sizes, portrait or landscape.
- No modals except the first "tap to wake the spirit" overlay needed for audio autoplay.
- Never show a raw error. Show a friendly line from `lib/i18n.ts` and keep the button working.
- Keep the screen awake with the Wake Lock API where supported.
- Respond to a tap within 100 ms with a visible pressed state and a short click sound.
- Feedback for every action, spoken and shown: "Listening", "Thank you, noted", "Playing your message".
- Language and spirit change only through the tuning dial, never through a menu.

## Checklist for a device component change

1. Can a person with shaky hands hit it? (size and spacing)
2. Can a person with poor eyesight read it at arm's length? (size and contrast)
3. Does it need anything other than a tap?
4. Does it work with reduced motion?
5. Is every word in `lib/i18n.ts` and translated in all four languages?
