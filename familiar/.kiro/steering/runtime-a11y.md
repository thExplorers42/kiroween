---
inclusion: fileMatch
fileMatchPattern: ["kit/src/familiar.js", "apps/*/public/*.css", "apps/*/public/*.html"]
---

# Ghost runtime rules

- The bubble is a non-modal dialog. Opening it from the ghost button moves focus into it. A proactive offer (stuck, repeat error) must never steal focus; it announces itself through the polite live region instead.
- Escape closes the bubble from anywhere. Alt+Shift+G opens the menu from anywhere.
- Every rewritten error keeps the original text one activation away: a real `<button>` with `aria-expanded`, and the original in `title` for hover.
- Never trap focus, never block clicks on the page. The spotlight has `pointer-events: none`.
- `prefers-reduced-motion: reduce` disables float, hop, spin, enter and pop animations and smooth scrolling. `forced-colors: active` keeps borders visible.
- "Nap" silences proactive tips and persists. "Plain errors" turns rewriting off and persists. Both are reachable by keyboard from the menu.
- Tap targets at least 44px on touch. The bubble never covers the focused field on a 390px screen.
