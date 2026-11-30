---
name: UI UX Pro Max
description: >-
  use this when designing, reviewing, or fixing UI/UX (pages, components,
  tokens, a11y, motion) — especially Venture OS or any product UI pass
---
# UI UX Pro Max (local)

Design intelligence via the open-source [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) installed on this computer.

## Paths

- Skill root: `/home/box/tools/ui-ux-pro-max-skill/.claude/skills/ui-ux-pro-max/`
- Search: `python3 /home/box/tools/ui-ux-pro-max-skill/.claude/skills/ui-ux-pro-max/scripts/search.py`

Also read the upstream `SKILL.md` in that folder for full workflow (domains, dials, persist rules).

## When to run

Any UI design, build, review, or fix. Skip for pure backend/API/infra with no visual change.

## Venture OS overrides (always win over skill palette)

If the product is **Venture OS** (`venture_os` / ventureos.xyz):

1. **Tokens locked:** bg `#FAFAFA`, ink `#09090B`, CTA black, emerald `#059669` cite-only, violet `#5B21B6` subjective-only; Newsreader (one headline) + Geist UI. Reject skill-suggested glassmorphism, blue/orange SaaS, gold/purple dark fintech, Plus Jakarta, IBM Plex.
2. **Style class to ask for:** Minimalism & Swiss; dials `--density 8 --motion 3 --variance 3`.
3. **Honesty:** empty book = `—`; no fake KPIs/companies/Ask demos; no “Create one!” filler that invents portfolio data. Prefer real next action (Inbox / Needs a look).
4. Read `/workspace/venture-os-handoff/FIRST_PRINCIPLES_REDESIGN.md` when present (keep/move/kill for Landing/Login/Command).

## Commands

```bash
# Design system (new page / product direction)
python3 /home/box/tools/ui-ux-pro-max-skill/.claude/skills/ui-ux-pro-max/scripts/search.py \
  "<product> <industry> <keywords>" --design-system -p "Name" -f markdown \
  --density 8 --motion 3 --variance 3

# Targeted
python3 .../search.py "<issue>" --domain ux|style|typography|color|chart|icons|gsap
python3 .../search.py "<issue>" --stack shadcn|nextjs|react
```

## Workflow

1. Analyze product type, audience, stack from repo (never assume stack).
2. For new direction: `--design-system` with dials; for bugs: one `--domain`.
3. Apply checklist: Lucide not emoji; cursor-pointer; 150–300ms hovers; contrast 4.5:1; visible focus; `prefers-reduced-motion`; breakpoints 375/768/1024/1440.
4. Treat search output as recommendations — never override user/repo locked tokens or AGENTS.md.
5. Persist with `--persist --output-dir <project-root>` only when the user wants a MASTER.md; never `--force` without explicit ask.

## Pre-delivery checklist

- [ ] No emoji icons
- [ ] cursor-pointer on clickable elements
- [ ] Hover 150–300ms; reduced-motion respected
- [ ] Text contrast ≥ 4.5:1
- [ ] Focus visible; keyboard path complete
- [ ] Icon-only controls have aria-label + tooltip
- [ ] Responsive 375 / 768 / 1024 / 1440
- [ ] Venture OS: no fake metrics on empty/anonymous views
