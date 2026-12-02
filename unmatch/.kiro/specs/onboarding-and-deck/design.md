# Design: Onboarding and Deck

## Overview

Act 1 is three screens (`Welcome`, `Onboarding`, `Deck`) sharing the app store. Personalisation is computed up front from the Profile into a `DeckCard[]` so the Deck is a dumb renderer and the escalation logic is unit testable.

## Components

| Component | File | Responsibility |
|---|---|---|
| `Welcome` | `src/screens/Welcome.tsx` | Brand, tagline, "Continue as Jordan", "Make your own" |
| `Onboarding` | `src/screens/Onboarding.tsx` | Four steps, validation, dispatches `profile/set` |
| `OvalCrop` | `src/components/OvalCrop.tsx` | Drag and pinch inside an oval mask, returns cropped `ImageBitmap` |
| `Deck` | `src/screens/Deck.tsx` | Card stack, buttons, keyboard, wrongness updates |
| `SwipeCard` | `src/components/SwipeCard.tsx` | `motion` drag, threshold, exit animation |
| `CloneCard` | `src/components/CloneCard.tsx` | SwipeCard variant with `UncannyFace` and 98% badge |
| `MatchOverlay` | `src/components/MatchOverlay.tsx` | "It's a match", "Say hi" |

## Data model

Shared types live in `src/lib/types.ts` (as built):

```ts
export type Prompt = { q: string; a: string }
export type Eyes = { l: [number, number]; r: [number, number] } // normalised 0..1, origin top-left

export type Profile = {
  name: string
  age: number
  town: string
  job: string
  photo: string          // object URL or same-origin path, never uploaded
  eyes: Eyes             // from the OvalCrop guide dots
  prompts: Prompt[]      // exactly 3 after onboarding
  interests: string[]    // 3..8
  isSample: boolean
}

export type Persona = {
  id: string; name: string; age: number; job: string; photo: string
  km: number; prompts: Prompt[]; interests: string[]
}
```

`src/data/sample.ts` exports `SAMPLE_PROFILE` (Jordan), `PROMPT_CHOICES`, `INTEREST_CHOICES` and `PERSONAS`.

## Deck building

`personasFor(profile, PERSONAS)` in `src/lib/clone.ts` returns the 6 Persona cards. Card `i` borrows `profile.interests.slice(0, i)` and fills the rest from its own interests, capped at 5 (Req 5.2). Persona `km` values in `sample.ts` decrease from card to card and the last Persona is under 3 km (Req 5.3). `buildClone(profile)` appends the clone with `km: 0.4` and `matchPct: 98` (Req 6.1). Wrongness per card index: `[0, 0, 1, 1, 1, 1, 2]` (Req 5.1, 5.4).

## Swipe mechanics

- `useMotionValue(x)`, rotate = `x / 20` degrees, clamp 15.
- On drag end: `|offset.x| > 0.3 * width || |velocity.x| > 600` then exit to `±1.5 * width` over 250 ms, else spring back (`stiffness 400, damping 30`).
- Buttons call the same `decide(dir)` which triggers the exit animation via `animate(x, target)`.
- Reduced motion: no rotation, exit is opacity 1 to 0 over 150 ms.

## Flow and state

```
Welcome --(sample)--> store.profile = SAMPLE --> Deck
Welcome --(make)--> Onboarding --(done)--> Deck
Deck --(card index changes)--> dispatch wrongness/set(card.wrongness)
Deck --(like clone)--> MatchOverlay --(Say hi)--> act = 'chat'
Deck --(pass clone, first time)--> reinsert clone with likeOnly=true
```

`App.tsx` writes `document.documentElement.dataset.wrongness` from the store.

## Photo handling

- `image.ts: loadAndCrop(file, crop): Promise<string>` uses `createImageBitmap(file)`, draws the crop rect to a canvas at 512x640, and returns `URL.createObjectURL(blob)` for `Profile.photo`. Eye positions come from the oval guide dots and go into `Profile.eyes`.
- `resetProfile()` revokes the object URL (only when it starts with `blob:`).
- No network or storage APIs are imported in `image.ts`. The privacy hook checks this.

## Error handling

| Case | Behaviour |
|---|---|
| Non-image or > 15 MB file | Inline error, stay on step (3.5) |
| `createImageBitmap` throws (HEIC on some browsers) | Same inline error, suggest JPG or PNG |
| Persona image fails to load | Show a blurred colour placeholder; card stays usable |
| User passes on clone | Reinsert once, like-only (6.4) |

## Testing

- Vitest: `personasFor` gives card `i` exactly `min(i, interests.length)` borrowed interests and never more than 5; `buildClone` copies age, job, prompts, interests and sets `matchPct` 98.
- Vitest: onboarding validators for each boundary (age 17/18/99/100, 200/201 chars).
- Vitest: `resetProfile` revokes the URL (mock `URL.revokeObjectURL`).
- Playwright MCP: at 390x844, tap "Continue as Jordan", swipe 6 cards with buttons, confirm clone card shows "Nadroj", "98% match" and Jordan's prompts, confirm no network request contains `image/` content.
