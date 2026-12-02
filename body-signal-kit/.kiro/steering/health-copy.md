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

## Required text

### Both apps: first screen, about page, every report

"This is a wellness tool, not a medical device. Everything stays on this phone."

### Second heartbeat

- Result card: "Camera pulse readings are estimates. Movement, light leaking around your finger and cold hands make them less reliable."
- About page: "This app cannot detect an irregular heartbeat or any heart condition."
- Before and after card: show both numbers and the quality grade of each. If either phase had less than 10 s of fair or good signal, show "Not enough clean signal to compare" and no difference.
- Never attribute a change to the exercise. Write "Some people see their pulse drop a few beats with slow breathing. Some don't." once, on the about page.
- Forehead mode is labelled "Beta, less accurate than a fingertip" on every screen where it appears.
- When quality is poor, show a dash and the hint from `PulseEstimator`. Never show a number with a warning next to it.
- Breathing guide: "If you feel dizzy, stop and breathe normally."

### Night watch, every possible pause entry

"Possible breathing pause, 21 s. This could also be you turning over or a quiet room."

### Night watch, report and printable summary signposting

Show on every report and every printed summary, even with zero pauses:

"This is not a diagnosis. Loud snoring, pauses in breathing, gasping or choking at night, and feeling sleepy in the day are common signs of obstructive sleep apnea. Only a sleep study can diagnose it. If this sounds like you or your partner, talk to a doctor and bring this summary."

If the night had 5 or more possible pauses per hour of listening, move this block to the top. Do not change its words, add red, or add alarm icons.

### STOP-Bang

- Attribution under the questionnaire and on the printed summary: "STOP-Bang questionnaire. Property of University Health Network. Chung F et al. Anesthesiology 2008;108:812-21. www.stopbang.ca"
- Result wording: "Your STOP-Bang score is 5 out of 8." Then the band from its authors: 0 to 2 low, 3 to 4 intermediate, 5 to 8 high risk of obstructive sleep apnea, quoted as their scale: "On the questionnaire's scale this is in the high range." Follow it with the signposting block.
- Never combine the STOP-Bang score with the recording into one number.

### Emergency line, about pages only

"If you have chest pain, fainting or trouble breathing, call your local emergency number now."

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
