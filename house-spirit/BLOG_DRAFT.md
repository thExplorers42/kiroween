# We put a lantern on Mum's phone to keep the tricksters out, and Kiro wrote the guard

*Draft for the Kiroween 2026 Bonus Blog prize. Written as part of the Kiroween 2026 hackathon. The team will rewrite it in their own voice before publishing.*

## The problem we picked

My grandmother has a smartphone. It is full of tiny English menus and, every week, a text that says her bank account will be blocked unless she updates her KYC. The scam messages are written for exactly her: "share the OTP", "you won a prize, pay the processing fee", "your grandson is in trouble, send money now". Older people lose the most per case.

We started from **Maga** by Sidd (https://github.com/SiddarthAA/maga, MIT), a voice companion that lives on an elder's phone, talks in her language, remembers her medicines, blocks scam texts and tells the family when something is off. We loved the promise and rebuilt it as a web app a family can set up in two minutes on the phone she already has, with no app store and no account.

Then Halloween handed us the guard. On Halloween night, a carved lantern in the window keeps tricksters from the door. So the spirit on her phone is a lantern, and the tricksters are real. When she asks "Is this a trick?", a masked figure looms at her window for a second and a half, the lantern flares, the mask falls off the message, and she reads in big plain words: "This is a trick. A fake bank warning. Do not reply. Do not tap the link." Her son's phone says "A trick was turned away at 10:42".

Live demo: https://kiroween-house-spirit.vercel.app/demo
Code: https://github.com/thExplorers42/house-spirit

> Screenshot to include: the /demo split view, with the unmasked scam on her phone and the alert on the family view.

## How we worked with Kiro

We ran Kiro through the CLI from the project folder, with a custom agent that loads our steering, spec task lists and skills as resources. Each run was one bounded job with a file allowlist, things not to do, a definition of done and a report at the end. Every run is logged in `docs/kiro-logs/`.

### The guard: a spec, a pure module and 66 tests

The most important code in the product decides whether a message is a trick. We did not want a model to make that call alone: a model can be talked out of a verdict, and a guard that cries wolf on a real message from her son is worse than none.

So we gave Kiro one paragraph in spec mode: a pure function `checkMessage(text)` returning a verdict (trick, careful or safe), the kind of trick, and the signals it saw. Kiro wrote EARS requirements, a design with the signal table, and tasks, then built `lib/guard.ts` and 66 tests in English, Hindi and Spanish. Its design names the two cases it still gets wrong (a real relative's accident message can look like the "relative in trouble" scam) instead of hiding them. In the app the model is asked second and may only make a verdict stricter, never clear a trick.

> Screenshot to include: `.kiro/specs/trick-check/requirements.md` next to `tests/guard.test.ts`.

### The intent parser: safety words that work with every service down

Run 14 did the same for what she says. `lib/intent.ts` recognises help ("I fell", "चक्कर आ रहा है", "me caí"), doses ("I took it", and never "I haven't taken it"), calls ("रवि को फ़ोन करो" matches Ravi by sound), music, directions and dose questions, before any model is asked. Kiro wrote the spec with a mermaid flowchart of the priority order and about 60 tests, and left the two UI tasks unticked until they were really built.

### Steering after a rebuild

We rebuilt the whole product in a day. The old steering still described a kitchen tablet and a fourth language. So run 15 was Kiro reading the new code and bringing the steering, hooks and custom agent back in line, and marking which old specs still hold. Stale steering is worse than none: it teaches the agent the wrong product.

## Design: scary for a second, then easy

The judges' line for Kiroween is "scare me, then make it easy". Our scare is one second and a half, it never covers a button, and the next tap is always the big OK. Everything else is built for an 80-year-old reading at arm's length: 64px targets, one primary action per card, Atkinson Hyperlegible, and three languages. The lantern, the window, the trickster and the mask are SVG drawn in code, so the lantern can listen, think, speak, smile, worry, flare and sleep. With reduced motion it is a still frame.

The family view takes Maga's idea of the day as one arc, from wake to sleep, and adds an Ask box that answers from the log ("Did Amma take the tablets today?" "Partly. Amlodipine: taken at 08:05. Metformin: not marked as taken.") with what it looked at. It cannot invent a dose.

## What we learned

- Put deterministic code in front of the model. It made the product safer, the demo faster, and gave Kiro something it could spec and test properly.
- Bounded Kiro runs with a required report beat long open-ended sessions. The reports say what Kiro did not do as clearly as what it did.
- After a big change, ask Kiro to refresh its own steering against the code.
- A Halloween idea can protect someone's savings. The lantern only frightens the tricksters.

#Kiro #KiroweenHackathon26
