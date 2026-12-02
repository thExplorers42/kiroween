# Unmatch: Devpost draft

**Tagline:** Romance scammers build the perfect match out of what you post. Unmatch builds it out of you first, so you see it before they do.

**Category:** Costume Contest

**Links:** https://kiroween-unmatch.vercel.app · repo https://github.com/thExplorers42/unmatch · Scam check https://kiroween-unmatch.vercel.app/#/check

## Inspiration
Americans reported $929M lost to confidence and romance fraud in 2025 (FBI IC3). People 60 and over lost $7.7 billion to internet crime that year, more than any other age group. In the UK, romance fraud reports rose 29% to over 10,000. Every one of these scams starts the same way: someone who feels like the perfect match. That perfection is assembled from public profile details: a coffee order, a Sunday routine, a dog's name. Warnings like "don't overshare" don't land, because nobody sees their own profile as raw material. We wanted people to feel it once, safely, before a stranger does it for real.

## What it does
Unmatch looks like a polished dating app. You make a profile in under a minute: a selfie (or an upload, or a sample photo) and two prompt answers. The first screen already shows the idea: a match whose face is assembled, strip by strip, from yours.
- **The deck.** Normal matches, each with a little more in common with you. Then the top pick: your name backwards, your age, 0.4 km away, your answers word for word.
- **The face.** A stranger's photo blended toward yours on your own device, in WebGL. People trust faces that resemble their own (DeBruine 2002). Your photo is never uploaded.
- **The chat.** It runs the romance-scam playbook in order: mirroring, love-bombing, isolation, the emergency, the money ask. It quotes your answers, starts typing before you do, finishes your sentences, and stamps its replies before yours. The suggested replies always show you what to tap next.
- **"It's you."** The face slides the rest of the way into yours.
- **The evidence wall.** The con artist's corkboard: your polaroid, index cards of your prompts, the script in playbook columns, and red string from each of your details to the line it fed. Tap any card to read it.
- **"What a scammer could copy" report.** An exposure score, every detail the clone used and where it came from, and one-tap fixes (crop the background, hide your town, generalise your job, drop your pet's name). Then run the clone again to see how little it can say now, copy your safer profile text, and share a report card that never includes your photo.
- **Scam check.** Paste messages from a real match. The app highlights the red flags (moving off the app, love-bombing, crypto or "investment" talk, emergencies, gift cards, money asks) on your device, and links to the right reporting service for your country: FTC, FBI IC3, UK Report Fraud, India's 1930 helpline, Scamwatch or the Canadian Anti-Fraud Centre.

## How we built it
- Vite, React and TypeScript, with Motion for the 1:1 swipe and the evidence wall's pan and pinch.
- A WebGL shader aligns your photo to a stranger's on the eyes, mirrors it, blends it through a soft face oval, and adds a few precise wrongnesses: slightly larger eyes, a slightly wider smile, a gaze that follows your pointer.
- The chat runs on Azure gpt-5-mini through a Vercel function. It has per-IP rate limits, an hourly cap, a fallback to gpt-5.4-mini when capacity runs out, and a scripted fallback for every beat, so it works offline too.
- The red-flag engine is a typed rule set with ten categories. It runs fully on device.
- Persona photos are AI-generated with FLUX.2-pro. No real people appear.

## How we used Kiro
Kiro CLI, headless, alongside Claude Code agents. Details are in [KIRO.md](KIRO.md).
- **Specs:** seven, including a bugfix spec for a real production bug (Azure's jailbreak filter blocked a chat beat). Kiro generated the backstage spec in spec mode and used the fetch MCP server to check our research citations, correcting two of our claims. Kiro then executed the Scam check and backstage tasks.
- **Steering:** eight files across always, fileMatch and manual modes. `red-flags.md` is the single source of truth for the scam taxonomy, and `design-system.md` holds the evidence-wall art direction.
- **Hooks:** six, on file save, including a copy-tone and accuracy check, a privacy guard, a scam-facts guard and a UI check.
- **Agents and skills:** the custom agent `unmatch-builder` with scoped write permissions, a project skill for adding chat beats, and seven design skills that Kiro used for the effects tiers.
- **MCP and powers:** MCP servers for Playwright, fetch and our own scam-check server. We also wrote **a Kiro power**, `romance-scam-check`, that adds Scam check to any messaging app.

## Challenges
- Azure's content filter flagged our system prompt as a jailbreak because it described a "romance con". We reframed the prompt as a character in an online-safety story and wrote a bugfix spec and regression tests.
- We had to make the face resemble you without looking like a filter: eye-aligned, mirrored, blended only inside a soft oval, with the wrongness kept to a few percent.
- We had to keep the scare from blocking the way forward. Every screen has one obvious next tap, and Full, Calm and Off effects tiers respect reduced motion.

## Accomplishments
- The reveal is the lesson. The uncanny parts of the match are the exact techniques a romance scammer uses, made visible.
- People leave with a fixed profile and a tool for the next stranger, not just a jump scare.
- Your photo never leaves the device.

## What's next
- Publish the romance-scam-check power, and offer Scam check as an embeddable widget for dating apps and senior-centre websites.
- Add a large-type mode, and translations for the countries whose reporting links we ship.
- Add a workshop mode for libraries and community centres: a projected wall, everyone's own anonymous "What a scammer could copy" report.

## Built with
Kiro (CLI, specs, hooks, steering, custom agents, skills, MCP, powers) · React · TypeScript · Vite · Motion · WebGL · Vercel Functions · Azure AI Foundry (gpt-5-mini, gpt-5.4-mini, FLUX.2-pro) · Vitest · fast-check · Playwright

## Bonus prize checklist
- [ ] Best Startup Project: only if the team has a startup (add website and LinkedIn).
- [ ] Best Student Project: only if every team member is a student.
- [ ] Bonus Blog: draft in [BLOG_DRAFT.md](BLOG_DRAFT.md), to be edited and published by the team.
- [ ] Social Blitz: one of our two allowed entries, if chosen (post starting with #KiroweenHackathon26).
- [x] Best Demo: automatic.
- Not eligible: Ghost of Kiroween Past, Kiro Crew.
