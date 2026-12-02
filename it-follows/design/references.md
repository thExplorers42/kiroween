# References for the It Follows redesign

Customer: people who walk for health and want a reason to go out daily. The job of the first screen: show the chase working on a map with one number and one button. Sources gathered 2 December 2026.

| Product / shot | Link | What we take |
|---|---|---|
| Strava, record screen | https://www.strava.com/mobile (app); screen breakdowns on https://gummble.com/apps/strava-ios | Map full-bleed, one bottom sheet, one big round start button. Live stats in a 3-up grid. The map is the product shot. |
| Nike Run Club | https://gummble.com/apps/nike-run-club-ios | One enormous number per screen (distance), everything else small. Bold, confident type. Start is the only loud colour. |
| Zombies, Run! | https://zombiesrungame.com/zombies, https://www.lazyweb.com/company/zombies-run | The chase as a game: a proximity alert ("zombies 50 m behind") that tells you what to do. Fun first, fear as a beat. Variant 3 borrows the alert card. |
| Pedometer++ | https://screensdesign.com/showcase/pedometer, https://www.mobileappdesign.io/apps/pedometer | Plain, legible, light. A single bar or meter that says "how far today" at a glance. Variant 2's gap meter comes from here. |
| Apple Fitness / Activity | Apple Fitness app, iOS | Daylight UI, generous white space, black type, one accent. A meter you understand without reading. |
| GPS Running Tracker (Dribbble, Alex Rouf) | https://dribbble.com/shots/27724209-GPS-Running-Tracker-App | Dark map with a glowing route line that stays legible: high-contrast route on a neutral, not brown, map. |
| RunTrack UI kit (Dribbble) | https://dribbble.com/shots/27617630-RunTrack-Running-Fitness-Tracker-Mobile-App-UI-Kit | Rounded stat tiles, clear hierarchy on tracking screens, buttons that look like buttons. |
| Running Tracker (Dribbble) | https://dribbble.com/shots/27226367-Running-Tracker-Fitness-Mobile-App-UI | Bottom card over map with large figures; split desktop layouts with the map as the hero. |
| Mobbin map screens | https://mobbin.com/explore/mobile/screens/map | Labelled map pins ("You", a named point) instead of a legend. |

## What we drop from the current build

Full-screen manifesto intro, brown-on-black contrast, mono caps everywhere, "demo" and "simulated" labels, the developer material in the product flow, dim "lamps out" screens that read as broken.

## Round 2: imagery and reference code

- **Images** (`design/variants/img/`): generated with FLUX.2-pro on Azure AI Foundry, pre-rendered and compressed to JPEG. `night-close.jpg`: an empty cobbled Edinburgh close under amber lamps. `morning-path.jpg`: a sunlit tree-lined park path. No people: the follower is never shown. Two more prompts (a CCTV still and a long shadow) hit the shared rate limit and were dropped.
- **Kept from the earlier build**: the glimpse, now a real photograph. In Night Map it rides on Its map pin ("Last seen 21:14") and heads the desktop card; in The Chase it sits in the alert card.
- **Skills Atlas exhibits read**: `afterimage` (colour comes from imagery on a near-black canvas; hairline-lit cards; tabular digits; presses scale to 0.97), `measure` (real photographs, never words printed on them, captions underneath), `tiny-worlds` (one clear system drawn live beside its controls, which is what the race lane in The Chase does).

## Round 3: launch review folded in

Every variant now has four screens: first, tracking, dusk alert and caught. First screens open on the map with one "Walk" button. The dusk alert ("Something was on Rose Street · 19:42") is the scare in the first minute. The caught screen names the street you started on. "Rose Street" stands in for the user's own street: the build will default to the user's location and read street names from the map tiles. Demo controls and every "simulated" label are gone from the mockups.

## Round 2: merge Daylight and The Chase

Brief: Daylight's clarity with The Chase's UI and energy, no obvious AI look, visuals made from the app's own data.

| Reference | Link | What we take |
|---|---|---|
| Apple Watch Race Route | https://www.gearpatrol.com/tech/apple-watch-race-route/ | Racing your own past on the same route, shown as "ahead/behind" in metres. The core of both merges. |
| Garmin Virtual Partner | https://www8.garmin.com/manuals/webhelp/GUID-F41EAFB3-6CC9-42DE-9C6C-9E358DBB0671/EN-US/GUID-80AA39BE-7DDD-4CEE-B7DA-7F679286EA1A.html | Two markers on one strip, distance between them in big numbers. The unrolled lane in A. |
| Mario Kart time-trial ghost | https://mariokart.fandom.com/wiki/Time_Trial | A ghost that replays your own run exactly: playful, never gory. |
| Strava Year in Sport (Porter Design + Motion) | https://www.hellopdm.com/project/strava-year-in-sport-2025 | Route shapes as graphic marks; your own data as the illustration. The route glyphs on every walk. |
| Skills Atlas: tiny-worlds, afterimage, measure | /Users/saurabh/a/kiroween-briefs/ref/skills-atlas/apps | One system drawn beside its controls; colour from content only; real images with captions under them, never words on them. |

What changed from Round 1: no purple gradients and no glow. The FLUX photo is no longer a hero; it survives only as a small, cropped, duotoned and grained thumbnail inside the alert. Every graphic (route glyphs, the unrolled trail, the ribbon bars, the shadow position) is computed from the real Edinburgh routes by `design/round2/trail.js`, which Kiro wrote.
