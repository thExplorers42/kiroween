---
name: write-ghost-specs
description: Write or retrofit Kiro requirements so the Familiar ghost can tour them and rewrite their errors. Use when creating a spec for a form, checkout, signup or settings flow in a project with .kiro/steering/ghost-voice.md.
---

# Write specs the ghost can read

1. Write user stories from the user's side, first person: "As a tenant, I want to enter my rent the way my agreement shows it, so that I do not have to convert it." The ghost turns them into "Here you can enter your rent..." and "So you do not have to convert it."
2. One requirement per thing a user sees. Anchor each to the element id: `<!-- familiar: anchor="#rent" title="Your rent" -->`.
3. For conditional sections, write `WHEN <choice>, THE <System> SHALL reveal the <section>` and add `when="you rent your home"` to the anchor comment.
4. For every validation message, quote the exact string in an EARS criterion and add:
   - `- Fix:` literal, imperative, with an example. No jokes.
   - `- Field: #input-id`
5. Put user-facing jargon in a steering `## Glossary` (`- **Eligible rent**: the part of your rent the council can help with.`). Kiro-style component names with underscores stay out of the ghost's glossary automatically. So do spec definitions that mention code, paths or `#ids`. End a bullet with `<!-- familiar: private -->` to keep a term (a discount code, an internal rule) away from users.
6. In `tasks.md`, reference requirements with `_Requirements: 2.1, 2.3_`. The ghost only tours requirements with at least one ticked task.
7. Call `familiar_check`, then `familiar_explain`, and show the user the resulting tour.
