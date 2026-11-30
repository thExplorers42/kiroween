---
name: Product UI Studio
description: >-
  use this when designing, mocking up, building, or reviewing the UI/UX of any
  app or SaaS product (screens, dashboards, tables, charts, landing pages) and
  you want premium, studio-quality polish with a simple flow, not a generic or
  AI-looking result
---
# Product UI Studio

A repeatable way to take any product from idea to polished, professional UI: research the category, pick a direction, build with real component libraries, then judge screenshots against a fixed rubric until each screen scores 9/10 or higher.

The core belief: **simple flow plus rich finish.** Cutting steps and clutter is good. Cutting visual richness never is. A screen can be easy to follow and still look premium.

## 1. Research before drawing

1. Name the product's job, its main user roles, and the 3–5 moments that matter most, such as the first screen after login, the main list, a detail view, and the key action.
2. Study the 5–10 most-used or best-rated products in the category (App Store and Play top charts, G2, Mobbin, Dribbble, product sites). For each one, note the single best idea worth borrowing: a layout, a chart, an empty state, an onboarding step.
3. Write a one-page direction: who the user is, the feeling it should give (calm, sharp, playful, editorial), one palette, one type pairing, and the borrowed ideas. Get the owner to agree before building, because changing direction late is expensive.

## 2. Design rules

**Information-dense, not busy**
- Put useful content up front: summary number tiles, detailed lists, real charts. Users like seeing a lot at a glance.
- Remove anything decorative that carries no information: label chips, status pills and metadata rows stacked at the top of screens or cards. Show a status only where it changes a decision.
- Each row or card gets one primary action, shown as a single clear icon (download, open, approve). Secondary details and actions appear on click, hover, or in a drawer.

**Tables**
- Keep tables; they work. Get the basics right: numbers right-aligned in tabular figures, text left-aligned, consistent row height, clear indentation for nested rows, generous horizontal padding, quiet dividers, and a sticky header.
- Format values for people (₹1.2Cr, $4.5M, 3d ago), never as raw database output.

**Charts**
- Use a real chart library (Recharts, Tremor, Visx, shadcn charts, ECharts) styled to the product's tokens, never hand-drawn boxes.
- Pick the chart for the question it answers: trend means line or area, comparison means bars, composition means stacked bars, and distribution means histogram. Label directly instead of using legends where possible.

**Finish**
- Build on proven components: shadcn/ui, 21st.dev, Radix, Aceternity or Magic UI for the occasional motion moment, and Lucide icons. Don't hand-roll basics.
- One accent colour used with intent, a neutral scale for everything else, and a type scale of 4–5 sizes at most. Use an 8px spacing grid.
- Make empty, loading and error states as designed as the main state: skeletons, a helpful empty message with the one next action, and plain-language errors.
- Use realistic, plausible sample data in mockups. Never invent metrics on live or empty views; show "—" or a real next step instead.
- Avoid the AI-template look: no purple-blue gradient blobs, glassmorphism everywhere, generic 3D illustrations, emoji as icons, or stock "Welcome back!" hero cards. Lean on editorial typography, real photography, and deliberate whitespace.

**Access and responsiveness**
- Text contrast of 4.5:1 or better, a visible focus ring, full keyboard path, aria-labels and tooltips on icon-only buttons, and `prefers-reduced-motion` respected.
- Check at 375, 768, 1024 and 1440 px widths. Hover transitions run 150–300ms.

**Roles**
- If the product has roles (for example analyst, associate, partner, or admin), design what each role sees and can do. Hide controls a role can't use rather than disabling them everywhere.

## 3. Build and judge loop

1. Build each key screen as a clickable mockup or real code, with tokens in one theme file.
2. Take full-page screenshots at desktop and mobile widths.
3. Score every screen from 1 to 10 against the rubric below. For each one, list the concrete fixes that would raise the score, naming the element, the problem, and the change ("Deal card: three chips above title compete with name; move stage into the row, drop the source chip").
4. Fix, re-screenshot, and re-score. Ship a screen only at 9 or above. Keep earlier versions (commit or tag them) so a version the owner preferred can be recovered.
5. If a simplification pass makes things look bare or unfinished, restore the richer version's visual elements (charts, tiles, drafts, depth) while keeping the simpler flow.

### Scoring rubric (each 0–2, total out of 10)
- **Clarity of flow:** can a new user tell what to do next within 3 seconds?
- **Information at a glance:** are the right numbers, lists and charts visible without clicks?
- **Calm:** is there zero decorative clutter, with one primary action per unit?
- **Craft:** are alignment, spacing, type scale, table basics and states all correct?
- **Premium feel:** does it look like a top product in its category, not a template or an AI mockup?

## 4. Hand-off

- Deliver screenshots, the token file, a short component list, and a one-page "rules for this product" note covering palette, type, do's and don'ts, so any future builder keeps the look consistent.
- Record the owner's feedback as rules in that note, so the same mistake doesn't repeat.
