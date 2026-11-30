---
name: cap-product-demo
description: >-
  Use this when making a product or project demo video with Cap (cap-cli / Cap
  Studio): plan beats, lock script and voice, record a real session, edit with
  Cap zooms, and export an MP4.
---
# Cap product demos

Ship one film: a real session, a locked voice, a silent face, zooms on the words being said. Cap Studio is where the human reviews. Their save wins.

Generic. The JOCKY cut is the appendix in [example.md](example.md), not a template to copy.

Read only the file for the phase you are in.

- Beats and voice: [planning.md](planning.md)
- Record, Cap agents, readiness: [shoot.md](shoot.md)
- What broke on real takes: [failures.md](failures.md)
- Who owns which files: [handoff.md](handoff.md)
- Frame, bubble, cursor: [design.md](design.md)
- Zooms, mix, preview, export: [edit.md](edit.md)
- Face: [lips.md](lips.md)
- Worked cut: [example.md](example.md)
- What the pack was tested against, and residual risk: [STRESS_TEST.md](STRESS_TEST.md)

Docs: [cap.so/docs/agents](https://cap.so/docs/agents), [/setup](https://cap.so/docs/agents/setup), [/workflows](https://cap.so/docs/agents/workflows), [/safety](https://cap.so/docs/agents/safety).

## Out of scope

Do not implement evasion or abuse techniques a script only names as future work. Do not regenerate a voice the user locked. Do not upload, share, or start a paid transcript without an explicit yes.

## Decide what to show

One flow. Map each sentence to one screen that is already up before the line starts and stays until the line ends.

Three acts, then a short ending:

1. What the product is, on its front door.
2. Live use of one artifact.
3. The terminal or the evidence that proves the claim.
4. Next, on diagram boxes that already exist. One closer. No new zoom.

Reject: title cards, a fake bezel baked into the pixels, slideshows, GitHub standing in for local docs, a live webcam, a voice re-roll after the user locked it.

Produce a beat table before anyone records. Columns in [planning.md](planning.md).

## Transcript

Write as a teammate walking someone through the product. Pause. Let the proof moment land. Pronunciations go into `spoken` and get baked into the audio. Speed about 0.95. Say "Next we would…" once. After the user approves the files, those files are the film. Total voice length is the film length. Screen, voice, and face share t=0.

## Voice and camera

Record with system audio. No mic. No live camera. The face is a pre-made silent track. Mute it in Cap so the narration is not doubled. How to make a mouth that survives the bubble is [lips.md](lips.md). Wav2Lip on a short loop is the method that shipped once and was rejected.

## Cap agents

Use them to record, validate, and export when `cap guide --json` works. Discover flags from that guide and `--help`. Never guess. Prefer the Cap CLI or MCP over a browser or computer-use for Cap tasks. Setup and the exact record line are in [shoot.md](shoot.md). Reads first. Show the plan. Wait for yes before record, upload, or paid work. Secrets stay out of chat. Creator auth unless the user agrees to more.

When the binary is a self-built desktop with no account, use local `cap-cli` the same way. Do not block the film on upload or auth. On some machines the command is `cap-cli` because `cap` is another package. `apt install cap` is Capistrano. Desktop opens with `Cap /path/project.cap`, never `xdg-open` on the folder.

## Real session

A person-like session: real browser, real editor, real terminal, fullscreen so the clock and dock are gone. One action at a time. Wait until the screen has finished changing before the next line. Pre-stage first-run banners before Cap starts.

Reject a scripted input path that does not wait on the UI. It produces a film of stills. Reshoot.

A finished edit with empty `zoomSegments` is incomplete. Auto zoom needs real clicks in `cursor.json`. A take with a handful of moves and no clicks cannot auto-zoom: hide that cursor and write manual zooms. Do not invent clicks.

Prefer the user's native resolution, usually 1920×1080. If the recorder is a smaller virtual display, say the size out loud and either match it or letterbox later. Zooms measured on 1280×800 do not transfer to 1920×1080.

## Before Cap starts

Stack up. Demo host in the state the voice will name. The demo artifact is already in the editor, not the default template. You know what Validate, Launch, and the evidence view will show. Copy the artifact to a stable path so compiler commands do not depend on UI state. Do not rebuild a binary whose printed output the voice quotes. Do not kill unrelated ports.

## Edit

Cut at stillness. Fit the picture to the locked voice. Put the silent face on the camera track. Manual zooms on proof numbers and on named diagram boxes. Preview a still before you trust a coordinate. Export through Cap so the zooms and the bubble are Cap's. Keep the `.cap` project. The mp4 is the deliverable.

QA: one frame at each line's midpoint, duration within a second of the voice, line 01 at 0.0, mouth locked because every track shares t=0.

## Design defaults

Pulled from the finished project, not from a slideshow.

- Recording pixels: fullscreen app, no title slide, no bezel drawn into the capture, no banner that says the film is fake.
- Studio chrome, applied by Cap at edit time: light macOS frame, product name in the title, plain blue wallpaper, padding about 16, squircle corners. That frame is Cap's. It is not a second fake window on top of a window.
- Light UI for the console. Dark for diagrams and the terminal.
- Face bubble small, bottom-right, silent. On for the whole film when the mouth is good enough to watch for the whole film. Otherwise open and close only.
- Cursor: Cap's cursor, visible, when the click log is real. Hidden when it would teleport.
- Alignment space in the product is fine. Random gaps are a missed cut.

Numbers and the reason for each are in [design.md](design.md).

## Pipeline

```
- [ ] One flow, three acts, beat table
- [ ] narration.md plus lines.json (text vs spoken). User locks the voice
- [ ] Product ready. Banners dismissed. Script on a stable path
- [ ] Record: system audio, no mic, no live camera. Validate the .cap
- [ ] Face from lips.md, silent, same timeline
- [ ] Manual zooms where auto zoom has no clicks. Preview stills
- [ ] Human scrubs in Studio. Export only after that
- [ ] Grok Bot or Xvfb shooter: display size said out loud before any zoom is measured
- [ ] Pulse or PipeWire sink live before `--system-audio`. A 10 second test take has sound
- [ ] One desktop action at a time. Each screen finished before the next line
- [ ] Proof lines (count, PASS, signature valid) shown without `head` or `tail`
- [ ] Fumbled beat fixed with a pickup take and an EDL, not a full reshoot
- [ ] Studio stopped with a normal quit. `SIGKILL` only as the last resort
```
