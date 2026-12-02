---
name: count-voice-not-words
description: Detect "signs of life" in a room by counting seconds of voice activity on the device, without recording, storing or sending audio. Use when an app needs presence, activity or "house too quiet" detection with strong privacy.
---

# Count voice, not words

## The rule
Audio never leaves the device and is never stored. Each 100 ms frame is reduced to one number (RMS energy in the speech band) and dropped. Only "seconds of voice in the last minute" is reported.

## Step 1: Copy the detector
`references/voice-activity.ts` is a dependency-free class (Web Audio API): a band-pass filter around 900 Hz, an RMS meter every 100 ms, an adaptive noise floor that falls fast and rises slowly (so a fridge or fan becomes the baseline), and a threshold of three times the floor.

## Step 2: Mute it while the app speaks
Set `muted = true` while your own text-to-speech plays or while push-to-talk records, or the app counts itself.

## Step 3: Report counts only
Post `{ kind: "voice", seconds }` once a minute when seconds > 0, and flush on `visibilitychange` to hidden. Store events, not audio.

## Step 4: Make the rule explainable
Show the family the rule as a sentence ("Tell me if no voice is heard for 4 hours between 8:00 and 21:00") and measure quiet from the later of the last voice and the morning wake time, so nights do not trigger alerts.

## Step 5: Give a no-microphone path
A demo button that adds 30 seconds of simulated voice, so the flow can be tested without permissions.
