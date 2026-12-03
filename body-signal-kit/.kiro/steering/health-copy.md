---
inclusion: fileMatch
fileMatchPattern: ["apps/**/*.tsx", "apps/**/copy.ts", "apps/**/*.html", "**/*.md"]
---

# Health claims and copy rules

These rules are strict. They apply to every string a user, judge or doctor reads: UI text, `copy.ts`, `index.html` meta tags, README, SUBMISSION, VIDEO_SCRIPT and the printable summary. If a sentence breaks a rule, rewrite it. Do not add a disclaimer next to a forbidden claim.

## Forbidden

The `health-copy-lint` hook blocks these patterns in app source and docs.

- Diagnosis words about the user: "detects apnea", "detects sleep apnea", "diagnoses", "diagnosed with", "screens you for", "apnea events", "apneas", "AHI", "RDI", "blood oxygen level", "SpO2 reading", "desaturation".
- Heart claims: "arrhythmia detected", "irregular heartbeat detected", "AFib detected", "atrial fibrillation detected", "heart health score", "HRV score".
- Device claims: "medical grade", "clinically accurate", "clinically proven", "clinically validated", "FDA approved", "FDA cleared", "as accurate as a pulse oximeter", "doctor approved".
- Negative statements of limits are allowed and wanted: "cannot detect an irregular heartbeat", "does not measure blood oxygen", "cannot diagnose sleep apnea".
- Reassurance: "your heart is healthy", "normal sleep", "nothing to worry about", "you're fine".
- Fear: "dangerous", "deadly", "your heart stopped", "you stopped breathing", "suffocate", "emergency" outside the emergency line below.
- Outcome promises: "lowers your blood pressure", "cures", "treats", "fixes your sleep".

## Use these words

| Instead of | Write |
| --- | --- |
| apnea event | possible breathing pause |
| you stopped breathing | 21 s of quiet after steady breathing sounds |
| heart rate is accurate | this is an estimate from your camera |
| your heart rate dropped because of the exercise | your pulse was 72 before and 65 after |
| bad signal | hold still and cover the lens and light fully |
| high risk of apnea | a STOP-Bang score in the range where its authors suggest talking to a doctor |
| abnormal | different from your other nights |

## Owner rule (3 Dec 2026): no disclaimers

No disclaimer, "not a medical device", "this is not a diagnosis" or signposting block anywhere in the product, the printout or the docs. The wording rules above still hold: never diagnose, never reassure, never frighten. Say what the app helps you notice, in plain counts and times, and let the person take it to a doctor.

### Second heartbeat

- Before and after card: show both numbers and the quality grade of each. If either phase had less than 10 s of fair or good signal, show "Not enough clean signal to compare" and no difference.
- When quality is poor, show a dash and the hint from `PulseEstimator`. Never show a number with a warning next to it.
- Never attribute a change to the exercise. Write "Some people see their pulse drop a few beats with slow breathing. Some don't." once, on the about page.
- Breathing guide, how-it-works page: "If you feel dizzy, stop and breathe normally."

### Night watch

- Every event is a "possible breathing pause", with its clock time and how long it was quiet: "27 seconds of quiet, then a gasp."
- The doctor summary is facts only: the night, the counts, the pause table, the hours. It is made to be handed over and talked through.

### STOP-Bang

- Link to the official questionnaire (www.stopbang.ca) rather than copying it. The person types their own score; the summary prints "STOP-Bang score: N / 8".
- Never combine the STOP-Bang score with the recording into one number.

## Numbers

- BPM is a whole number. No decimals.
- Counts and durations, not scores: "38 snores, 3 possible breathing pauses, longest 27 s".
- Per-hour figures are plain counts: "about 9 possible breathing pauses per hour of listening". Never label them with severity words like mild, moderate or severe. Those words belong to a clinical index this app does not compute.

## Privacy promises

- Only promise what the code does. The code makes no network requests after page load, so "Nothing leaves this phone" is true. The `privacy-guard` hook keeps it true.
- Say where data lives: "Saved on this phone only", next to a "Delete everything" button.
- Before the permission prompt, one sentence on why and what happens to the data: "Night watch listens through the microphone. Sound is analysed on this phone and only short clips of events are kept here."

## Voice

- Short sentences, plain words, second person, sentence case buttons: "Start listening", "Check my pulse", "Print for my doctor".
- The uncanny layer may be odd and quiet ("Something else's heart is in the room"). It never refers to death, illness or the body failing.
