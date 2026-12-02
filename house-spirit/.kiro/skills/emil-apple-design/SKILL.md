---
name: emil-apple-design
description: Physical, Apple-style feel for the kitchen machine's dial and buttons (press on pointer-down, critically damped springs, symmetric paths, reduced-motion fallbacks). Use when changing how the device's controls move or respond.
---

# Apple-style physics for the kitchen machine (project notes)

The full skill is not redistributed here because its licence is not stated upstream (see SOURCE.txt). These are this
project's own notes on how we apply it to `components/machine/` and `app/home/home.css`:

- Feedback on pointer-down, never on release: buttons sink by their own thickness on `:active` within 100 ms.
- The dial needle moves like a real needle: a critically damped spring (no bounce) because a tap carries no momentum.
- The big button presses 5 px, the side buttons 3 px: bigger objects travel further.
- Nothing locks input during motion; a second tap redirects.
- Reduced motion: the needle jumps, buttons still change shade on press, no looping motion.
- One haptic tick (navigator.vibrate(8)) on a station change and on "I took it", never on anything else.
