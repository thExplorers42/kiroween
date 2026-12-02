---
inclusion: fileMatch
fileMatchPattern: ["src/components/Map*.tsx", "src/components/Tape.tsx", "src/components/Glimpse.tsx", "src/lib/mapStyle.ts", "src/lib/streets.ts"]
---

# Map style: sodium monochrome

MapLibre GL on OpenFreeMap's `dark` style. `loadStyle()` in `src/lib/mapStyle.ts` fetches it once, recolours every base layer to shades of amber on black (a low-pressure sodium lamp has one wavelength, so there is no other colour), uppercases labels, hides one-way arrows, and returns a fresh clone per map. The medium and tokens are in `design-system.md`.

## Base palette (`P` in mapStyle.ts)

Ground `#0b0803`, water `#070502`, parks `#0d0904`, buildings `#130d05`, paths `#24180a`, minor streets `#2a1c0a`, major `#3a260c`, motorway `#442d0e`, labels `#8a6020` (cities `#b07a26`) with a `#0b0803` halo. If a base layer competes with your routes, darken it; never brighten ours.

## Our layers (MapView.tsx), bottom to top

Inserted before the `highway_name_other` symbol layer so street names stay on top.

1. `routes-glow` and `routes`: every walk, `#ffad2e`. Your walks are the lit streets.
2. `covered` and `covered-trace`: the stretch It has walked. The lamps are out: a black `#060402` line over the route, with a thin dotted `#c7cdd1` cold trace. It is the only non-amber thing on the map.
3. `lead-glow` and `lead`: `sliceTrail(trail, itDist, total)`, the brightest line (`#ffd27a`). This is your lead.
4. `live`: the walk being recorded, `#ffd27a`.
5. HTML markers: `.it-marker` (a dark halo `.it-dark`, a cold hollow ring, one slow ring pulse; classes `caught`, `offmap`) and `.you-marker` (a small `--hot` square).
6. `.map-edge` (EdgeVignette): on the full tier under 12 h ETA, darkness on the side It is coming from.

## Rules

- Change colours with `setPaintProperty` or marker classes; never rebuild the style.
- Update `covered` and `lead` only when `itDist` moves about 3 m; `routes` only when walks change.
- No rotation or pitch on the main map. The glimpse map is the only pitched view.
- Attribution stays visible, compact.
- Tiers: calm and off keep the palette. Off stops the ring pulse (static halo) and camera animation.

## Street names

`streetAt(lonLat)` in `src/lib/streets.ts` decodes the single zoom-14 vector tile under It (same tile server, often cached) and returns the nearest named street within 40 m. Never call a geocoding service.

## Glimpse camera

Same style, labels and the flat building layer removed, buildings as `fill-extrusion` walls, pitch 72, bearing `heading + 180`, then a sodium CSS filter. The street is always empty; the HUD logs motion seconds ago.
