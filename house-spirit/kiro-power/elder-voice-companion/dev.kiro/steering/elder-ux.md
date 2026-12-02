---
inclusion: auto
name: elder-ux
description: Rules for interfaces used by older adults (large targets, plain words, one action, slow speech). Use when building or reviewing screens for elders, grandparents or low-vision users.
---

# Elder UX rules

- Touch targets at least 64 by 64 CSS pixels on the elder's screen; 48 is the floor anywhere else.
- Body text at least 22px on the elder's screen. Use a face designed for legibility (Atkinson Hyperlegible).
- One primary action per screen, visibly bigger than anything else. Secondary actions look secondary.
- Taps only. No swipes, long presses, drags or double taps are required for any function.
- No jargon: never "sync", "server", "upload", "AI", "data", "app". Say what happens in the room.
- Every spoken line is also shown as text, large, in an aria-live region.
- Speech is slow (rate about 0.9) and short: two sentences, under 35 words.
- Contrast at least 4.5:1 for text, 3:1 for large text and controls. State is never shown by colour alone.
- prefers-reduced-motion turns off looping motion; the screen still makes sense without it.
- Errors are spoken and shown in plain words with what to do next. The elder never sees an error code.
- Nothing frightening: no sudden sounds, no red full-screen alarms on the elder's device.
