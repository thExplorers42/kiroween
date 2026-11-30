# Look of the film

These are the values in the JOCKY project (`background`, `camera`, `cursor` in `project-config.json`). Start the next product here. Change a number only when a preview still shows a reason.

The recording is the fullscreen app. No title slide and no bezel drawn into those pixels. Cap Studio then puts that capture on a wallpaper, with padding and its own window frame. That frame is the title. It is not a second fake window composited in ffmpeg.

The face is small, bottom-right, on for the whole film when the mouth can be watched for the whole film. A Wav2Lip loop cannot. See [lips.md](lips.md).

## Background and frame

| Field | Value | Why |
| --- | --- | --- |
| Wallpaper | `/usr/lib/Cap/assets/backgrounds/blue/1.jpg` | Cool, plain, no texture fighting the UI |
| Blur | 6.9 | Softens the wallpaper so it reads as a field, not a photo |
| Padding | 16.1 | A even margin. Tight enough that a 1280-wide capture still has room for type |
| Rounding | 7.5, `squircle` | Matches the macOS frame. A sharp rect against a squircle frame looks like two products |
| Inset | 0 | No second crop inside the padding |
| Crop | null | The take was framed in fullscreen. Cropping in Cap would throw the zoom coordinates off |
| Shadow | 73.6 | Lifts the screen off the wallpaper |
| Advanced shadow | size 14.4, opacity 68.1, blur 3.8 | A short, dark contact shadow. A large blur reads as glow |
| Border | null | The frame already draws an edge |
| Frame | style `macOS`, theme `light`, title = product name, url `Cap.so` | Light chrome on a dark product. The url is decoration from Cap, not a claim that the film is hosted there. Set `title` to the product name (`JOCKY`) |
| Notch | null | Off |

`aspectRatio` stayed null. Color correction stayed at preset `none` on both screen and camera. No vignette, no grain. A grade on a dark IDE crushes the diagram boxes.

Hotkeys `show: false`. Keyboard overlay null. Captions null. No text segments, no masks, no scene segments. The voice is the narration. Burned-in captions fight the zoom and the face.

Screen motion blur `1.0`. Movement spring stiffness 200, damping 40, mass 2.25. Leave these unless a zoom feels late or rubbery in Studio.

Timeline: one segment, timescale 1. Do not speed up a technical demo to hide a wait. Cut the wait.

## Camera

The face is bottom-right, small in the wide shot, larger while zoomed, so it stays a person and not a second screen.

| Field | Value |
| --- | --- |
| hide | false |
| mirror | false |
| position | x `right`, y `bottom` |
| manualPosition | about 0.91, 0.88 |
| size | 20 |
| zoomSize | 60 |
| scaleDuringZoom | 0.7 |
| shape | `square` |
| rounding | 100, type `squircle` |
| shadow | 62.5 |
| advanced shadow | size 33.9, opacity 44.2, blur 10.5 |
| backgroundBlur | off |

`scaleDuringZoom` 0.7 keeps the face from swallowing a zoomed label. It does not move the face. The face still covers the bottom-right of the zoomed picture. Plan every zoom as if a rounded square sits on that corner.

The camera file is the face clip with **no audio**. How that clip is made is in [lips.md](lips.md). Mic volume can stay 0 dB because the track is silent. Do not turn on Cap's audio isolation to "fix" a voice that lives on the system-audio track.

Prefer the bubble on for the whole film, this size, this corner, audio muted. That is what the finished project does. Drop to open-and-close only when the mouth is the soft paste in [lips.md](lips.md). The bubble is never the subject of a zoom.

`zoomSize` 60 makes a Wav2Lip mouth obvious, because that model draws the lips at 96×96 and this number enlarges them. After a sharper face (a real read, or LatentSync), 60 is reasonable. Until then, keep `zoomSize` close to `size`.

## Cursor

Prefer it visible: Cap's cursor, size 100, type `auto`, animation `mellow`, during real use. Hide the clock and the dock. Hide the cursor only when the log would teleport.

The worked example had 19 moves and 0 clicks, so that film set `cursor.hide: true`. A later take with real clicks keeps the cursor and can auto-zoom. Do not hide a good log to match the bad one.

If a future take has a real, dense cursor, show it: size 100, type `auto`, animation `mellow`, tension 470, mass 3, friction 70, motion blur 1, svg on, ripple off. `hideWhenIdle` with a 2 second delay is the alternative to a hard hide, and only when the path of the cursor is honest.

`raw: false`. A raw cursor on a sparse log looks worse, not more authentic.

## What fullscreen already did

The clock is gone because the shooter went fullscreen, not because Cap has a clock setting. If a clock, a dock, or a "Sign in" control from the editor is visible, fix the take. Do not cover it with a zoom and hope.
