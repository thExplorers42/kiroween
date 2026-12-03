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
      App.tsx            # screen router: welcome -> onboarding -> discover / chats / chat / safety / profile
      useMatches.ts      # deck, matches, threads, unread, replies (model then fallback), the clone arc
    screens/
      Landing.tsx        # ordinary dating-app front door, drifting face
      Onboarding.tsx     # photo (camera, upload + crop, sample), about you, prompts
      Discover.tsx       # swipe deck: six people + the uncanny match + (late) your own card
      Chats.tsx          # new matches strip + messages list
      PersonaChat.tsx    # an ordinary conversation
      Chat.tsx           # the uncanny match's conversation
      Check.tsx          # Safety: paste messages, on-device red flag scan, optional AI second opinion
      Profile.tsx        # your profile (mirrored / edited late in the arc), effects setting
    components/          # UncannyFace (WebGL face), DriftFace, MatchOverlay, ChatMenu, SelfieCamera, PhotoCrop, ...
    lib/
      types.ts           # Profile, Persona, ChatMsg, PersonaVoice, Thread, Intent, ...
      matching.ts        # decideMatches (2 to 4 of 6), cloneSlot, deckOrder
      replies.ts         # classify(message) -> intent, replyFor(...) persona fallback, cloneAck
      threads.ts         # addMessage (cap 100), isUnread, markRead, openingFor
      arc.ts             # the clone arc: levels 0-5, per-level instructions and lines, ghost planner, rewritePrompt
      beats.ts           # cloneLinesFor (every scripted clone line), finishFallback
      clone.ts           # mirrorName, firstName, buildClone(profile), personasFor(profile, personas)
      chatApi.ts         # askClone / askPersona, text only, explicit field picks
      redflags.ts        # FLAGS taxonomy + analyse(text) (mirrors steering red-flags.md)
    data/
      sample.ts          # SAMPLE_PROFILE (Jordan), PROMPT_CHOICES, INTEREST_CHOICES, PERSONAS
      voices.ts          # one voice and phrase bank per persona, plus the clone
      awareness.ts       # reporting resources for the Safety tab
    styles/              # app.css, composite.css, haunt.css
  .kiro/                 # steering, specs, hooks, MCP settings
```

## Where things go

- A new screen goes in `src/screens/` and is wired in `App.tsx` through an `act` value in the store. Screens never import each other.
- Anything that can be tested without a DOM goes in `src/lib/` with a sibling `*.test.ts`.
- Static content (persona bios, fallback lines, awareness copy) goes in `src/data/` , not inline in JSX, so the tone and fact hooks can check it in one place.
- `api/` is self-contained (its own output filter); it never imports React code. It never imports React code.
- Red flag categories live in `.kiro/steering/red-flags.md` first. `FLAGS` in `src/lib/redflags.ts` mirrors it by category id; never add a category in code that is not in the steering file.
