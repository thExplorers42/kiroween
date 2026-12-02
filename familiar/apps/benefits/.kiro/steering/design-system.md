---
inclusion: fileMatch
fileMatchPattern: ["public/**/*.css", "public/**/*.html"]
---

# Design system: Rentwise

Rentwise is a calm, trustworthy service for help with rent and council tax. It should feel like a good fintech app, not a hackathon prototype and not a council website. The only playful thing on the page is Wisp, the paper ghost from the Familiar kit, and only when something goes wrong. Follow the layers in `../../../.kiro/skills/haunted-ui/SKILL.md`: nothing in the form's content layer is spooky.

- Tokens on `:root` in `public/styles.css`: page `#f4f6f3`, card `#ffffff`, ink `#16231f`, secondary text `#55635e`, brand green `#0f6b52` (deep `#0a4a39` for the button shadow), mint `#dff3ea` with ink `#0b4f3d`, error `#c8331f` (text `#a3281a` on `#fdecea`).
- Type: Bricolage Grotesque 700/800 for headings (tight tracking), Inter 400/500/600 for everything else. Body 17px, hints 16px, never under 16px for anything a customer must read.
- Cards: white, 1px `#e2e8e4` border, 20px radius. One card per form section, numbered in a mint badge.
- Controls: inputs and selects 52px tall, 12px radius, 1.5px border; radio and checkbox options are full cards (52px+). Buttons are filled green, 14px radius, `0 4px 0 #0a4a39` shadow, full width on phones. Focus is a green ring.
- Layout: phones get a sticky step bar ("Step 2 of 5") under the header. From 960px, a sticky section nav sits on the left and the form card in the centre.
- Conditional sections slide in under a green left rule (250ms ease-out, off under reduced motion).
- Errors: a soft red box with a 4px red left rule. Wisp rewrites them in place and leaves room at the top-right for the peeking ghost. The error summary at the top of the form stays plain (`data-familiar-ignore`).
- No disclaimers, "demo" or "test" labels in the customer flow. The header's "Fill with common mistakes" and "Start over" buttons are the only demo affordance.
- Ghost look: `paper="#fffdf8" accent="#0f6b52" accent-ink="#ffffff" shadow="22 35 31"` on `<familiar-ghost>`.
- Run `node ../../kit/bin/ui-check.mjs public` after UI changes. A hook does this on save.
