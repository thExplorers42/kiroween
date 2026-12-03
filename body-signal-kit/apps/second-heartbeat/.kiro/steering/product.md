---
inclusion: always
---

# Second Heartbeat

A 2 minute 40 second calm-down exercise that reads your pulse through the phone camera and pairs it with a phantom heartbeat that acts as a biofeedback pacer. "Something else's heart is in the room. Slow down until you match it."

This app is one of two on the body-signal engine (`@bsk/engine`, in `../../engine`). Kit-wide rules live in `../../.kiro/steering/` and apply here too:
#[[file:../../.kiro/steering/health-copy.md]]

Owner override (3 Dec): no disclaimers anywhere in the product. Keep the wording rules (never diagnose, estimates hidden when the signal is poor).

## The session (src/coach.ts is the source of truth)
- Before, 20 s: measure resting pulse. Before reading = median of good/fair BPM values in the last 12 s.
- Breathe with it, 120 s: the phantom starts 8 bpm below the before reading (floor 50). Breathing guide 4 s in, 6 s out (6 breaths a minute). Within 3 bpm for 10 s counts as in step; then the phantom drops 2 bpm, at most 14 below baseline.
- After, 20 s: breathe normally, measure again.
- Result: before and after with an honest note; null readings show a dash.

## Rules for this app
- The phantom is a pacer, not a monster. Uncanny lines stay quiet ("It beats slower than you.").
- Never show a BPM when `PulseFrame.bpm` is null. Never imply arrhythmia, oxygen or blood pressure readings.
- Demo mode uses `syntheticPulseSource` with `demoHeartRate`; it must stay deterministic and run through the same `PulseEstimator`.
- Fingertip mode is primary. Face mode is labelled beta everywhere it appears. iOS Safari has no torch control: say so and suggest a lamp.
