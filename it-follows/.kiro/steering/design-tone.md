---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.tsx", "src/**/*.css"]
---

# Design and tone

The app should feel like a good step tracker that happens to be haunted. Plain, exact, a little cold. The fear comes from the slow certainty of It, not from gore or jump scares.

## Look

Palette, type, layout and motion live in `design-system.md` (sodium brutalism). This file covers words.

## Copy rules

- Plain and short. One idea per line.
- Sentence case everywhere, including buttons and headings. "Start walk", not "Start Walk".
- No em dashes. Use a full stop, a comma or a colon.
- Numbers with units: `1.8 km`, `3 h 20 min`, `7,000 steps`. Use the formatters in `src/lib/stats.ts` (`fmtDist`, `fmtDuration`, `fmtInt`).
- Say the lead personally. The big numeral already gives the distance, so the sentence says where and when: "It is on Rose Street, on the walk you took on Tuesday." and "If you rest, It reaches you Thursday evening."
- Scary but kind. Never shame the user for resting, missing a goal, or being caught. Rest is part of walking.
  - Good: "It caught up while you rested. Walk 1 km to lose it."
  - Good: "A quiet day. It used it."
  - Bad: "You got lazy." "You failed your goal." "Pathetic."
- No exclamation marks in haunting copy. Calm, flat statements are scarier.
- "It" is the follower's name: always capitalised ("If you rest, It reaches you Thursday evening", "Find it" is the one button exception because it reads as a verb phrase), "Its" for the possessive. One name per thing: never "the follower", "something" or "the entity" in the UI.
- Every user-facing string about It must have a calm mode variant that is neutral and factual, with no threat in it:
  - Normal: "It is standing where you stopped."
  - Calm: "It caught up with you."
  - Normal: "If you rest, It reaches you Thursday evening."
  - Calm: "If you rest, It catches up Thursday evening."
  - Normal: "Nothing is following you. Yet."
  - Calm: "Nothing is following yet."
- Keep both variants next to each other in the component (for example `calm ? '...' : '...'` inside a helper in `src/lib/copy.ts`) so a reviewer can see they both exist.

## Originality

All visuals are original. Do not reuse the 2014 film's title treatment, poster typography, characters, stills or music. No silhouettes of people walking toward camera. It is never shown as a figure: only a cold ring, the dark stretch where the lamps went out, and an empty camera frame that logged motion.

## Layout

See `design-system.md`. Mobile first at 390 px, 44 px targets, safe-area insets respected.
