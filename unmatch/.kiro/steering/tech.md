---
inclusion: always
---

# Tech stack

- **Build:** Vite, React 18, TypeScript (strict). No UI framework.
- **Motion:** `motion` (the framer-motion package) for drag gestures on the deck, card exits, and the reveal sequence. Import from `motion/react`.
- **Styling:** plain CSS with custom-property tokens in `src/styles/tokens.css`. No Tailwind, no CSS-in-JS. Theme shifts are done by changing token values on `:root` via a `data-wrongness="0..4"` attribute.
- **Face:** raw WebGL 1 (no three.js) for the clone face shader in `src/components/UncannyFace.tsx`. Canvas2D fallback when WebGL is unavailable or the context is lost.
- **Server:** Vercel serverless functions in `api/` (Node runtime, TypeScript). Only `api/chat.ts` today.
- **AI model:** Azure OpenAI deployment `gpt-5-mini`, called only from `api/chat.ts`. Credentials come from Vercel env vars `AZURE_OPENAI_ENDPOINT`, `AZURE_OPENAI_API_KEY`, `AZURE_OPENAI_DEPLOYMENT`. Never in client code, never committed.
- **Deploy:** Vercel project `kiroween-unmatch`. `vercel.json` only if defaults are not enough.
- **Fonts:** Instrument Serif (display) and Figtree (UI) from Google Fonts, with `font-display: swap`.

## Conventions

- Function components and hooks only. One component per file, PascalCase file names in `components/` and `screens/`.
- State lives in a single `useReducer` store in `src/app/store.ts` (profile, act, beat, wrongness, chat log). No external state library.
- Pure logic (name reversal, beat selection, timestamp skew, clone inventory) lives in `src/lib/` and is unit tested with Vitest.
- No `any`. Shared types in `src/lib/types.ts`, imported by both `src/` and `api/`.
- Respect `prefers-reduced-motion`: replace drags with buttons, disable pointer-following eyes and flicker.
- Keep the client bundle small. No moment, no lodash, no icon packs (inline SVG).

## Commands

- `npm run dev` local dev (Vite). `vercel dev` when testing `/api/chat` locally.
- `npm run build` type check plus production build.
- `npm test` Vitest unit tests.
- `npm run lint` ESLint.

## Verification with MCP

`.kiro/settings/mcp.json` configures two MCP servers used for checking the real thing, not the theory:

- **playwright** (`npx -y @playwright/mcp@latest --viewport-size 390x844`): walks the deployed app at phone size. Used to confirm the three-act flow works with the sample profile, that chat chips are always present, that the offline fallback plays when `/api/chat` is blocked, that Check a match sends nothing before opt-in, and that no request body ever contains image data. The full script is the manual steering file `playwright-walk.md` (run `/playwright-walk`).
- **fetch** (`uvx mcp-server-fetch`): reads the reporting resource pages (FTC, IC3, Report Fraud, cybercrime.gov.in, Scamwatch, CAFC) and statistic sources to confirm URLs resolve and figures match the cited page before they go into `src/data/awareness.ts` or `src/data/resources.ts`. The `scam-facts-guard` hook uses it.

## Kiro setup in this repo

- **Steering:** `product`, `tech`, `structure` (always); `design-tone`, `privacy`, `red-flags` (fileMatch); `scam-facts`, `playwright-walk` (manual).
- **Specs:** `onboarding-and-deck`, `uncanny-match`, `precognitive-chat`, `reveal-and-clone-report`, `check-a-match`.
- **Hooks** (`.kiro/hooks/*.json`, v1 schema, `PostFileSave` + agent prompt): `copy-tone-check`, `privacy-guard`, `scam-facts-guard`, `spec-sync`, `redflag-taxonomy-sync`. The v1 schema has no manual trigger, so the on-demand production walk is the `/playwright-walk` steering file instead.
- **Custom agents** (`.kiro/agents/`): `unmatch-builder` (builds from specs, steering as resources, scoped write and shell permissions) and `scam-copy-reviewer` (read-only, checks copy, red flags and sources).
