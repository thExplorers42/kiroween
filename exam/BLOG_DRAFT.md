# Building a room you can fail in

Exam started as one sentence: a puzzle where the rules are the haunting. You sit an exam with a blank paper and three rules, and every rule is a way to vanish.

## A stage, not a page
Everything happens on a fixed 1600×900 painted stage. On a laptop it is letterboxed; on a phone a camera crops the painting so the scene sits above a dock of captions and choices. The only live text inside the painting is the LED clock. The paper is a real 600×700 element mapped onto the painted sheet with a homography, so the breath trick, the pencil and the magnifier all land in perspective.

## The lens
The magnifier sprite has its glass punched out. Underneath it sit a magnified copy of the plate and the sheet, and the tiny print is drawn again at lens scale so it stays crisp. Finding it takes a slow sweep; the game waits for you to linger before it reacts.

## One clock for eight people
The group room was specified and built with Kiro: a requirements, design and tasks spec, then task execution into a pure state machine (`game.js`), a storage adapter (memory, file or Neon Postgres) and one Vercel endpoint. Phases are derived from three timestamps, so every phone agrees on the clock without websockets; clients poll every 1.5 seconds. When three browsers showed table talk failing during the rules, a Kiro bugfix spec added a `not_started` error with fail-first tests, and the client now holds the action until the clock starts. The full logs are in `kiro-log/`.

## Sound
No audio files except the invigilator's voice. The hall is WebAudio: brown-noise room tone, a 100 Hz fluorescent hum, a ticking clock, paper and pencil from filtered noise, and a convolver for the corridor.

## What I would do next
A proper rejoin screen for dropped phones, a few more fragments so repeat groups get new lies, and a hand-drawn pass over the generated faces.
