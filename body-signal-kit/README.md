# body-signal kit

Your phone already has a pulse sensor (the camera) and a sleep microphone. The body-signal kit turns them into two small, private tools that run entirely on the phone, built on one tiny TypeScript sensor engine.

| App | What it does | Try it |
|---|---|---|
| **Second Heartbeat** | Rest a fingertip on the camera. A second, slower heart appears on a chart recorder next to yours. Breathe with it for two minutes and watch your own pulse follow it down. | [kiroween-second-heartbeat.vercel.app](https://kiroween-second-heartbeat.vercel.app) |
| **Night Watch** | Leave the phone face down by the bed. In the morning, see the whole night: snoring, possible breathing pauses with their clock times, a short clip of each to play, and a one-page summary to print for your doctor. | [kiroween-night-watch.vercel.app](https://kiroween-night-watch.vercel.app) |

No camera or a night to spare? Second Heartbeat has **"No camera? Breathe along anyway"**, and Night Watch has **"See a recorded night"**, a real 7-hour night recorded through the same engine.

**Who it's for.** Second Heartbeat is for anyone who needs to come down fast: before sleep, after a hard call, before a talk. Breathing apps say "relax" and give you nothing to watch. Here the target is a heartbeat you can see, and you can see yours follow it. Night Watch is for people who wonder whether they, or the person next to them, stop breathing at night. Most people arrive at a doctor with "my partner says I snore". Night Watch gives them times, lengths and clips instead.

**Why it's spooky.** Something else's heart is in the room, and it is the pacer: the ghost heart sets the tempo and slows down with you. Night Watch reviews the night like footage: you were asleep, something was recorded, and the tape is what you take to the doctor.

**Private by construction.** Nothing leaves the phone. The engine has no network code, a Kiro hook blocks any that gets added, and the deployed pages send `connect-src 'none'`, so the browser itself refuses to send data anywhere. Sessions and nights live in IndexedDB on the device, with a delete button.

## What's in the repo

```
engine/                 @bsk/engine: camera and mic capture, streaming DSP, demo sources, storage, defineApp
  manual/index.html     BSK-1 operating manual (also served at /manual/ on both apps)
apps/second-heartbeat/  camera pulse + phantom-heart breathing pacer (Preact + Vite)
apps/night-watch/       overnight sound recorder, morning view, doctor summary (Preact + Vite)
examples/clap-counter/  a third app on the engine in 39 lines, built by Kiro from a spec
power/                  a Kiro power for building new sensor apps on the engine
.kiro/                  specs, steering, hooks, custom agents and MCP config (see KIRO.md)
kiro-log/               transcripts of the Kiro CLI runs that built parts of this
```

This is a Skeleton Crew entry: `engine/` is the skeleton, and the two apps are different products on top of it. A new app is a `defineApp` definition plus UI; the [clap counter](examples/clap-counter/main.ts) is the smallest complete one.

## How it works

- **Pulse.** The camera frame is reduced to a mean colour over a small region 30 times a second (the image itself is never kept), resampled onto a uniform grid, band-passed at 0.7 to 3.5 Hz with fourth-order Butterworth filters, and read two ways: peak intervals and an FFT. A number is shown only when both agree and the signal quality is fair or good. Otherwise the pen lifts and the app tells you what to fix ("Too much light", "Press lightly").
- **The second heart.** It starts 8 bpm below your resting pulse and paces your breathing at 4 seconds in, 6 out. When you stay within 3 bpm of it, it steps down again. Next time, it starts where you left it.
- **Night sound.** An AudioWorklet decimates the mic to 8 kHz. Per 100 ms block the engine computes loudness, low-frequency ratio, spectral centroid and periodicity, then marks snoring (rhythmic low-frequency sound) and possible breathing pauses (10 s or more of quiet after steady breathing sounds, ending in a loud recovery sound). Only short clips around those moments are kept.

Full specifications, block diagrams and known limits are in the [engine manual](engine/README.md).

## Run it locally

Node 20 or newer.

```bash
npm install
npm run dev:heartbeat     # Second Heartbeat on http://localhost:5173
npm run dev:nightwatch    # Night Watch
npm run dev:clap          # the clap counter example
npm test                  # engine and clap-counter fixture tests
npm run typecheck         # engine, both apps and the example
```

Each app also has its own tests (`npm -w second-heartbeat run test`, `npm -w night-watch run test`). Totals today: engine 41, Second Heartbeat 53, Night Watch 56, clap counter 27.

Camera and microphone need a secure context: use `localhost` or HTTPS. On a phone, open the deployed URL.

### Deploy

Each app builds straight into Vercel's Build Output layout (with the privacy headers), because the engine lives outside the app folder:

```bash
cd apps/night-watch        # or apps/second-heartbeat
npm run build
vercel deploy --prebuilt --prod
```

## Built with Kiro

Kiro CLI generated the clap counter's spec and executed its tasks, and built a series of focused modules in the apps (the fingertip guidance state machine, the doctor-summary model, the night-data pipeline, the drawing kit). Steering kept its output on the product's wording and design rules, and hooks ran the DSP fixture tests, the privacy guard and the copy and UI checks on every file Kiro saved. The full account, with logs, is in **[KIRO.md](KIRO.md)**.

## License

MIT, see [LICENSE](LICENSE). Repo: [github.com/thExplorers42/body-signal-kit](https://github.com/thExplorers42/body-signal-kit). Built for Kiroween 2026.
