---
name: product-teaser-video
description: "Use when the user wants a short product film (teaser, trailer, launch or vision video, demo film, or a \"cold open like <reference ad>\") for any D2C, B2B SaaS or dev-tool product: script and VO, archival/AI/screen-recorded visuals, Remotion build, audio mix, QC and feedback rounds."
---

# Product teaser / launch film

Build a short film for a product: a vision teaser, a launch film, a demo film, or a cold open plus a demo. It works for D2C, B2B SaaS and dev tools. You write the script, record the voice, source the visuals (archival, AI-generated, screen recordings), build it in Remotion, mix the audio, run QC, and iterate with the user in rounds until each section is locked.

Use this when the user asks for a teaser, a trailer, a launch video, a hype or vision film, a product demo film, or a "cold open like <famous ad>". For a plain screen walkthrough with narration, use only steps 4c, 7 and 8.

## 1. Gather inputs (ask once, in one batched message; default the rest)
- **Product**: name (and any alternates still undecided), one-line value prop, the "magic moment" (the one thing it does that feels like magic), and a live URL or demo account.
- **Audience and persona**: who watches, and where (investors, a judge panel, buyers, devs, social feed).
- **Opener**: the team or product name lockup, plus a tagline or site line if one exists.
- **Length and format**: 15 / 30 / 60 / 90–120 s; 16:9 master, plus 1:1 or 9:16 cuts if needed.
- **Tone**: epic/documentary, upbeat/playful, calm/premium, technical. Ask for 1–2 reference videos (a link, plus what they like about each).
- **Voice**: VO or music only; gender and age, accent, deep/warm/conversational.
- **Hard rules**: real data only? Which brands, logos or people may appear? Deadline?
Write the answers into `docs/FILM_BRIEF.md`. Every later brief points to it.

## 2. Study the references before writing anything
- Get the reference video. If yt-dlp is blocked, fall back to its thumbnails or storyboard frames, and say plainly what you could NOT measure. Never invent shot counts.
- Measure the rhythm when you can, with `ffmpeg -vf "select='gt(scene,0.3)',showinfo"`: shot count, mean and median shot length, where the long holds fall, and VO words per second.
- Write the grammar out as a list (5–10 rules) and adopt it on purpose. Two patterns that worked:
  - **Documentary vision teaser** (a16z "It's Time To Build"): a mean shot of about 1.2 s (median 0.8 s), bursts of 0.2–0.5 s cuts on the beat, 6–10 s holds on the big lines. A quiet open builds to a crescendo, then black and the logo, with the last line spoken over near-silence. A calm, low narrator at about 2.1 words/s. One grade throughout (sepia/contrast, grain, vignette).
  - **Workspace-style product ad** (Google Workspace / Vids): one idea per shot, held 1–3 s. Show the active UI component, not the whole screen, cropped, enlarged 1.7–2.5× and floating on a bright stage. Use grow-to-fill transitions, typed text with a caret, a big friendly hand cursor that taps, tool logos as characters, one "magic" gradient where the AI acts, tilt/blur/parallax for depth, a few huge words at most, and end on a lockup.

## 3. Structure template
Write a beat table: `beat | start–end s | VO line | picture | on-screen text | music/SFX | cut feel`.
- **Vision + demo (B2B, 90–120 s)**: cold open with VO (35–50 s: history or stakes → problem → "<Product> is our first step") → hard energy switch → story/demo with no VO (55–70 s, 8–12 caption beats along the real workflow: input → magic moment → proof → outcome) → lockup + credits (4 s).
- **D2C (15–60 s)**: hook in the first 2 s (the product or the pain, close up) → 3–5 benefit beats tied to sensory moments → social proof → offer + CTA lockup. Shoot for 9:16 first. Captions must be readable with the sound off.
- **Dev tool (30–90 s)**: the pain in one terminal or code shot → typed command or API call → result appears instantly → 2–3 "and it also…" beats → install line / URL lockup. Use real output, monospace type, and dark or light to match the product.
- Rule for all three: picture follows voice. Lock the VO timing first, then cut the picture to it, then snap the music hits to the cuts.

## 4. Script and VO
- Aim for 2.0–2.3 words/s at a documentary pace (up to 2.6 for upbeat). Sum the words plus the pauses, then check the result against the slot length.
- Use short lines. Mark pauses in the script: `||` ≈ 0.8 s, `|||` ≥ 1.5 s. One-word lines ("Steam." "Steel.") need room around them.
- Spell names and numbers the way they should sound: "Venture O S", "zero point seven", "twenty twenty-six".
- For drafts, use free scratch VO (`edge-tts`, e.g. a Neural voice with `--rate=-12%`) and label it TEMP. It is not cleared for release.
- For release VO, use ElevenLabs (or another licensed TTS, or a human):
  - Audition 4–6 voices on the same 3 lines and let the user pick.
  - Settings that worked for a deep documentary voice: `eleven_multilingual_v2`, stability 0.5, similarity 0.8, style 0.2, speaker boost on, speed 0.9 (0.85 on one-word lines), a fixed seed.
- **Record ONE continuous take of the whole script** with `<break time="Xs" />` tags, through the `with-timestamps` endpoint. Then split it per line (`vo_take_split.py`).
  - Takes stitched line by line sound like different voices and drift in pace. Users notice this immediately.
  - Split on the character alignment plus energy edges, keep 40 ms of head and tail, fade in 8 ms and out 25 ms, and level every line to −20 LUFS.
- Keep the voice ID and settings in `lines.json`. Keep the API key in env only, never in files, logs or briefs.

## 5. Visuals
### a. Archival / licensed footage (vision beats)
- Sources: Wikimedia Commons API, NASA images API, Library of Congress, Internet Archive (check each item), Pexels and Pixabay (their own licences).
- Use `commons_fetch.py`. It accepts **PD / CC0 / CC BY only** and rejects BY-SA, NC and ND. Also open the file page and read the licence yourself: metadata is sometimes wrong.
- Log every asset in `licenses.json` and `LICENSES.md` (title, author, URL, licence, attribution). CC BY items go on a credits card and in the video description.
- Pick images with meaning. A real, significant person or moment beats a generic stock image every time; users reject plain handshakes or "people in an office".
- Avoid likeness and brand risk: famous living people, company logos, military insignia, other brands' stages.
- Crop out scan gutters, burnt-in timecodes and dark or murky clips. Grade everything to one look: in CSS, `sepia(.3) saturate(.8) contrast(1.12)` plus grain and a vignette; use flicker and gate weave only on real old film.
### b. AI-generated clips and plates (Google Flow/Veo, Gemini, others)
- Use them only for mood, abstraction or impossible shots. **Never** let AI stand in for history, real people, real product numbers, or real UI the viewer will trust.
- The prompt pattern is one global style block prepended to every shot, then a per-shot line: slot and duration, subject and action, lens, camera move, light, palette. Add a negative prompt: no text, no logos, no faces, no UI numbers, no watermark.
- To make AI scenes match the product, feed real UI screenshots as ingredients. Capture them with Playwright: light theme, DSF 2, `locator.screenshot()` of single components on white with 24 px padding, plus 16:9 full crops.
- Check every clip for watermarks, morphing hands and garbled text. Upscale to 1080, then grade it into the same look.
- Label each clip "generated" in the ledger. Any mock UI is labelled MOCK, with illustrative data flagged.
### c. Screen recordings of the real product
- Use Cap CLI or a screen recorder if one is installed; otherwise `record_demo.js` (Playwright, run in the sandboxed setup from section 14). It gives 1920×1080 recordVideo, an injected cursor dot that squashes on click, 30-step mouse moves, a 350 ms pause before each click, smooth wheel scroll, live blur of emails and phone numbers, and `mark()` timestamps.
- Cut the recording with `cut_from_marks.py`: drop the waits, add freeze-holds to hit the target length, and write a 1080p h264 yuv420p +faststart file plus a 720p copy.
- Wait for real content before each `*_start` mark, and hold 1.5–2 s on each finished state. Wrap `networkidle` in a catch, and skip screens that error or are not available.
- Use a demo account. Approve and send buttons mutate live state, so reset or use dry-run modes. Hide "demo data" badges and dev overlays.
- Prefer the Workspace grammar: crop the recording down to the component that matters, inside a floating rounded frame, instead of showing full screens.
- Data consistency: every number on screen must come from one real run or fixture, and must agree across every shot (the totals, the burn and the dates). Drop any figure you cannot trace.

## 6. Build in Remotion
- Setup: `npx create-video@latest`, or add `remotion @remotion/cli` to the app repo. Use 30 fps, 1920×1080, and `Config.setVideoImageFormat("jpeg")`.
- Keep **one timing file** (`timing.ts`) holding every cue in seconds, derived from the VO `placement.json`. Picture reads it; nothing is hard-coded per shot. Assert the total duration cap in `Root.tsx`.
- Reuse the real app components and fixtures (copy them into `src/port/`). Shim framework-only imports (e.g. `next/link`, `framer-motion`) with webpack aliases in `remotion.config.ts`.
- Make every animation frame-driven: `useCurrentFrame` + `interpolate`/`spring`. Force reduced motion with a matchMedia shim, and drive CSS keyframes as paused with a negative `animation-delay`. Otherwise counters and loaders freeze mid-tick in renders.
- Make the product name a prop, so an alternate-title render is a one-prop change. The same goes for the tagline and the CTA URL.
- Use `<OffthreadVideo muted>` for clips and `<Img>` for stills, with slow Ken Burns (scale 1.0→1.06) on stills held more than 2 s.
- Put the audio on the film level as ONE mixed wav (from step 7), not per shot.
- Commands:
  - `npx remotion compositions src/index.ts`
  - 720p preview: `npx remotion render src/index.ts <Comp> out/<comp>_720p.mp4 --scale=0.6667 --crf=28 --concurrency=2 [--frames=0-1469] [--timeout=120000]`
  - Stills from one bundle: `npx remotion bundle src/index.ts --out-dir /tmp/bundle` then `npx remotion still /tmp/bundle <Comp> f.jpg --frame=N --scale=0.5`
  - Final: `npx remotion render src/index.ts <Comp> out/<comp>_1080p.mp4 --crf=18 --concurrency=2`
- On a shared or small box, use concurrency 2 and render one job at a time. Render long films in frame chunks and concat them with `ffmpeg -f concat -c copy`.

## 7. Audio mix
- Music options:
  - Licensed: Pixabay Music, YouTube Audio Library, Uppbeat free tier (needs credit), Artlist or Musicbed (paid). Record the licence and avoid tracks with Content ID.
  - Synthesize the bed yourself (numpy pads, sub, kicks, risers, booms) when you need zero licence risk.
- Cut on the grid: find the BPM (e.g. 120 → 15 frames per beat at 30 fps; 124 → 58.06 frames per bar). Snap cuts, clicks, taps and stamps to beats or downbeats.
- `mix_audio.py` places the VO lines and SFX, ducks the bed under the VO envelope, then applies loudness and a true-peak limit.
- Starting points:
  - duck the bed −8 to −12 dB under speech;
  - duck archival sound about −22 dB;
  - no kicks from 0.15 s before a one-word line to its end, and kicks at half gain under sentences;
  - keep shimmer and risers out of the key lines;
  - make the title boom soft and place it before or after the product-name line, never on it.
- Targets: −14 LUFS for web/social (−16 for a quieter documentary feel), true peak ≤ −1 dBFS, each VO line within about 2 LU of the others. Give the credits a music tail around −20 to −24 LUFS that fades only in the last ~1 s; no dead silence.

## 8. Type, captions and credits
- 1–2 typefaces: a display/serif for the big lines and a mono for tags. At 1080, body text is at least 34 px, mono tags at least 28–34 px, and captions 2–6 words with one highlighted word.
- On-screen text never fights the image: put it on clear areas, keep contrast at least 4.5:1, and hold it at least 0.4 s per word (big single words: 0.6 s or more).
- No PII on screen: no real emails, phone numbers or customer names unless approved. Use faceless avatars for people in mocks.
- The end card holds the lockup (logo + name + tagline/URL). The credits card holds CC BY attributions, the music licence, and "AI-generated imagery" if any is used.

## 9. QC (run every round, before showing anything)
- `python3 qc_teaser.py out/film.mp4 --expect <s> --placement mix.placement.json --lines vo/lines.json` checks:
  - codecs, yuv420p and duration;
  - EBU R128 I, LRA and true peak;
  - black, frozen and silent gaps;
  - a contact sheet;
  - per-line whisper intelligibility **on the final mix** (≥ 75% of words heard).
- For a line that fails, run the same check on the dry VO stem. If it passes dry, it is masking (fix the mix). If it fails dry too, it is diction (retake slower, or respell the line).
- Whisper details: pass a numpy float32 array at 16 kHz mono, not a file path, and pad the windows. On sub-second one-word clips it hallucinates, so group short lines.
- Glitch scrub: take stills at ±2 frames around every cut, and look for jumps, pops, black flashes, double exposures, text overlaps and misaligned fades. Check for audio clicks (sample discontinuities) at every line edge and cut.
- Open the contact sheet and key frames yourself. Look for typos, cut-off text, logos, watermarks, PII, blank charts and stale names: `grep -ri "<old name>\|lorem\|TODO" src/`.
- Report numbers, not vibes: I/LRA/TP, the per-line spread, the whisper table, and the list of fixes.

## 10. Iterate in rounds
- Show **low-res previews only** (360p/720p, CRF 28) with a contact sheet and 4–6 key frames. Render 1080p only after the user approves.
- Each round: paste the user's feedback **verbatim** into `ADDENDUM_rN.md`, turn each point into an acceptance criterion, fix, run QC, and write `REPORT_rN.md` (paths, what changed, the QC numbers, open questions). End it with a done marker (e.g. `R3DONE`).
- Allow at most 2–3 internal fix loops per round. When the user approves a section, **lock it** and don't touch it again unless asked.
- Keep `HANDOFF.md` current (compositions, timeline, files, what's locked, what's open) so any session can resume.
- If the user says "fast", cut passes: one preview, a QC pass, then ship.

## 11. Delegate heavy work to Claude Code (or another coding agent)
- Use it for multi-hour builds and renders. Write a self-contained brief: goal, the reference rules, file layout, data rule, deliverables, QC gates, and the marker to end the report with. Put `ultrathink` at the top for hard creative passes.
- `run_cc.sh BRIEF.md DONE_MARKER` runs `claude -p` with a fixed session id, a tool allowlist, and a denylist (no `git push`, no env dumps, no reading secret files). It auto-resumes up to 3 times until the report shows the marker. Use `CLAUDE_RESUME=1` for each addendum round.
- When the session limit hits, resume on another account with the same session id (`CLAUDE_BIN=...`).
- Parallel sessions work for independent pieces: a photo search, an ideas/critique pass, a demo recording. Give them disjoint output files.
- Guardrails in every brief:
  - source secrets inside the command only (`set -a; . file; set +a`) and never print them;
  - one render at a time;
  - kill only the processes you started;
  - no pushes, posts or messages to anyone.

## 12. Pitfalls (each of these happened)
- **Voice**
  - Mixed VO takes sounded like different voices with uneven pacing. Use one take, split, and level-match.
  - The bed, or a loud boom, masked the product-name line. Give that line clear air and a soft hit.
  - Fast takes got misheard ("who fund it" heard as "who funded"). Retake slower and check with whisper.
- **Images**
  - Generic stock images read as cheap. Use real, significant images with verified licences.
  - A dark or murky shot in the middle of a build kills momentum, and so does a word placed over a mismatched image.
- **Product shots**
  - Gauges or counters reading "0.00" look broken.
  - Charts rendered blank, and numbers disagreed across screens.
  - Counters froze mid-animation. Use frame-driven animation plus a reduced-motion shim.
- **Type and transitions**
  - Tiny mono tags are unreadable at 1080.
  - Flat CSS "stamps" look fake; add texture.
  - A cheap bloom hand-off looks weak; match-cut into a real brand element instead.
- **Credits**: near-silent credits audio. Add a music tail.
- **Tools and environment**
  - Render concurrency of 4 or more timed out on a shared box.
  - The recording tool you planned on (e.g. Cap) may not be installed. Fall back to Playwright.
  - yt-dlp gets bot-blocked. Don't claim measurements you didn't make.
  - Demo actions mutate live data, and dev or demo badges end up in shots.

## 13. Deliverables checklist
- [ ] `film_1080p.mp4`: h264 yuv420p, AAC 48 kHz, +faststart, exact duration, −14 LUFS, TP ≤ −1 dBFS.
- [ ] Optional: 4K ProRes master for events or projection, 1:1 and 9:16 social cuts (re-framed, not just cropped), and a captions file (.srt).
- [ ] Alternate-title renders, if the name is still open.
- [ ] Stems: VO, music, SFX. Plus the poster frame and thumbnail.
- [ ] `LICENSES.md` (every asset, the music, the voice), the credits card, and description text with attributions.
- [ ] The final QC report, plus `HANDOFF.md` with the timeline and how to re-render.
- [ ] Upload or hosting only when the user says where (Vimeo, YouTube unlisted, Drive), and link it where they ask.

## 14. Safe browser automation setup (Playwright + coding agents)
Use this for every screen recording, screenshot pass or headless agent run, on a shared box or on your own PC.
- **Update Playwright first:** `npm i -D @playwright/test@latest playwright@latest && npx playwright install --with-deps chrome && npx playwright --version`.
- **Use real Chrome with the sandbox on:** in the config set `use: { channel: 'chrome' }`. Never pass `--no-sandbox` or `chromiumSandbox: false`, and strip it from copied Docker recipes. Use a fresh profile per run. Never point at the real `~/.config/google-chrome` profile.
- **Run in a locked-down container or a separate machine,** with no real passwords:
  ```bash
  docker run --rm -it --user pwuser --ipc=host \
    --security-opt seccomp=seccomp_profile.json \
    --cap-drop ALL --pids-limit 512 --memory 4g \
    -v "$PWD/project:/work" -w /work \
    mcr.microsoft.com/playwright:v<same-version>-noble bash
  ```
  - Use Playwright's seccomp profile so Chrome's sandbox works without `--privileged`.
  - Mount only the project folder. Never mount `~`, `~/.ssh`, `~/.aws`, `~/.config`, the Docker socket or a browser profile.
- **Coding agent inside the container:** install the Claude CLI or similar there and log in there. Use `--dangerously-skip-permissions` only inside the container, never on the host.
- **Secrets:** use only test or demo accounts and scoped, low-limit API keys passed as `-e` env vars. No real Google, bank or password-manager logins, and no git push credentials. Review the diff on the host and push from there.
- **Stronger isolation:** run the same container inside a VM (Multipass or libvirt) or on a cheap cloud VM or spare machine, so an escape lands on an empty machine.
- **Checklist:** latest Playwright; real Chrome with no `--no-sandbox`; non-root with capabilities dropped; only the project mounted; only test accounts and scoped keys inside; skip-permissions only inside; push from the host after review.

## Helper files (in this skill folder; copy into the project and edit the config at the top)
- `record_demo.js`: Playwright recorder with a cursor overlay, smooth moves, PII blur, `mark()` timestamps, and a STEPS array.
- `cut_from_marks.py`: cuts the raw recording by marks, adds holds to a target length, and writes 1080p + 720p.
- `vo_take_split.py`: ElevenLabs single take with timestamps, then a split into level-matched per-line wavs plus `lines.json`.
- `mix_audio.py`: music bed + VO placements + SFX, VO-keyed ducking, loudness target, true-peak limiter, and `placement.json`.
- `qc_teaser.py`: streams/duration, loudness/TP, black/freeze/silence detection, contact sheet, per-line whisper check.
- `commons_fetch.py`: Wikimedia Commons / NASA fetcher with a PD/CC0/CC BY filter, `licenses.json` and credit lines.
- `run_cc.sh`: headless Claude Code launcher with a tool allowlist and denylist, and auto-resume until the done marker.
