# Stress test

The nine drafts were checked against what actually broke on the JOCKY shoot (2026-10-15): take one, take two, the "126 tokens" pickup, the edit, and the copy of `final.cap` back to the user's PC. Each row is a failure we hit, where the draft already covered it, and the patch if it did not.

## What broke, and where the pack answers it

| What broke on a real take | Covered in | Patch |
| --- | --- | --- |
| Scripted clicks missed. Most of five minutes was one still window | [failures.md](failures.md), [SKILL.md](SKILL.md) | One-action desktop control added to the checklist |
| Wayland Share dialog the agent could not approve | [failures.md](failures.md), [shoot.md](shoot.md) | Grok Bot on its own X11/Xvfb box, in [handoff.md](handoff.md) |
| No public Linux Cap build. The user's Cap was self-built | [SKILL.md](SKILL.md) | Copy the exact build, check the checksum, in [handoff.md](handoff.md) |
| `--system-audio` failed: no sound server on the box | [shoot.md](shoot.md), [failures.md](failures.md) | Start Pulse and a null sink before `--system-audio`, test 10 seconds, in [shoot.md](shoot.md) |
| Display was 1280×800, not 1920×1080 | [shoot.md](shoot.md), [example.md](example.md) | Say the size before measuring zooms, in the checklist |
| Onboarding, VS Code first-run screens, Restricted Mode banner in take one | [failures.md](failures.md), [shoot.md](shoot.md) | None. Already there |
| Docs scroll ran out before the named collectors | [failures.md](failures.md) | None. Already there |
| Fumbled password retype, over-scrolled diagram, a terminal flash | Not covered | Pickup takes in [shoot.md](shoot.md), Pickup and EDL in [edit.md](edit.md) |
| "126 tokens" never showed: the command went through `tail` | [failures.md](failures.md) | Pipe section expanded: no pipe on proof lines, `Broken pipe` is a take problem, pickup if missed |
| Live voice playback while driving the UI drifts on a late click | Not covered | Voice during the take, in [shoot.md](shoot.md) |
| Studio rewrote `project-config.json` on quit | [edit.md](edit.md), [failures.md](failures.md) | Reworded: write only while Studio is closed. `SIGKILL` as the last resort, not the default |
| Manual zoom x/y landed off the box near an edge | [edit.md](edit.md) | Edge-bias warning added before the batch |
| Copying `final.cap` failed until it went in 25 MB pieces | [failures.md](failures.md) | Batch copies, pieces under the limit, checksum on the user's side, in [handoff.md](handoff.md) |
| Each file copy from the user's PC waited on an approval | Not covered | Batch the copies, in [handoff.md](handoff.md) |
| Lips a soft paste, head repeat every 19 seconds | [lips.md](lips.md) | None. Left alone on purpose |

## Patches applied

- [SKILL.md](SKILL.md): six checklist items (display size, Pulse before `--system-audio`, one action at a time, proof lines without a pipe, pickup plus EDL, `SIGKILL` last resort) and a link to this file.
- [handoff.md](handoff.md): Grok Bot on its own box. X11/Xvfb, fixed display, no sound server, copy the exact build, test Cap first, batch copies, the fallback, the `.cap` copied back whole.
- [shoot.md](shoot.md): Pulse null sink lines, Voice during the take, Pickup takes.
- [edit.md](edit.md): Pickup and EDL. "When Studio is open" reworded with `SIGKILL` as the last resort. Manual zoom x/y edge-bias warning.
- [failures.md](failures.md): pipe section expanded with the JOCKY case. "Copying a .cap" `SIGKILL` wording brought in line with [edit.md](edit.md).
- [lips.md](lips.md): one line linking to Residual risk below.

[design.md](design.md), [planning.md](planning.md), and [example.md](example.md) were not changed. Design was left alone on purpose: those defaults came from the finished film and the user's own Studio choices.

## Checks run on the pack

- Every relative link in the ten files resolves to a file in the pack.
- No API key, token, or private path to a secret appears in any file.
- The record line in [shoot.md](shoot.md) has no `--mic` and no `--camera`, and the path must not exist.
- Nothing in the pack tells an agent to upload, share, or start a paid call without a yes.
- The phase files do not contradict each other on `SIGKILL`, Share order, or the master clock (voice first, picture cut to it).

## Residual risk

What this test could not prove, because the JOCKY run never exercised it:

- Cap agents ([cap.so/agents](https://cap.so/agents)) were not used on this film. The `cap` record, doctor, and upload steps come from the docs, not a take. Run `cap guide --json` before trusting a flag.
- Lip sync above Wav2Lip (a real read, LatentSync, Sync.so, Kling, Hedra) was not shot. The order in [lips.md](lips.md) is a recommendation. Preview a plosive, a vowel, and a pause before you put it in the film.
- The lip sync on the shipped cut was checked from the timing and sample frames, not by watching all five minutes.
- Zoom numbers were measured on a 1280×800 display. They do not transfer to 1920×1080. Re-measure from stills.
- The x/y edge bias is from one Cap build. Another build may center. One `export-preview` settles it.
- A pickup opens with its output already on screen. That is visible to a careful viewer.
- Wayland with a person approving Share was not retested after the patches.
