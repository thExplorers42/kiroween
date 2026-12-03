---
inclusion: always
---

# Night Watch

Overnight microphone log of snoring and possible breathing pauses: record tonight, play the night back in the morning (whole-night timeline, clips at the moments that matter), and print a one-page summary for a doctor (see design-system.md). Audience: people who wonder whether they, or a partner, have sleep apnea. Most moderate to severe cases are undiagnosed (Young et al., Sleep 1997: 93% of women, 82% of men).

This app is one of two on the body-signal engine (`@bsk/engine`, in `../../engine`). Kit-wide wording rules apply here, with one owner override (3 Dec): no disclaimers anywhere in the product, including the printout. Keep the wording rules (never diagnose, "possible breathing pause", no fear words); drop the required disclaimer and signposting blocks.
#[[file:../../.kiro/steering/health-copy.md]]

## How detection works (src/detector.ts is the source of truth)
- 8 kHz mono, 100 ms hops. Features from the engine `FeatureExtractor`.
- Noise floor: 15th percentile of loudness over 60 s. Sound events: 8 dB over the floor to open, 4.5 dB to stay open.
- Snore: peak 12 dB over the floor, low-band ratio at least 0.5, periodicity at least 0.35, centroid under 900 Hz, 0.4 to 10 s.
- Possible breathing pause: silence of 10 to 120 s after at least 4 regular breaths (median interval 2 to 9 s) in the previous 45 s, ended by a sound at least 12 dB over the floor and 6 dB louder than the median of the preceding breaths. Pauses that end quietly are not flagged, on purpose.
- All user-facing copy lives in `src/copy.ts`.

## Rules for this app
- Always "possible breathing pause", never "apnea" as an event name. Pauses per hour is shown only for recordings of 2 hours or more, and is never called an AHI.
- STOP-Bang is owned by University Health Network. Link out to stopbang.ca and let the user type the score; do not embed the questions.
- Clips are WAV blobs in IndexedDB under `<sessionId>/<clipId>`. Deleting a tape deletes its clips.
