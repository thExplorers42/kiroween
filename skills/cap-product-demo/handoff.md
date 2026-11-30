# Coding agent and remote shooter

Split the work. Do not make the shooter rebuild the product, and do not make the coding agent drive a Share dialog on a machine it cannot see.

## Coding agent owns

- The product stack, the demo artifact, local diagrams, and any binary whose printed output the voice quotes. Do not rebuild that binary.
- `narration.md`, `lines.json`, and the locked voice files.
- The face clip, once [lips.md](lips.md) is done, silent.
- Cap Studio polish the user wants to do by hand: leave their saved `project-config.json` alone.
- Ports that are not this demo. Do not kill them to "free" a port.

## Remote shooter owns

A Grok-style agent on the desktop, or a person.

- The real session: browser, editor, terminal, fullscreen after Share.
- Cap record, with system audio and no live camera.
- Playing the locked voice into the system sink if the take must contain the voice.
- Dropping the silent face onto the camera track.
- `cap project validate` and, after the user accepts a scrub, `cap export`.

If Cap's Share button needs a human click, the shooter asks the user. Do not click through private windows. Do not quote their contents.

### Grok Bot on its own box

Grok Bot shoots on its own computer, not on the user's PC. That box is usually an X11 or Xvfb desktop: no Share dialog to approve, no Wayland wall, but a fixed display (1280×800 on the JOCKY shoot) and no sound server until one is started.

- Copy the user's exact Cap build when it is self-built. Check the checksum. A public download may not exist.
- Copy the repo, binaries, voice, and face once. Each copy from the user's PC can wait on their approval, so batch them. Large files go in pieces under the transfer limit.
- Run a 14 second Cap test before installing the rest of the stack. That answers whether Cap can capture this screen.
- Drive the desktop with one action at a time and wait on the screen. Other agents get their own desktops, but keep heavy jobs and the demo ports off the box while Cap records.
- If Cap cannot capture the box, the honest fallback is the user clicking on their own PC while the shooter plays the cue sheet. Say so at once.
- The `.cap` lives on the box. Copy the whole project back to the user's `~/Videos` when they will edit in Studio, and confirm the checksum on their side.

## Copy these

Repo, the binaries you must not rebuild, certs the demo commands need, `video/audio/lines/*`, `lines.json`, `narration.md`, the diagram file, the silent face video.

Never copy an API key for the voice vendor. Never regenerate the audio because the key was absent. If the user will edit in Studio, ship the whole `.cap` directory, not only the mp4.

Do not `git push` the face, the display recording, or the `.cap`. Those files pass GitHub's 100MB limit. Download them.

## Done looks like

A `.cap` whose duration matches the voice, line 01 at t=0, `cursor.json` present, `zoomSegments` not empty, camera silent, and an mp4 exported by Cap. A contact sheet of one frame per line midpoint is the review artifact. The human scrubs Studio before you call it final.
