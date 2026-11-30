# The shoot

The recording machine returns a real session as a `.cap`. Voice files already exist. The face is added from [lips.md](lips.md), not from a live webcam.

## Ready before record start

- Stack is up. The demo host is in the state the voice names (online, enrolled, or sitting on the sign-in card).
- The demo artifact is in the editor, not the default template. First-run banners are dismissed (restricted mode, welcome, onboarding).
- You have clicked Validate and Launch once, off camera, and you know what the evidence view shows, including an empty state the voice will explain.
- The artifact also lives at a stable path (`/tmp/...`) so terminal commands do not depend on the editor.
- The binary whose output the voice quotes has not been rebuilt.
- No unrelated port was killed to make room.

## What the file must contain

- One display of a real browser, a real editor, a real terminal. Fullscreen, so the top pixels are the app background. A clock there means fullscreen failed.
- Docs from the local tree. GitHub is not opened.
- `cursor.json` with the real moves. Clicks, if the person clicked. Empty of clicks is allowed only if you then hide the cursor and write manual zooms.
- System audio: the locked voice, or silence you will replace. No mic.
- No live camera track. The face arrives later, silent.

## Record with Cap

Discover flags with `cap guide --json` and `cap record start --help`. The contract on the machine that cut the worked example:

```bash
# path must not exist, not even as an empty directory
stdbuf -oL cap-cli record start \
  --mode studio \
  --screen <id from cap-cli targets --json> \
  --system-audio \
  --detach \
  --json \
  --path /absolute/new-project.cap
```

No `--mic`. No `--camera`. `--mode studio` is the default. Keep `recordingId` and `path`. Drive the beat table. Then:

```bash
cap-cli record stop --id <recordingId> --json   # require recordingMetaExists: true
cap-cli project validate /absolute/new-project.cap --json
```

`stdbuf -oL` matters because record events are line-delimited JSON and a buffered pipe hides them until the process exits.

Share on Wayland: start with the app **not** fullscreen, let the user complete Share, then fullscreen. See [failures.md](failures.md).

System audio needs a live Pulse or PipeWire monitor. Play the locked lines into that sink, or record silence and mix later. On a Grok Bot box or bare Xvfb there is often no sound server at all, and `--system-audio` fails at start. Start Pulse and a null sink, make it the default, and record a 10 second test before the real take:

```bash
pulseaudio --start
pactl load-module module-null-sink sink_name=demo
pactl set-default-sink demo
```

## Voice during the take

Do not try to fire the 25 lines live while you drive the UI. A late click then pushes every later line. Record the session with silent or test audio, and place the locked lines in the edit at the moment each screen is up. The audio timeline stays the master clock. The picture is cut to it.

## Two installs

| Install | Use |
| --- | --- |
| Cap agents ([cap.so/agents](https://cap.so/agents)) | `curl -fsSL https://cap.so/install-cli.sh \| sh`, then `cap agents install --target cursor --component all` (or `claude`, or `codex`). Dry-run first. Current agent only. Then `cap doctor --json`, `cap targets --json`, the record line above with `cap` if that shim exists |
| Self-built Cap, Xvfb, no account | Same record and validate through `cap-cli`. Skip auth and upload. The film does not need them |

Reads need no confirmation. Record, upload, and paid transcripts do. Show the screen id, the path, and that mic and camera are off. Wait for yes. Creator auth unless the user agrees to admin or full. Never put `CAP_API_KEY` in chat.

## Resolution

Prefer the user's native desktop, usually 1920×1080. A virtual display at 1280×800 is a constraint you say out loud. Either start a matching display or accept it and letterbox in Cap. Do not pretend a 1280 zoom map fits a 1920 capture.

## After the file arrives

- Duration close to the voice. Pictures match the beat table. One action has finished before the next line.
- Count clicks in `cursor.json`. Zero clicks means manual zooms and a hidden cursor.
- Keep the project outside the git repo (`~/Videos/name.cap`).
- If the take is a timer-driven puppet (clicks that do not wait), reject it and reshoot. Do not edit it into a film.

## Pickup takes

A take with one fumble is not a reshoot. Name the beat that failed (a password retype, a proof line cut by a pipe, an over-scroll), stage only that screen, and record a short pickup into a new `.cap` path: same display, same window size, same fullscreen. Fifteen seconds with the output held is enough. Write down which take and which seconds feed each beat. That list is the EDL in [edit.md](edit.md). Reshoot the whole session only when the fumbles outnumber the clean beats.
