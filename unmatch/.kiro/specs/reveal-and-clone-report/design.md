# Design: Reveal and Clone Report

## Overview

Two screens: `Reveal.tsx` (short, cinematic, skippable) and `CloneReport.tsx` (long, calm, scrollable). The report is driven by pure functions so the same data powers the screen, the share card and the tests.

```
Profile + ChatMsg[].uses
   └─> cloneInventory(profile, msgs)  -> Detail[]
         └─> exposureScore(details, fixes) -> { score, label }
         └─> flagsEnabledBy(details)   -> FlagId[]
   fixes: Set<DetailKind> (state in CloneReport)
   └─> applyFixes(profile, fixes) -> preview Profile
   └─> renderShareCard(report, opts) -> Blob (PNG)
```

## Types

```ts
// src/lib/exposure.ts (owned by the build; listed here as the contract)
export type DetailKind =
  | 'photo_background' | 'photo_reuse' | 'job' | 'town' | 'routine'
  | 'pet_name' | 'family' | 'preference' | 'interests' | 'name_age'

export type DetailSource = 'photo' | 'prompt1' | 'prompt2' | 'prompt3' | 'job' | 'town' | 'interests' | 'name_age'

export type Detail = {
  kind: DetailKind
  source: DetailSource
  quote: string                 // full source text
  match: [number, number]       // highlight range inside quote
  label: string                 // "Your Sunday routine"
  misuse: string                // "Someone can 'bump into' you at the market at 9."
}

export type Exposure = { score: number; label: 'Low' | 'Moderate' | 'High'; count: number }

export function cloneInventory(p: Profile, msgs: ChatMsg[]): Detail[]
export function exposureScore(details: Detail[], fixed: Set<DetailKind>): Exposure

// src/data/fixes.ts
export type Fix = { kind: DetailKind; title: string; howTo: string; apply?: (p: Profile) => Profile }
export const FIXES: Record<DetailKind, Fix | undefined>

// src/data/resources.ts
export type Country = 'US' | 'UK' | 'IN' | 'AU' | 'CA'
export type Resource = { country: Country; name: string; url: string; phone?: string; note?: string; checked: string }
export const RESOURCES: Resource[]
```

## Scoring

Weights per kind (sum of unfixed kinds found, capped at 100):

| Kind | Weight | Why |
|---|---|---|
| photo_reuse | 20 | Photos are the core of a fake profile |
| routine | 15 | Physical location at a known time |
| pet_name | 12 | Security-question answer |
| town | 10 | Narrows who and where |
| job | 10 | Enables workplace lookup and believable stories |
| family | 8 | Security answers and emotional hooks |
| photo_background | 8 | Location leaks |
| preference | 7 | Instant "we're so alike" rapport |
| interests | 5 | Feeds `mirroring` |
| name_age | 5 | Search and impersonation |

Jordan without fixes scores 100 (capped). Fixing job, town, pet name and routine brings it to 53, which visibly moves the label. Exact weights live in `exposure.ts`; this table is the agreed starting point.

## Detection rules (`cloneInventory`)

- `routine`: regex over each prompt answer for day names, "every (morning|weekend)", times (`\b\d{1,2}(:\d{2})?\s?(am|pm)?\b` near "at"), "phone off until".
- `pet_name`: `\bmy (dog|cat|puppy|pup|horse)\s+([A-Z][a-z]+)` on the original casing; also "my dog X" anywhere in prompts.
- `family`: `\b(grand(mother|ma|father|pa)|mum|mom|dad|sister|brother|son|daughter|kids?)\b`.
- `preference`: answers to "The way to win me over" or any sentence with a drink or food order pattern ("oat flat white", "extra hot").
- `job`, `town`, `name_age`, `interests`: present when non-empty.
- `photo_reuse`, `photo_background`: present when `profile.photo` is set and not the silhouette.
- Chat `uses` tags add the message as extra evidence ("It quoted this back to you in chat").

## Reveal sequence

`motion` timeline: 0 to 1.5 s two faces side by side (`UncannyFace intensity={1}` and `intensity={0} mirror={false}`), 1.5 to 2.2 s clone fades into the true photo, 2.2 s headline, 2.8 s button. `data-wrongness` stays 4; reveal tokens switch the theme to near-black. Skip button is the primary button itself, present from frame 1 but faded in at 2.8 s (focusable at once).

## Red flags on the report

- Section A "What a scammer would try with your profile": `flagsEnabledBy(details)` maps `interests|preference -> mirroring`, `routine|town -> love_bombing` (staged meeting and "fate"), `job -> overseas_story|emergency`, `photo_reuse -> no_video`.
- Section B "Ten warning signs": all `FLAGS` in order, collapsed accordions, names from `FLAGS[].name`.

## Share card (`src/lib/shareCard.ts`)

```ts
export async function renderShareCard(r: { firstName: string; exposure: Exposure; top: DetailKind[] }, opts: { photo?: string }): Promise<Blob>
```

Canvas 1080x1350, near-black, Instrument Serif score, Figtree text, `document.fonts.ready` awaited before drawing. `canvas.toBlob('image/png')`. Share via `navigator.canShare({ files })`, else `<a download>`. No fetch in this module.

## Error handling

| Case | Behaviour |
|---|---|
| Fonts not loaded within 1.5 s | Draw with system serif/sans |
| `navigator.share` rejects (user cancelled) | Do nothing |
| `toBlob` returns null | Show "Couldn't make the image. Take a screenshot instead." |
| No details found (very sparse profile) | Score 0 to 10, copy: "Your profile gives away very little. Keep it that way." |
| Country unknown | Show US first and the selector |

## Testing

- Vitest: `cloneInventory(SAMPLE_PROFILE, [])` finds the kinds in Req 2.6 with correct sources and highlight ranges.
- Vitest: `exposureScore` caps at 100, drops when fixes are applied, labels at 29/30 and 59/60 boundaries.
- Vitest: each `FIXES[k].apply` changes only its field.
- Vitest: `RESOURCES` every entry has an `https://` URL and a `checked` date; India has phone `1930`.
- Fetch MCP: every `RESOURCES` URL returns 200 before release.
- Playwright MCP: reveal skip works, Clone Report shows score and sources, apply a Fix lowers the score, share card download produces a PNG with no network upload.
