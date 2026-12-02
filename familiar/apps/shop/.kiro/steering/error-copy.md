---
inclusion: fileMatch
fileMatchPattern: ["**/requirements.md", "**/bugfix.md", "public/*.js"]
---

# Error copy rules (Familiar conventions)

Wisp, the ghost guide, is compiled from the specs by `familiar build`. These conventions are what the compiler reads.

- Under each `### Requirement N: Title` heading, add `<!-- familiar: anchor="#section-id" title="Short friendly title" -->`. The anchor is the id of the part of `public/index.html` that requirement is about. Add `when="..."` (second person, like `when="you choose Tracked 48"`) for parts that only appear after an earlier choice.
- Each error the checkout can raise is an EARS criterion: `IF <condition>, THEN THE Checkout SHALL show the error "<CODE>: <message>"`. Keep the code-style original: it is what support staff search for, and Wisp shows it behind an "original" button.
- Under that criterion add `- Fix: <what the customer should do, with the exact format or an example>` and `- Field: #input-id`. Wisp may joke; the fix may not.
- Optional `- Hint: <tip>` under any criterion becomes a tip in the guided tour.
- Run `npm run familiar:check` after editing specs and `npm run familiar:audit` after editing `public/*.js`.
