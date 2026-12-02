# Elder voice companion

Lessons from building The House Spirit, a voice companion for grandparents who live alone, packaged so any app for older adults can use them.

## What it covers
- `elder-ux-audit`: walk a screen in a real browser (Playwright MCP) at phone width and check it against the elder UX rules: target size, text size, one primary action, no gesture-only controls, contrast, reduced motion, every spoken line also shown as text.
- `add-language-station`: add a language end to end: a persona grounded in that culture's folklore with sources, every UI and spoken string, a keyword list for "I took it" and "help", browser voice fallback tag, steering file, and parity tests.
- `count-voice-not-words`: measure "signs of life" with an on-device energy detector that reports seconds of voice per minute and never stores or sends audio.

## Where to start
Say "audit this screen for older users" or "add Tamil as a language" and the matching skill activates. The steering file `elder-ux.md` is the rule set the audit checks against.
