---
inclusion: fileMatch
fileMatchPattern: ["src/components/Map*.tsx", "src/lib/mapStyle.ts"]
---

# Map style

The map is MapLibre GL on OpenFreeMap's `dark` style (`STYLE_URL = https://tiles.openfreemap.org/styles/dark`). `loadStyle()` in `src/lib/mapStyle.ts` fetches it once, caches it, recolours the base layers to a night palette, and returns a fresh clone for each map (`MapView.tsx`, `Glimpse.tsx`, and the planned `Tape.tsx`). Streets are the game board: readable, but well below your routes and Its trail.

## Base palette (`P` in mapStyle.ts)

| Key | Value | Applies to |
|---|---|---|
| `bg` | `#09090a` | background layer |
| `water` | `#0b1013` | `water`, `waterway` |
| `park` | `#0c100d` | `landcover*`, `landuse_park` |
| `residential` | `#0b0b0c` | `landuse_residential` |
| `building` | `#121214` (outline `#17171a`) | `building` |
| `path` | `#1e1e21` | path lines |
| `minor` | `#1f1f23` | minor roads, piers |
| `major` | `#2a2a2f` | major roads |
| `motorway` | `#303036` | motorways |
| `rail` | `#1a1a1d` | railways |
| `label` / `labelStrong` | `#6d685f` / `#8f897d` | symbol text (city labels strong), halo `#09090a` width 1.2 |

One-way arrows are hidden. Keep base colours within this range: if a base layer competes with the bone routes, darken it rather than brightening ours.

## Our sources and layers (MapView.tsx)

Sources: `routes` (every walk with 2 or more points), `covered` (`sliceTrail(trail, 0, itDist)`), `live` (the walk being recorded). All GeoJSON, all `line-cap` and `line-join` round.

Layer order, bottom to top. Our route layers are inserted before the base `highway_name_other` symbol layer when it exists, so street names stay readable on top of the routes:

1. Base fills and roads.
2. `routes-glow`: `#e8e2d4`, width 7, opacity 0.06, blur 4.
3. `routes`: bone `#d9d2c2`, width 1.4 at z11 to 3 at z16, opacity 0.7.
4. `covered-glow`: `#ff3b2f`, width 10, opacity 0.22, blur 6.
5. `covered`: arterial red `#d4322a`, width 2 at z11 to 4.5 at z16.
6. Base street name labels.
7. `live`: sodium amber `#f2b544`, width 4.5, added on top of everything.
8. Markers (HTML, above the canvas): `.you-marker` (amber dot) and `.it-marker` (core plus two pulsing rings). Marker classes: `caught`, `calm`, `offmap` (dashed, dimmer ring while It walks steps logged without GPS).

## Rules

- Change colours with `setPaintProperty` or marker classes; never rebuild the style.
- Update `covered` only when `itDist` moves by about 3 m (`coveredKey`), and `routes` only when walks change.
- Rotation and pitch are disabled on the main map. The glimpse map is the only pitched view.
- Attribution stays visible in compact form.
- Calm mode: It's colours come from the `calm` marker class and CSS tokens (violet-grey `#8a8296`); for the line layers, swap `covered` to violet-grey and hide `covered-glow` with `setPaintProperty` / visibility.
- Reduced motion: the `.it-marker` rings stop animating and show a static halo.

## Street names

`streetNear(map, lonLat, 45)` reads `transportation_name` features from the `openmaptiles` source already loaded on the device and returns the nearest named street within 45 m. It runs on map `idle`. Never call a geocoding service.

## Glimpse camera

Same style with all symbol layers removed (a camera does not see street names). Zoom 18.6, pitch 70, bearing `heading + 180` so the camera looks back along the trail at It; a slow `easeTo` drift over 7 s unless reduced motion is set. Interaction off.
