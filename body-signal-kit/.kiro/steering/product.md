---
inclusion: always
---

# Product: the body-signal kit

## One line

Your phone already has a pulse sensor and a sleep microphone. The body-signal kit turns them into two calm, private health tools that run entirely on the device, built on one small TypeScript engine.

## Category

Kiroween 2026, Skeleton Crew. `engine/` (`@bsk/engine`) is the skeleton. `second-heartbeat` and `night-watch` are two different apps built on it. A third app, a clap counter in about 30 lines, proves that a new app is mostly config.

## Second heartbeat

### Who it is for

People who need to come down fast: before sleep, after a stressful call, before a talk. Breathing apps say "relax" and give no feedback. Slow breathing at about 6 breaths a minute lowers heart rate for many people, and a visible target makes it easier to keep going.

### What it does

- Reads pulse from the rear camera with a fingertip over the lens and the torch on. A forehead reading from the front camera is a beta with lower accuracy.
- Runs a 2-minute calm-down exercise: 20 s baseline pulse, 2 minutes of paced breathing, 20 s after reading, then an honest before and after card with a quality grade.
- The phantom heartbeat is the biofeedback pacer. It appears 8 to 10 bpm below your baseline pulse. A breathing guide paces you at 6 breaths a minute, 4 s in and 6 s out. You watch your own beat drift toward the phantom. When your 10-second average is within 3 bpm of it, you are in sync. After 15 s in sync, the phantom slows by 3 bpm.
- Opening line: "Something else's heart is in the room. Slow down until you match it."

## Night watch

### Who it is for

People who wonder whether they, or the person next to them, stop breathing at night. Obstructive sleep apnea is common and most cases are never diagnosed. The first step toward a sleep study is a doctor visit, and people arrive with nothing more than "my partner says I snore".

### What it does

- Listens overnight through the microphone with the screen kept awake, and keeps only short clips of events.
- Marks snore events and possible breathing pauses. A possible breathing pause is a silence of 10 s or more that follows rhythmic breathing sounds and ends with a loud sound. Every pause entry says it could also be you turning over or a quiet room.
- The deliverable is the evidence tape: a morning timeline in found-footage style, snore minutes, possible pauses with clock times, short clips to play, and a one-page printable summary for a doctor.
- Includes the STOP-Bang screening questionnaire with attribution to its owners, subject to their terms (see `health-copy.md` and the night-watch spec), and the line "This is not a diagnosis" on every report.

## Tone: scare me, then make it easy

- The spooky mechanic is the function. The ghost heart is the breathing target. The found-footage tape is the thing you take to the doctor.
- Calm and useful first. A first-time user knows what to tap within 3 seconds.
- The uncanny layer never uses fear about health. Health copy follows `health-copy.md` with no exceptions.

## Promises we keep

- All processing happens in the browser. No audio, video, frames or readings leave the device. There is no backend, no analytics and no account.
- Data lives in IndexedDB on the device. One button deletes all of it.
- Every feature that needs a camera or microphone has a demo mode that runs with no permissions, through the same pipeline as live input.

## What it is not

- Not a medical device. It cannot detect arrhythmia, measure blood oxygen or diagnose sleep apnea.
- Not a replacement for a sleep study or a doctor.
- No sharing, sync or leaderboards.

## Done for the hackathon

- Both apps deployed on Vercel (`kiroween-second-heartbeat`, `kiroween-night-watch`) and verified at 390 px width with Playwright.
- A judge with no camera can open the demo, watch the phantom lock in, play the sample night, read the morning report and open the printable summary in under 3 minutes.
