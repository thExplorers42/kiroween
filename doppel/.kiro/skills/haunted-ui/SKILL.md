---
name: haunted-ui
description: >-
  Make an everyday app look haunted without making it harder to use. Use when designing or reviewing any screen,
  component, animation or copy in a Kiroween entry: it decides where the horror goes (chrome, transitions, timing,
  imagery), where it never goes (body text, controls, error fixes), the effects tiers (full, calm, reduced), and the
  checks a screen must pass. Pairs with an art-direction skill (analog-occultism, folk-horror-style,
  liminal-space-style, mascot-puppet-horror, papercraft) and an effect skill (crt-shader).
license: MIT
metadata:
  author: kiroween team
  version: "1.0.0"
---

# Haunted UI

These are defaults and a checklist, not laws. A bold, original visual idea beats every rule here; break a rule when
the idea is better for it, and say why. The one thing never to trade away: a first-time user always knows what the
screen is for and what to tap next.

Judge brief (Floor Mesters, Kiro UX): "Scare me, then make it easy. I want an interface with a little mischief in it...
If I smile and still know what to tap next, you've won me over." Category brief (Costume Contest): "spooky design
elements that enhance your app's function." Everything below serves those two sentences.

## 1. The two layers

Every screen has a **content layer** and a **haunt layer**. Decide which is which before writing code.

Content layer (never haunted):
- Body text, numbers the user acts on, form fields, labels, primary and secondary buttons, error fixes, consent and
  safety copy, health or money information.
- Rules: real system or well-hinted text font at 16px+ for body; contrast at least WCAG AA (4.5:1 body, 3:1 large and UI);
  no scanlines, noise, blur, chromatic split, jitter or animated distortion on top of it; no letter-spacing or
  mirrored text tricks; touch targets 44px+.

Haunt layer (where the horror lives):
- Backgrounds, frames, borders, image treatments, transitions between states, timing, ambient motion, sound (off by
  default), the antagonist itself (the match, the follower, the creature, the twin, the spirit, the ghost), and
  secondary display type (one headline, one label set).
- The haunt must carry meaning: it shows state (hungry, close, synced, watching, stuck). If removing an effect loses
  no information, it is decoration; cut it or make it mean something.

## 2. Escalation ladder

Horror is pacing, not a filter. Plan each product's ladder before designing screens:
1. **Normal.** Looks like a polished, trustworthy product. This makes everything after it land.
2. **Off.** One small wrongness the user may not consciously notice (a timestamp a second early, a mirrored detail, a
   shadow that moves late, a word from their own answers).
3. **Wrong.** The wrongness becomes undeniable but the UI still works perfectly.
4. **Reveal.** One short, designed moment (0.2 to 1.5 s of glitch or transition, never longer; footage-effects rule),
   then immediate calm and a clear next action.
5. **Useful aftermath.** The scare resolves into the product's real value (report, fix, plan, summary).

Never jump straight to 3. Never stay at 4.

## 3. Effects tiers (strongly recommended)

Ship three tiers and a visible toggle (e.g. "Haunt: full / calm / off") remembered per device:
- **Full:** all effects, WebGL allowed (crt-shader on canvases and imagery only, never on the content layer).
- **Calm:** static textures and colour only; no flicker, no shake, no audio; transitions become fades.
- **Off / reduced:** automatic when `prefers-reduced-motion: reduce` or `prefers-contrast: more`; also the default on
  low-power devices (`navigator.hardwareConcurrency <= 4` or no WebGL). No flashing ever above 3 Hz (WCAG 2.3.1).
Effects must degrade gracefully: if WebGL fails, the screen looks intentional, not broken.

## 4. Visual system

- One accent colour that means something (signal, danger, the antagonist), near-black or paper base, everything else
  neutral. Define tokens on `:root` and use them everywhere.
- At most two typefaces: one plain text face for the content layer, one display face with character for the haunt
  layer (used sparingly). Monospace only for labels, timestamps and readouts.
- Texture budget: one ambient texture per screen (grain OR scanlines OR paper, not all three).
- Imagery: generated art (FLUX.2-pro) follows the chosen art-direction skill and is pre-rendered, compressed and
  cached; never generate on page load.
- Motion: follow emil-animate and emil-animation-performance; animate transform and opacity only; ambient motion
  under 1 px per frame; the antagonist moves with intent (slow, deliberate, slightly late).

## 5. Copy

- Plain, specific, short. The spooky voice belongs to the antagonist and the haunt layer; instructions stay plain.
- Every scary line is followed by what to do ("It's 1.2 km behind you. A 15-minute walk gets you clear.").
- Errors: say what happened and the fix first; a joke may follow, never replace it.
- Run unslop-writing on all copy.

## 6. Checks every screen must pass

1. A first-time user can say what the screen is for and what to tap next within 5 seconds.
2. Content layer passes contrast and size rules with the haunt layer at full.
3. Works at 390 px wide and on desktop; no horizontal scroll.
4. Keyboard and screen reader can complete the core flow; the haunt layer is `aria-hidden` unless it carries state,
   in which case state is also in text.
5. Calm and off tiers still look designed.
6. Empty, loading and error states exist and are on theme.
7. The haunt carries meaning (section 1).
8. Run web-design-guidelines (Vercel) and taste-skill / unslop-ui review passes; fix findings.

## 7. Using this skill with Kiro

Copy this folder to the project's `.kiro/skills/haunted-ui/` so Kiro activates it for UI work, and add a steering file
`.kiro/steering/design-system.md` with `inclusion: fileMatch` on UI paths (components, styles) that summarises the
project's tokens, its escalation ladder and its art direction, and links to this skill. Add a hook that runs the
contrast and reduced-motion checks after UI file saves.
