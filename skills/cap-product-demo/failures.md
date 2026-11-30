# Failures to prevent

Each one happened on a real take. Check it before you call the film done.

## Share dialog on Wayland

Cap may sit on a Share prompt. Over a fullscreen app that click often misses. Sequence: start Cap with the app **not** fullscreen, complete Share, then fullscreen (F11 or the browser's full-screen flag). Confirm the top rows of the capture match the app background. A clock in those pixels means fullscreen never happened.

## System audio

`--system-audio` records the monitor of a real Pulse or PipeWire sink. Silence means you captured a dead sink. Play the locked voice into that sink, or record silent and lay the voice on in the edit. Do not record the mic "so there is some audio."

## Editor resets to the template

Navigating away can replace the demo artifact with the default template. Re-paste before Validate, or load the artifact from the stable file every time you enter the editor. A case id that changes mid-take cannot be fixed with a zoom.

## Docs scroll misses the names

If the voice lists collectors, the scroll has to reach those names while the line is playing. One short flick that stops early is a miss. Time one long scroll, or three short ones, each finished before the next name.

## Compiler output cut by a pipe

`head` or `tail` on a command whose proof line is the one that got cut, plus a broken pipe, means the viewer never sees the number. On the JOCKY take the "126 tokens" line never showed because the command went through `tail`. Show the command without a pipe, or keep enough lines that the proof (token count, PASS, signature valid) is fully on screen. A `Broken pipe` message on camera is a take problem. Run every proof command once off camera and read the exact line. Hold it for the whole sentence. If it is still missed, record a pickup of that one command.

## First-run chrome

VS Code Restricted Mode, welcome, onboarding, a "Sign in" button in the editor title. Dismiss all of it before `record start`. If it is in the take, reshoot that section.

## Scripted input that does not wait

Mutter, libei, or any click script that advances on a timer produces a film of stills: the voice describes a click the picture never finishes. Reject it. Reshoot with a wait on the UI change.

## Sparse cursor

A `cursor.json` with a handful of moves and zero clicks cannot drive auto zoom. Those moves teleport if you show them. Hide the cursor and author `zoomSegments`. Do not add fake clicks to feed auto zoom.

## Copying a .cap between machines

The project is a directory of video files, often over a transfer limit. Split the copy. Open with `Cap /absolute/path/project.cap`. Opening the folder with `xdg-open` opens a file manager. A normal quit of Studio overwrites `project-config.json` with whatever it had in memory. Edit the file on disk only while Studio is closed. If Studio is already open and will not quit without saving over your edit, `SIGKILL` is the last resort: confirm the file, then launch.

## Cap agents missing

A self-built Cap, Xvfb, or no account still records and edits through local `cap-cli`. Do not block the film on `cap auth` or upload. Upload is a later yes.

## Voice and picture disagree

The voice names a thing the current figure does not contain. Move the picture or cut the sentence. A tighter zoom on the wrong figure makes the miss louder.

## Zoom on the margin

Amount above about 3.2, or a focal point just outside a box, frames black padding and one label. Preview the midpoint. Read the children of the box, not only its title.

## Lip sync that does not survive the bubble

A short webcam loop, Wav2Lip, 20 second chunks, smoothing off. The mouth is a soft paste and the head repeats. Cap then enlarges the bubble during zooms. See [lips.md](lips.md).
