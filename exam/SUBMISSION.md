# Submission draft

**Name:** Exam
**Tagline:** One room. One blank paper. Eighty minutes. One question.

## What it is
A short puzzle game you sit inside. An invigilator states three rules once, asks "Any questions?" and leaves. The paper looks blank. Other candidates talk, one fragment of advice is wrong, and breaking a rule empties your seat. Solo in 5 to 10 minutes, or a shared link for up to eight people on one server clock.

## How to play
- Solo: open the page, press **turn over your paper**.
- Group: press **Sit with others**, choose 10, 20 or 80 minutes, share the link. Candidate 1 begins the sitting.

## How Kiro was used
See [KIRO.md](KIRO.md): a feature spec and task execution that produced the group-room server and 55 tests, a bugfix spec with fail-first regression tests (58 in total), six steering files with fileMatch inclusion, four hooks, a validated custom agent with the Playwright MCP server, and every run logged verbatim in `kiro-log/`.

## Tech
Plain HTML, CSS and ES modules, WebAudio, one Vercel serverless endpoint over a pure state machine, Neon Postgres when `DATABASE_URL` is set.
