# Product brief: the body-signal kit

## One-sentence pitch
Your phone already has a pulse sensor and a sleep microphone; the body-signal kit turns them into two calm, private, spooky little health tools that run entirely on the device.

## Audience and problem
1. **Second Heartbeat.** People who need to come down fast: before sleep, after a stressful call, before a talk. Breathing apps tell you to "relax" but give you no feedback that it is working. Slow breathing at about 6 breaths a minute measurably lowers heart rate for most people, and a visible target makes it easier to stick with.
2. **Night Watch.** People who wonder whether they, or the person next to them, stop breathing at night. Obstructive sleep apnea is common and most cases are never diagnosed. The first step to a sleep study is usually a doctor visit, and people arrive with nothing but "my partner says I snore". Night Watch gives them evidence: a timeline, snore minutes, timestamps of possible breathing pauses, short audio clips, a STOP-Bang screening score and a one-page summary to print.

## The spooky mechanic is the function
- **Second Heartbeat.** "Something else's heart is in the room. Slow down until you match it." A phantom heartbeat appears a little slower than your measured pulse. It is a biofeedback pacer: you follow its breathing guide (4 s in, 6 s out) and watch your own trace drift into step with it. When you match, it slows again. The ghost is the target.
- **Night Watch.** The night is recovered as found footage. The morning report is an "evidence tape": VHS timestamps, MIC 01, a tape log of events you can play back. The genre fits the job. You were asleep and something was recorded. The tape is the thing you take to the doctor.

## Core loops
- Second Heartbeat: place fingertip over the camera (torch on) → 20 s baseline pulse → 2 min paced breathing with the phantom heart → 20 s after reading → honest before/after card (with quality grade) → saved locally.
- Night Watch: answer STOP-Bang (1 min, optional) → phone on the nightstand, plugged in, screen dim, wake lock on → listens all night, keeps only short clips of events → morning tape: timeline, counts, clips → print a one-page summary for a doctor.

## Honesty rules
- Camera pulse readings are an estimate. We show a quality grade and hide the number when the signal is poor. No arrhythmia or blood-oxygen claims.
- Night Watch does not diagnose sleep apnea. A silence gap may be a breathing pause, or you turned over, or the room went quiet. We say so on every pause entry.
- Nothing leaves the phone. No upload code exists in either app. Data lives in IndexedDB with a one-tap delete.

## Skeleton (Skeleton Crew category)
`engine/` is a small TypeScript kit: camera and mic capture adapters, streaming DSP (Butterworth band-pass, resampler, FFT, peak and event detectors, audio features), synthetic demo sources, local storage, wake lock and a `defineApp` plugin API. The two apps are mostly config and UI on top. A third app, a clap counter, fits in about 30 lines in the README.

## 3-minute demo story
1. 0:00 Second Heartbeat opens on a black screen with one faint beating trace: "Something else's heart is in the room." Tap Demo.
2. 0:15 Your pulse appears (72 bpm, quality good). The phantom heart appears at 64 and the breathing ring starts.
3. 0:45 Your trace slides toward the phantom. "In step." Before 72, after 65.
4. 1:10 Night Watch: STOP-Bang in five taps. Tap "Play sample night".
5. 1:30 The tape rolls at speed. Events land in the log: SNORE, SNORE, POSSIBLE PAUSE 00:00:23. Play a clip.
6. 2:00 Morning report and the printable doctor summary.
7. 2:20 The engine: the same kit runs both, plus a 30-line clap counter. Kiro specs, steering and the DSP test hook on screen.
8. 2:45 Privacy: nothing leaves the phone. Not a medical device. Links.

## What judges remember
A ghost heartbeat that calms you down, and a found-footage tape of your own night that you can hand to a doctor. Both built on one tiny sensor engine that nobody else in the hackathon touched.

## Art direction: instruments that print on paper
The kit wears one medium across both apps: scientific recording instruments. The look explains the product before anyone reads a word.
- **Second Heartbeat is a chart recorder.** A pen inks your pulse onto scrolling graph paper; a second pen in another ink draws the phantom heart and drifts toward yours until the traces overlap. The breathing guide is the paper speed. When the signal is poor, the pen lifts and no ink is laid down, so the quality grade is visible in the trace itself. The result is a strip you tear off and keep.
- **Night Watch is infrared night vision.** You review the night like IR baby-monitor footage: grey-green, timecode, REC light, MIC 01. Footage is literally the subject here, so it is the one place the found-footage look belongs. In the morning the tape flips to a plain sleep-lab printout, black on white, made to be printed and handed to a doctor.
- **The engine manual** reads like an instrument operating manual: specification tables, a block diagram of each signal chain, calibration limits and a caution box.

We kept these directions: the chart recorder makes "a second heartbeat syncing to yours" literal (two pens, one strip), and the IR-to-printout flip carries Night Watch's whole job: a spooky night on tape becomes clinical evidence in the morning.
