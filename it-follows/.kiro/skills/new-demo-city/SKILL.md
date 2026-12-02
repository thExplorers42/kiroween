---
name: new-demo-city
description: Replace the seeded demo week with walks in another real city. Use when asked to change the demo city, add demo routes, or make the demo local for a judge or a meetup.
---

# New demo city

The demo week lives in `src/data/edinburgh-routes.json` and is scheduled by `PLAN` in `src/lib/demo.ts`. Routes are real foot routes, fetched once at build time from the public OSRM foot server. Never fetch routes at runtime: the app must make no network calls except map tiles (see `.kiro/steering/privacy.md`).

## Steps

1. Pick 8 walks of 2.5 to 6 km in the city: loops through parks, old town streets, a waterfront. Write waypoints as `lon,lat;lon,lat;...`.
2. Run `node .kiro/skills/new-demo-city/scripts/fetch-routes.mjs routes.txt src/data/<city>-routes.json`, where `routes.txt` has one route per line: `id|Name|lon,lat;lon,lat;...`. The script waits 1 s between requests to respect the demo server.
3. Point the import in `src/lib/demo.ts` at the new file. Keep the ids used by `PLAN`, `newtown` (today's walk) and `DEMO_LIVE_ROUTE`, or update them.
4. Run `npx vitest run`. The `demo seed` test must pass: one rest day, at least one catch, not caught right now.
5. Update the demo label in `src/components/Today.tsx` and the intro button text in `src/components/Intro.tsx`.
