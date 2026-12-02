# Design: Uncanny Match

## Overview

Two parts: pure functions `mirrorName`, `firstName` and `buildClone(profile)` in `src/lib/clone.ts` for identity, and the `UncannyFace` component (`src/components/UncannyFace.tsx`) with a WebGL path and a Canvas2D fallback.

## Interfaces (as built)

```ts
// src/lib/clone.ts
export function mirrorName(name: string): string   // "Jordan" -> "Nadroj", "Anna" -> "Annah"
export function firstName(name: string): string    // first word, or "You"
export type Clone = Persona & { matchPct: number; isClone: true }
export function buildClone(p: Profile): Clone       // km 0.4, matchPct 98, copies age/job/prompts/interests

// src/components/UncannyFace.tsx
type Props = {
  src: string           // Profile.photo (object URL or same-origin path)
  eyes: Eyes            // Profile.eyes, normalised
  intensity?: number    // 0 = untouched, 1 = full wrongness (default 1)
  mirror?: boolean      // default true
  glitch?: boolean      // occasional one-frame slice glitches (chat beats w3+)
  className?: string
  alt: string
}
```

The clone card renders `<UncannyFace src={p.photo} eyes={p.eyes} alt={`Photo of ${clone.name}`} />`. The reveal avatar uses `intensity={0} mirror={false}`. "Less than 1 km away" is derived from `km < 1` in the card.

## mirrorName

Trim, take the first word, reverse, lowercase, capitalise the first letter. If the result equals the input ignoring case, append "h". Planned improvement (task 1.4): reverse grapheme clusters with `Intl.Segmenter` so "Zoë" does not split the diaeresis.

## WebGL path (inside `UncannyFace`)

- One full-screen quad, one texture (the 512x640 bitmap), fragment shader does all warping by remapping UVs.
- Uniforms (indicative): texture, left and right eye centres, eye radius, `intensity` (scales enlarge, pull, grade and mouth widen together), gaze offset, mirror flag.
- Shader steps per fragment:
  1. `uv.x = mix(uv.x, 1.0 - uv.x, u_mirror)`.
  2. For each eye, the displaced centre is `eye + pull * towardOtherEye`. Within `radius`, sample from `centre + (uv - centre) / scale` with a smoothstep falloff to radius so there is no seam. This both enlarges and moves the eye.
  3. Iris shift: inside `0.45 * radius`, offset the sample by `-u_gaze * 0.03` with falloff, so the iris moves and the lids stay.
  4. Grade: `rgb.r *= u_grade.red (0.9)`, `rgb.g += u_grade.greenLift (0.02)`, then mix toward luma by `1 - saturation (0.8)`.
- `webglcontextlost` handler calls `preventDefault()`, sets a flag, and `UncannyFace` swaps to the Canvas2D draw on the next frame (Req 2.4).

## Canvas2D fallback

- Draw the bitmap mirrored (`scale(-1, 1)`).
- For each eye: clip a circle at the displaced centre, draw the source eye region scaled by `eyeScale`.
- Grade: `globalCompositeOperation = 'multiply'` with `rgb(225, 240, 238)`, then `'saturation'` with a grey at 20% alpha.
- Gaze: redraw a smaller iris clip offset by gaze. Cheaper but enough.

## Eye anchors

`Profile.eyes` defaults to `{ l: [0.32, 0.40], r: [0.68, 0.40] }`, matched to the oval crop guide in `OvalCrop` ("Line your eyes up with the dots"). Jordan's sample photo ships with measured values in `sample.ts`. Eye radius is a fixed fraction of the distance between the eyes.

## Render loop

- `requestAnimationFrame` loop owned by `UncannyFace`, started only when visible (IntersectionObserver threshold 0.1) and `document.visibilityState === 'visible'`.
- Pointer: one `pointermove` listener on `window`, converted to -1..1 relative to the canvas centre, eased with `gaze += (target - gaze) * 0.08` per frame (about 400 ms).
- Idle 3 s returns target to 0,0 (Req 3.2).
- Reduced motion: render once on load and on resize. No listener.

## Error handling

| Case | Behaviour |
|---|---|
| `getContext('webgl')` null | Canvas2D renderer |
| Shader compile/link fails | Log once in dev, Canvas2D renderer |
| Context lost mid-session | Swap to Canvas2D (Req 2.4) |
| No photo | Silhouette path (Req 2.5) |
| Photo fails to load | Render nothing behind a neutral placeholder, keep `alt` text |

## Testing

- Vitest: `mirrorName` for Jordan -> Nadroj, Anna -> Annah, "  sam " -> Mas, "" -> uoY guard via `firstName`, "Mary Jane" uses Mary.
- Vitest: `buildClone` copies all fields and sets `matchPct` 98, `km` 0.4.
- Vitest with a stub canvas: `UncannyFace` falls back when `getContext('webgl')` returns null.
- Manual and Playwright MCP: screenshot the clone card for Jordan, check the face is mirrored (sample photo has an asymmetric feature on one side), run with `reducedMotion: 'reduce'` and confirm no rAF loop after first frame.
