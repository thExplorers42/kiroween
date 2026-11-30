---
name: UI interaction polish
description: >-
  Use when building or reviewing a UI component's interactions and polish: press
  and hover states, popover origin, tooltip timing, animation decisions, and
  micro-interaction details.
---
# UI interaction polish

Design-engineering approach to component interactions, adapted from Emil Kowalski's notes ([emilkowalski/skills](https://github.com/emilkowalski/skills), MIT).

Unseen details compound. The goal is that a control behaves exactly as someone expects, so they never think about it. Taste here means studying why strong interfaces feel right, not decorating for its own sake.

When reviewing UI code, report findings in a markdown table with columns Before, After, and Why. One row per issue. Do not use a vertical before/after list.

## Should this animate?

Answer these in order before writing animation code.

1. How often will people see it?
   - Hundreds of times a day, including any keyboard-initiated action: no animation.
   - Tens of times a day (hover, list navigation): remove it or make it very short.
   - Occasional (modals, drawers, toasts): standard motion is fine.
   - Rare or first-time (onboarding, celebration): delight is allowed.
2. What is the purpose? Valid reasons: spatial consistency, state indication, explanation, press feedback, or preventing a jarring snap. If the only reason is that it looks cool and people will see it often, skip it.
3. Easing: entering or exiting uses ease-out (starts fast). On-screen movement uses ease-in-out. Hover or color changes use ease. Constant motion uses linear. Default is ease-out. Never use ease-in for UI; it feels sluggish at the moment the person is watching. Prefer a custom curve such as `cubic-bezier(0.23, 1, 0.32, 1)` for UI ease-out, and `cubic-bezier(0.32, 0.72, 0, 1)` for drawers.
4. Duration: button press 100-160ms; tooltips and small popovers 125-200ms; dropdowns 150-250ms. Keep ordinary UI under 300ms. Modals, drawers, sheets, and toasts may go longer (up to about 500ms). A faster spinner makes loading feel faster even when the wait is unchanged.

Exit should be a bit faster than enter (for example enter 250ms, exit 200ms). Hold-to-confirm can be slow and linear; the release should still be a quick ease-out.

## Springs

Use springs for drag with momentum, interruptible gestures, and decorative pointer tracking. Prefer a duration-and-bounce config such as `{ type: "spring", duration: 0.5, bounce: 0.2 }`, and keep bounce subtle (0.1-0.3). Avoid bounce in most product UI. Springs keep velocity when interrupted; CSS keyframes restart from zero.

## Component habits

- Pressable elements get a subtle press: `transform: scale(0.97)` on `:active`, around 160ms ease-out. Scale in the 0.95-0.98 range.
- Never enter or exit from `scale(0)`. Start around `scale(0.95)` with `opacity: 0`. Nothing in the real world appears from nothing.
- Popovers scale from their trigger, not from center. Modals stay centered.
- Tooltips delay on first open so they are not accidental. Once one is open, neighboring tooltips should appear instantly, with no delay and no animation.
- For anything a person can trigger rapidly (toasts, toggles), use CSS transitions, not keyframes. Transitions can retarget mid-flight.
- If a crossfade still looks like two states overlapping, a light `filter: blur(2px)` during the swap can hide the seam. Keep blur under 20px.
- Prefer `@starting-style` for enter animations when support allows.
- Prefer `translateY(100%)` (or `-100%`) over pixel values so motion scales with the element's own size.
- Gate hover motion with `@media (hover: hover) and (pointer: fine)` so touch devices do not trigger hover on tap.
- Honor `prefers-reduced-motion`: keep gentle opacity and color changes that aid comprehension; drop movement and position animation.

## Gestures

Dismiss on velocity, not only distance. A quick flick should count even if the drag is short. When someone drags past a boundary, add friction instead of a hard stop. Capture the pointer for the rest of the drag, and ignore extra touch points after the drag has started.

`clip-path: inset(...)` is useful for reveals, tab color wipes, hold-to-delete fills, and comparison sliders. Animate the inset rather than adding extra overlay structure when one clipped layer will do.

## Performance

Animate only `transform` and `opacity` when you can, so work stays off layout and paint. Do not animate `width`, `height`, `padding`, or `margin`. For per-frame drag, set `transform` on the moving element; do not update a CSS variable on a parent, which restyles every child.

CSS transform/opacity animations stay smooth when the main thread is busy. Use CSS for predetermined motion, and JavaScript (including the Web Animations API) when the motion must be dynamic or interruptible.

If several items enter together, stagger them by 30-80ms with uneven delays. Never block interaction while stagger plays.

## Review checklist

- `transition: all` should name exact properties and a duration.
- Entry from `scale(0)` should start near `scale(0.95)` with opacity.
- `ease-in` on UI should become ease-out or a custom curve.
- Popover origin should match the trigger; modals stay centered.
- Keyboard actions should have no animation.
- Ordinary UI over 300ms should be shortened (modals, drawers, sheets, toasts excepted).
- Hover motion should be behind the hover/pointer media query.
- Rapidly triggered motion should use transitions, not keyframes.
- Enter and exit should not use the same duration; exit is faster.
- Group entrances should stagger, then get out of the way.
