---
inclusion: fileMatch
fileMatchPattern: ["public/**/*.css", "public/**/*.html"]
---

# Design system: Hollowmere Borough Council

The form is a believable, slightly dull public-sector service. The only haunted thing on the page is Edith, the ghost from the Familiar kit. Follow the layers in `../../../.kiro/skills/haunted-ui/SKILL.md`: nothing in the form's content layer is spooky.

- Tokens on `:root` in `public/styles.css`: council teal `#0d4d4b`, gold rule `#f5d77a`, paper `#f4f2ec`, card `#ffffff`, text `#1c1c1a`, muted `#575a55`, error `#b3261e`, focus yellow `#ffcf3f` with a black inner ring.
- Type: Atkinson Hyperlegible, 17px body, 24px section headings, labels bold. Inputs 46px tall with a 2px border.
- One question per row on phones, conditional sections slide in under a teal left rule (250ms, disabled under reduced motion).
- Errors: red left rule, bold. Edith rewrites them in place and the fix stays bold. The error summary at the top of the page is never rewritten.
- Ghost accent for Edith: `--familiar-accent: #f5d77a` on `--familiar-ink: #102b2a`.
- Run `node ../../kit/bin/ui-check.mjs public` after UI changes. A hook does this on save.
