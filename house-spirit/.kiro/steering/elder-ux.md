---
inclusion: fileMatch
fileMatchPattern: ["app/home/**", "components/**"]
---

# Elder UX rules

These rules apply to her phone (`/home/[code]`, `/pair`) and to any component it uses. The family dashboard may be denser, but shared components must still meet them.

## Hard rules

- **Touch targets at least 64 by 64 CSS pixels,** with at least 16 px between targets. The lantern button is far larger (at least 40 percent of the shorter screen side).
- **Text at least 22 CSS pixels** on her phone. Button labels at least 28 px.
- **One primary action per card.** On the home screen it is the lantern (tap to talk). On a medicine card it is "I took it". On a trick check it is "Check". Shortcuts (Call, Is this a trick?, My medicines) and everything else are secondary and visually quieter.
- **Bottom sheets, not modals.** Medicine, trick check, treats and requests open as a bottom sheet with a large Close button she can always reach. No other modals, except the first "tap to wake the spirit" card needed to unlock audio.
- **Her yes first.** Calling, opening music or directions needs a clear "Yes" and "No" button, both 64 px or more. Nothing opens silently.
- **No jargon.** Not "sync", "upload", "notification", "settings", "AI", "error", "scam" in her UI copy. Use "message", "talk", "reminder", "the family", "trick".
- **Tap only.** No long press, swipe, pinch, double tap, drag or hover.
- **Slow speech.** TTS speed about 0.9, browser fallback `rate = 0.9`. Pause about 400 ms between sentences.
- **High contrast.** WCAG AA at minimum, 7:1 for button labels. Never colour alone: the verdict shows a word (Trick, Be careful, Looks fine) as well as a colour, and the lantern flare is never the only signal.
- **Reduced motion honoured.** Under `prefers-reduced-motion: reduce`, the lantern does not flicker or flare (show a steady glow and the verdict word), and nothing loops.
- **Every spoken line is also shown as text,** large, for as long as it plays and 5 seconds after.
- **The trick flare is under one second,** then the lantern calms and says what to do.

## Denied or missing permissions always have a plain fallback

- **Microphone denied or missing:** show a typing box and the shortcut buttons, plus one plain line from `lib/i18n.ts` saying how to fix it. The app stays fully usable by tapping.
- **Reminders (notifications) denied or unsupported:** say so in plain words (`remindersDenied`, `remindersIos`), keep the in-app medicine card working, and record the state with a `reminders` event. Never nag.
- **Paste blocked:** show `pasteFailed` and the typing box.
- **No AI key, no network:** the offline lines work. Never show a raw error.
- **Speech output blocked:** the text on screen is the answer.

## Also

- No scrolling on the home screen at phone sizes, portrait or landscape. Sheets may scroll inside.
- Keep the screen awake with the Wake Lock API where supported.
- Respond to a tap within 100 ms with a visible pressed state.
- Feedback for every action, spoken and shown: "Listening", "Thank you, noted", "Playing your treat".
- Language changes only through the one language control, never through a hidden menu.

## Checklist for a change to her phone

1. Can a person with shaky hands hit it? (size and spacing)
2. Can a person with poor eyesight read it at arm's length? (size and contrast)
3. Does it need anything other than a tap?
4. Does it work with reduced motion, no microphone and no reminders?
5. Is there exactly one primary action on the card?
6. Is every word in `lib/i18n.ts` and translated in en, hi and es?
