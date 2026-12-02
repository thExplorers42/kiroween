---
inclusion: manual
---

# Regenerate demo routes

Use this only when the demo routes need to change. Invoke with `#regenerate-demo-routes` or `/regenerate-demo-routes` in chat.

The demo uses 8 real Edinburgh walking routes stored in `src/data/edinburgh-routes.json` as `[{ "id", "name", "coords": [[lon, lat], ...] }]`. They were routed once with OSRM's foot profile and committed. The app never calls OSRM at runtime (see `privacy.md`).

## Steps

1. Write a throwaway Node script outside `src/` (for example in a scratch folder, not committed) with the waypoints for each route id: `oldtown`, `meadows`, `dean`, `arthur`, `leith`, `newtown`, `blackford`, `canal`.
2. For each route call the public OSRM foot server once:
   `https://routing.openstreetmap.de/routed-foot/route/v1/foot/{lon,lat;lon,lat;...}?overview=full&geometries=geojson`
   Wait at least 1 second between requests and send a generic User-Agent.
3. Take `routes[0].geometry.coordinates`, round to 5 decimal places, and drop consecutive duplicates.
4. Keep each route between 1.5 km and 6 km. `blackford` is the route played back by "Simulate a walk" (`DEMO_LIVE_ROUTE` in `src/lib/demo.ts`); keep it around 2 to 3 km so the playback is short.
5. Write the array to `src/data/edinburgh-routes.json`, keeping the same ids so `PLAN` in `src/lib/demo.ts` still resolves.
6. Run `npx vitest run src/lib/__tests__` and confirm the demo seed test still passes (7 walks, one rest day, at least one catch, not caught now).
7. Load the app in demo mode at 390 px and check every route sits on real paths.
