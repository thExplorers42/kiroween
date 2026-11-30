# Worked example: JOCKY

A forensics language and console. The film is one case, `INC-PROC`, seen three ways: in the console, on the local diagram, and in `jockyc`. About five minutes of picture plus a short closer. Project: `~/Videos/final.cap`, pretty name "JOCKY demo final", Linux, one segment.

Use this as a pattern for shape and pacing. The product-specific names stay in that product's `narration.md`. Do not copy the JOCKY script into another film.

## The argument

1. Who is speaking, and that this is a prototype plus next steps.
2. What it is: scripts that examine a computer and a network from one console.
3. The prototype loop: write, compile and sign, an agent already on the machine reads, evidence comes back.
4. The live path: sign in, the enrolled host, the script (three artifacts, one rule, a test, an emit), documentation, Validate, Launch, evidence files, an empty Findings view that is explained (the rule wants a deleted executable this machine does not have).
5. The same run on the diagram: script, signed job, per-OS steps, the language-shape box (promised, then used in the ending), the console, enrollment, approval, audit, mutual TLS, host and network profiles, signed evidence.
6. The compiler, seven commands, each with its output held: tokens (126), ast, check (Allow), test (PASS), ir, build, verify.
7. Next steps, on boxes already shown: language shape, delivery pipeline, in-memory agent, an alternate path for the traffic.
8. One closer, overview held, no new zoom.

Beat table (voice starts). Picture must already be up. `26-close-thanks` was added after the 25 lines were locked.

| Start | Audio | Screen while it plays |
| --- | --- | --- |
| 0.00 | 01-open-hi | Sign-in |
| 11.19 | 02-open-what | Sign-in |
| 22.99 | 03-open-proto | Sign-in |
| 33.34 | 04-demo-signin | Sign-in, then the host list as the line ends |
| 38.03 | 05-demo-editor | The demo script in the editor |
| 52.01 | 06-demo-docs | Local docs, collectors scrolling |
| 61.72 | 07-demo-validate | Validate, then the Allow table |
| 78.99 | 08-demo-launch | Launch, evidence files, empty Findings |
| 95.81 | 09-diag-here | Overview diagram, local file |
| 97.71 | 10-diag-script | Overview, script and signed-job boxes |
| 126.78 | 11-diag-cmc | Overview, console and enrollment boxes |
| 150.47 | 12-diag-profiles | Host and network figures |
| 155.43 | 13-diag-evidence | Profile figure was still up. The voice names evidence this figure does not contain |
| 182.18 | 14-comp-intro | Terminal |
| 188.17 | 15-comp-tokens | Token count, including 126 |
| 201.13 | 16-comp-ast | AST output |
| 208.61 | 17-comp-check | Allow table |
| 213.76 | 18-comp-test | PASS line |
| 222.54 | 19-comp-ir | IR text |
| 235.82 | 20-comp-build | Build output |
| 240.93 | 21-comp-verify | Verify output |
| 245.06 | 22-next-shape | Overview, language-shape box. "Next we would" once |
| 252.08 | 23-next-pipe | Pipeline box |
| 263.41 | 24-next-mem | In-memory box |
| 280.59 | 25-next-cdn | Traffic box |
| 289.27 | 26-close-thanks | Overview held |

The line that failed this test was the signed-evidence paragraph. The voice talks about findings, Sigma, and YARA while the picture is still the profile diagram. A later film either cuts to a figure that contains those words or loses the sentence. Zooming harder on the wrong figure does not fix it.

## Voice

`video/narration.md` holds Screen notes and Voice blocks. `video/audio/lines.json` holds `id`, `seconds`, `text`, and `spoken`.

Aliases that earned their place: the speaker's name spelled for the model, the team name spelled so it is not one mashed word, the product said so the stress is obvious, the compiler binary said as words, acronyms letter-spaced (`C M C`, `T L S`, `J I R`), a signature algorithm said as "ed two five five one nine", and a rules format said so it is not pronounced as a word.

The closer was written after the 25 lines existed. It was generated alone and mixed into the silent tail. The earlier lines were not regenerated.

A deeper copy of the whole narration was made and rejected. The film uses the original files.

## Face

The camera is Wav2Lip GAN on a 19.2 second webcam clip, looped to about 4:56, cut into 20 second chunks, with a fixed face box and smoothing off. The model audio was discarded. The human was right to be unsatisfied: the lips are a soft paste, and the head motion repeats every 19 seconds, which Cap then enlarges during zooms. The next cut follows [lips.md](lips.md): a real read if the speaker can do one, otherwise LatentSync 1.6 on a GPU, face held for the open and the close.

## Pictures the shooter had to hit

Sign-in, hosts, the script in the editor, the docs page, Validate and the Allow table, Launch, the evidence table, Findings empty, `docs/diagrams.md` opened locally (overview, then profile expansion), then a real terminal with the seven compiler commands and their output, then the overview again for the ending.

Fullscreen, so the clock is gone. The editor's own sign-in control and a case id that did not match the script in early frames are take problems. A zoom cannot rename a case id.

## Zooms that worked

- The sign-in card at about 2×, centered, for the open.
- The host row soon after, amount under 2, focal x near 0.22.
- The script in three steps down the same column (y about 0.30, 0.50, 0.74) at amount 1.85 and x about 0.26. That is the scroll.
- Docs, then the Allow table, then the evidence filenames, then the empty Findings line. Amount 1.5 to 1.9. Focal x pulled left when the first letters clipped.
- Overview boxes, one per sentence, amount mostly 2.2 to 2.6, on the box center measured from a still.
- Profile expansion as a walk down the figure, not one locked crop. A 3.6× zoom whose center sat just outside "When pcap is a path" showed a label and a dark margin. The replacement is several stops: collectors, then `network_profile` and both branches, then the pcap children including `pcap_tls` clear of the face.
- Compiler output slightly zoomed (about 1.2 to 1.7) with x small enough that "126" and "PASS" keep their first character. The first pass clipped those characters. The fix was x and amount, not a higher zoom.
- The four ending boxes at about 2.5 to 2.6, held for the whole sentence.

The human then moved some profile focal points again in Studio. Those saved values stay. The method is the still, then their eye.

## What the shooter actually had

Display 1280×800 at 60fps, not 1920×1080. Say that constraint before measuring zooms. Cursor log: 19 moves, 0 clicks, so the cursor is hidden and every zoom is manual. `zoomSegments` were empty on the raw take. That take was incomplete until they were written. System audio is the locked voice plus a closer mixed into the tail. Camera is silent.

Record flags that match this desktop's `cap-cli`: `--mode studio`, `--system-audio`, `--detach`, `--json`, `--path` to a path that does not exist yet. No `--mic`, no `--camera`. Open with `Cap /home/shiwani/Videos/final.cap`.

Export pattern once the human accepts the scrub: a Cap export to something like `…/out/<Product>_demo_final.mp4`, with `final.cap` kept as the editable project. The mp4 is the deliverable. The project is what you hand back if they will nudge zooms themselves.

The "126 tokens" line is `15-comp-tokens`, starting at 188.17s. The first zoom on that output clipped the `1`. The fix was a lower amount and an x near 0.14, checked with a still. Same failure on `PASS` at 214.8s.

## Cap agents, as this film would use them next time

This cut did not go through [cap.so/agents](https://cap.so/agents). The edit machine used `cap-cli export-preview` and the `Cap` binary. That was the right split for zooms, and the slow part was the remote take coming back as a project we then repaired by hand.

Next time, the recording machine runs the agent flow in [shoot.md](shoot.md): doctor, targets, confirm, detached record, stop, validate, hand over the `.cap`. The edit machine does voice, face, and `zoomSegments`. After the human accepts a scrub, an upload is a separate confirmation, and review comments go through `cap-cli caps comments add` only after they approve the exact sentence and timestamp. `cap-cli caps context` is how a later session recalls what the published film says, without re-deriving it from memory.
