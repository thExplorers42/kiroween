# Editing

Do the zooms and the voice on a copy of the project. Back up `project-config.json` once before the first zoom write. After the human saves in Studio, that file is the source of truth. Do not revert their nudges.

## When Studio is open

Studio keeps the config in memory and writes it on a normal quit. A `SIGTERM` is a normal quit. Write `project-config.json` only while Studio is closed: quit, write, read the file back, confirm the zoom count and the focal points, then launch. If the human has saved in Studio, their file wins. `SIGKILL` the `Cap` process only as the last resort, when Studio is open and a normal quit would overwrite a file you must keep. It drops anything unsaved in Studio, including their nudges.

Open the editor with:

```bash
Cap /absolute/path/to/project.cap
```

If the log shows a recorder and no `Editor open` line, run the same command again. Confirm the log names this project path. Do not use `xdg-open`.

## Manual zooms

Auto zoom is the wrong tool unless the cursor log has real clicks on the objects you care about. Author `timeline.zoomSegments`. Segments do not overlap. A gap between them eases back out and reads as a rest between sections. Contiguous segments (this `end` equals the next `start`) play as a move, which is how you scroll a file or walk a diagram.

Each segment:

```json
{
  "start": 40.2,
  "end": 43.2,
  "amount": 1.85,
  "mode": { "manual": { "x": 0.26, "y": 0.30 } },
  "glideDirection": "none",
  "glideSpeed": 0.45,
  "instantAnimation": false,
  "edgeSnapRatio": 0.25
}
```

`x` and `y` are normalized 0–1 on the **display**, not on the framed export. On the build that cut the worked example, that point landed in the middle of the zoomed frame. `edgeSnapRatio` can pull it toward an edge, which looks like a different convention. Confirm with one `export-preview` before a batch. Do not copy a coordinate guess from an old note. `amount` is about 1 to 4.5. `glideDirection` is `none`, `left`, `right`, `up`, or `down`. Leave glide at `none`. A step from one focal point to the next is easier to preview than a drift that slides off the label. `instantAnimation: true` is for still previews only. Turn it off in the film.

Warning: `x` and `y` can look like an edge position, not a center. Near the edges of the display the build biases the frame toward that edge, so a focal point of 0.85 does not center a box at 0.85. Measure, preview, then batch.

`edgeSnapRatio` 0.25 pulls the focal point toward an edge. That is fine in the middle of a window. Near a box that already sits on an edge, drop it to about 0.05 or the snap lands in the margin.

### How much, and where

| Subject | Amount | Focal point |
| --- | --- | --- |
| Sign-in card, centered | about 2.0 | 0.50, 0.50, if the card is actually centered |
| Code, left aligned | 1.6 to 1.85 | x about 0.14 to 0.26, so the first character stays in frame. Step y down the file (0.30, then 0.50, then 0.74) to scroll |
| A table or a short status | 1.5 to 1.65 | On the words, biased left |
| One diagram box | 2.2 to 2.6 | The box center, measured from a still, not guessed |
| A diagram branch (parent plus children) | 1.75 to 2.2 | Low enough to include the children, high enough that the parent is still in frame |
| Terminal output | 1.5 to 1.6 | x low. The first character of a count or a PASS line is the one that gets clipped |

Above about 3.2 on a diagram, you are often looking at wallpaper beside the box. If a preview is a single label and black around it, zoom out and move toward the children.

The face covers roughly the rightmost fifth and the bottom quarter of the **zoomed** frame. After you pick x, y, and amount, check the label's position in the preview, not in the source still. A box at source x 0.80 can still fall under the face if the focal x is too far left.

### Place a zoom on the sentence

1. From the line timings, note when the sentence names the object.
2. Scrub the display (a still at that time) and confirm the object is actually there. If the page is late, move the zoom to the frame, not the script.
3. Measure the object on the still as fractions of width and height.
4. Write a segment that starts just before the name and ends when the sentence moves on.
5. Render a preview. Read every label you meant to show. If the first or last character is gone, move x toward that side or lower the amount. If the face covers it, move the focal point so the label travels away from the corner.

Scrolling a code block is three or four segments with the same x and a y that walks down. Walking a diagram is the same idea from top to bottom: the row of collectors, the parent node, the left branch, the right branch. Hold each stop long enough to read it (about four seconds, longer if the sentence is longer).

## Pickup and EDL

When a beat comes from a pickup take, keep an EDL: one row per beat with the line id, the source take, the source in and out seconds, and the start on the voice timeline. Cut the clean beats from the main take and the pickup beat from its own `.cap`. Trim fumbles (a password retype, an over-scroll, a stray terminal flash) at stillness. Fit every source window to the locked line start, not the other way round. A pickup opens with its output already on screen. Say so in the handoff note. Remap `cursor.json` to the new times, or hide the cursor for that beat.

## Preview a frame

`export-preview` reads the settings JSON you pass. Put the zooms in `project-config.json` first, then pass that file's contents, or you will preview the previous film and think the new focal point failed.

Add three keys the project file does not have: `fps`, `resolution_base` as `{ "x": 1280, "y": 800 }` (the display size, not a guessed 1920), and `compression_bpp` 0.0. `--settings-json` is the JSON string, not a path.

```bash
cap-cli export-preview --frame-time 168 \
  --settings-json "$SETTINGS" \
  /absolute/path/project.cap
```

Stdout is a JSON object with `jpeg_base64`. Decode it and look at the picture. Python stdout is block-buffered. Run `python3 -u` or you will think the render hung.

Render the midpoint of each new segment. Look for: the words named in the voice, the first character of those words, and the face clear of those words. Fix, render again, then open Studio.

## Voice

One voice for the whole film. Generate each line from its `spoken` string. Keep the files. Store duration in seconds next to the line id.

JOCKY used ElevenLabs multilingual v2, stability 0.42, similarity boost 0.85, style 0, speaker boost on, speed 0.95. The key stays out of the repo, out of chat, and out of the skill. Load it inside the script that calls the API.

Do not pitch-shift after the human accepts the voice. Rubberband at one semitone already sounded like someone else, and it shortens each line, so every later timestamp drifts.

Mix onto the system-audio track. Leave the camera silent. For a line that must land in a silent tail, delay it to that time and mix with `amix` at `normalize=0` and `duration=first`, so the mix does not stretch the film or duck the earlier lines. Back up the audio file before the mix.

A new closer at the end is allowed. New words in the middle mean a new line, a new duration, and a check that every later zoom still matches.

## QA before Studio

Render one still at the midpoint of every line. Check: the screen column of the beat table, the first character of any proof number, the face clear of that number, duration within about a second of the voice, line 01 at t=0. Lips match only if the face was built on the same clock. A contact sheet is the thing you show. A single pretty frame is not.

## Export

Export only after the human has scrubbed in Studio. `cap-cli export <project.cap> --output name.mp4 --json` and wait for the terminal event. Upload is a separate yes, with the title they chose. Do not invent the share URL. Read it from the command's JSON.
