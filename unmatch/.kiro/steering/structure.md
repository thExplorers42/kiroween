---
inclusion: always
---

# Project structure

```
unmatch/
  api/
    chat.ts              # POST /api/chat, Azure gpt-5-mini, rate limit, fallback signal
    check.ts             # POST /api/check, optional AI second opinion on pasted messages
    _lib/limit.ts        # shared hashed-IP rate limiter and daily cap
  public/
    personas/*.jpg       # stock-licensed or generated faces for Act 1 cards
  src/
    main.tsx
    app/
      App.tsx            # act router: welcome -> onboarding? -> deck -> chat -> reveal -> report; check is reachable any time
      store.ts           # useReducer store, actions, selectors
      PhoneFrame.tsx     # centered 390px column on desktop
    screens/
      Welcome.tsx        # "Continue as Jordan" / "Make your own"
      Onboarding.tsx     # photo + crop, basics, prompts, interests
      Deck.tsx           # Act 1 swipe deck
      Chat.tsx           # Act 2
      Reveal.tsx         # Act 3 "It's you."
      CloneReport.tsx    # exposure score, sources, one-tap fixes, red flags, resources, share card
      CheckMatch.tsx     # paste messages, on-device red flag scan, optional AI second opinion
    components/          # UncannyFace (WebGL face), SwipeCard, Chip, TypingDots, OvalCrop, ...
    lib/
      types.ts           # Prompt, Eyes, Profile, Persona, ChatMsg, ChatRequest, ChatResponse
      clone.ts           # mirrorName, firstName, buildClone(profile), personasFor(profile, personas)
      beats.ts           # beat table, escalation, chip suggestions
      fallback.ts        # deterministic offline replies per beat
      time.ts            # clock(ts), skewed timestamps
      finish.ts          # sentence finishing heuristics
      inventory.ts       # cloneInventory(profile): what the clone used and where it came from
      exposure.ts        # exposure score 0..100 from detail kinds (photo_background, job, town, routine, pet_name, ...)
      redflags.ts        # FLAGS taxonomy + analyse(text) -> hits, score, level (mirrors steering red-flags.md)
      shareCard.ts       # render the Clone Report card to PNG on a canvas, share or download
      image.ts           # on-device crop and downscale, object URLs only
    data/
      sample.ts          # SAMPLE_PROFILE (Jordan), PROMPT_CHOICES, INTEREST_CHOICES, PERSONAS
      fixes.ts           # one-tap fixes keyed by inventory source
      resources.ts       # reporting links by country
      awareness.ts       # verified stats (each with source) and report copy
    styles/
      tokens.css         # palette per wrongness level, type scale, spacing
      global.css
  .kiro/                 # steering, specs, hooks, MCP settings
```

## Where things go

- A new screen goes in `src/screens/` and is wired in `App.tsx` through an `act` value in the store. Screens never import each other.
- Anything that can be tested without a DOM goes in `src/lib/` with a sibling `*.test.ts`.
- Static content (persona bios, fallback lines, awareness copy) goes in `src/data/` or `src/lib/fallback.ts`, not inline in JSX, so the tone and fact hooks can check it in one place.
- `api/` imports only from `src/lib/types.ts`, `src/lib/beats.ts` and `src/lib/redflags.ts` (pure). It never imports React code.
- Red flag categories live in `.kiro/steering/red-flags.md` first. `FLAGS` in `src/lib/redflags.ts` mirrors it by category id; never add a category in code that is not in the steering file.
