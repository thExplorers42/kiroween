---
name: ship-app
description: Build, test, deploy and verify one body-signal app (second-heartbeat or night-watch) to its Vercel project with the privacy headers, then check the production demo mode.
---
# Ship a body-signal app

Use this when an app in `apps/` is ready to go live. `<app>` is `second-heartbeat` or `night-watch`.

## 1. Tests and types
Run from the kit root:
```sh
npm test && npm run typecheck
```
Stop on any failure. The engine fixture tests and the app tests (coach, detector) must pass.

## 2. Build
```sh
npm -w <app> run build
```
This writes `apps/<app>/.vercel/output/static` (Vite) and `apps/<app>/.vercel/output/config.json` (`scripts/vercel-output.mjs`): SPA routing plus the privacy headers. Check the config contains `connect-src 'none'`. That header is the browser-enforced proof that no audio, video or reading can leave the page.

## 3. Deploy (prebuilt, because the engine lives outside the app folder)
```sh
cd apps/<app>
vercel link --yes --project kiroween-<app>   # first time only
vercel deploy --prebuilt --prod --yes
```

## 4. Verify production
- `curl -sI https://kiroween-<app>.vercel.app | grep -i content-security-policy` shows the CSP.
- Walk the demo mode at 390 x 844 with the Playwright MCP server (or the `demo-walker` agent): Second Heartbeat "Watch a demo heart" must reach the result card; Night Watch "Play a sample night" must reach the tape with 3 possible pauses and playable clips.
- Console must have zero errors. A CSP violation in the console is a release blocker.
