# body-signal kit

Your phone already has a pulse sensor (the camera) and a sleep microphone. The body-signal kit turns them into two small, private tools that run entirely on the phone, built on one tiny TypeScript sensor engine.

## How Kiro built this

```mermaid
flowchart LR
  subgraph STEER["Steering: .kiro/steering, apps/*/.kiro/steering, engine/.kiro/steering"]
    stAlways["product.md, tech.md, structure.md<br/>inclusion: always"]
    stDsp["signal-processing.md<br/>fileMatch engine/src, engine/test, examples"]
    stCopy["health-copy.md<br/>fileMatch UI, copy.ts, all Markdown"]
    stApp["apps/*/.kiro/steering<br/>product.md + design-system.md"]
    stAudit["privacy-audit.md<br/>inclusion: manual"]
  end

  subgraph SPECS["Specs: .kiro/specs"]
    req["requirements.md<br/>numbered EARS criteria"]
    des["design.md"]
    tsk["tasks.md<br/>tasks cite requirement numbers"]
    names["signal-engine, demo-modes,<br/>second-heartbeat, night-watch, clap-counter"]
    req --> des --> tsk
  end

  subgraph AGENTS["Custom agents: .kiro/agents"]
    sigEng["signal-engineer.json<br/>writes engine/src, engine/test, examples only"]
    walker["demo-walker.json<br/>read-only QA, file writes denied"]
  end

  mcp["MCP: .kiro/settings/mcp.json<br/>Playwright at 390x844, pdf caps"]

  subgraph CODE["Code"]
    engine["engine/<br/>@bsk/engine"]
    sh["apps/second-heartbeat"]
    nw["apps/night-watch"]
    clap["examples/clap-counter<br/>built end to end by Kiro from its spec"]
  end

  subgraph HOOKS["Hooks: .kiro/hooks and per-app .kiro/hooks"]
    hPriv["privacy-guard.json<br/>PostFileSave: blocks fetch, WebSocket, remote imports"]
    hDsp["dsp-tests.json<br/>PostFileSave: fixture tests<br/>PostFileCreate: add a known-answer test"]
    hCopy["health-copy.json<br/>PostFileSave: grep + agent tone review"]
    hSync["spec-sync.json<br/>agent hook on requirements.md save"]
    hTask["task-verify.json<br/>PostTaskExec: typecheck + tests"]
    hApp["coach-tests.json, design-guard.json,<br/>ui-laws.json, health-copy.json"]
  end

  subgraph EXTRA["Skills and power"]
    skills[".kiro/skills<br/>11 design and UI skills, e.g. emil-design-eng,<br/>uizze-anti-ui-slop, footage-effects"]
    power["power/ plugin.json<br/>skills: new-sensor-app, dsp-fixture-test"]
  end

  stAlways --> req
  stDsp --> sigEng
  stCopy --> sh
  stCopy --> nw
  stApp --> sh
  stApp --> nw
  names --- req
  tsk --> sigEng
  sigEng --> engine
  tsk --> clap
  engine --> sh
  engine --> nw
  engine --> clap
  hSync -.-> des
  hSync -.-> tsk
  hTask -.-> tsk
  hDsp -.-> engine
  hPriv -.-> engine
  hPriv -.-> sh
  hPriv -.-> nw
  hCopy -.-> sh
  hCopy -.-> nw
  hApp -.-> sh
  hApp -.-> nw
  walker --> mcp
  mcp -->|"drives deployed apps"| sh
  mcp -->|"drives deployed apps"| nw
  stAudit -.->|"step 6 uses"| mcp
  skills --> sh
  skills --> nw
  power -->|"next sensor app on"| engine
```

- Specs: [`.kiro/specs/`](.kiro/specs/) (five specs, each `requirements.md`, `design.md`, `tasks.md`); the clap counter run is logged in [`kiro-log/01-clap-counter-spec.log`](kiro-log/01-clap-counter-spec.log) and [`02-clap-counter-execute.log`](kiro-log/02-clap-counter-execute.log).
- Steering: [`.kiro/steering/`](.kiro/steering/) plus [`apps/second-heartbeat/.kiro/steering/`](apps/second-heartbeat/.kiro/steering/), [`apps/night-watch/.kiro/steering/`](apps/night-watch/.kiro/steering/) and [`engine/.kiro/steering/engine.md`](engine/.kiro/steering/engine.md).
- Hooks: [`.kiro/hooks/`](.kiro/hooks/) (`privacy-guard`, `dsp-tests`, `health-copy`, `spec-sync`, `task-verify`) and what they caught in [`kiro-log/hooks-caught.md`](kiro-log/hooks-caught.md).
- Agents, MCP and power: [`.kiro/agents/`](.kiro/agents/), [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json), [`power/`](power/). The full story is in [KIRO.md](KIRO.md).

## Architecture

```mermaid
flowchart LR
  subgraph PHONE["Phone browser: everything runs on the device"]
    cam["Camera + torch<br/>getUserMedia, requestVideoFrameCallback"]
    mic["Microphone<br/>getUserMedia + AudioWorklet bsk-downsampler, 8 kHz"]

    subgraph ENGINE["engine/src: @bsk/engine"]
      capture["capture/camera.ts, capture/mic.ts<br/>mean colour per frame, 100 ms audio blocks"]
      signal["signal/<br/>UniformResampler, Butterworth bandpass,<br/>FFT, PeakDetector, PulseEstimator, EventDetector"]
      audio["audio/<br/>FeatureExtractor, AudioRing, encodeWav"]
      demo["demo/<br/>PpgSynth, NightSynth, seeded mulberry32"]
      runtime["runtime/<br/>defineApp, startSession, SessionRecorder, holdWakeLock"]
      storage["storage/local.ts<br/>openLocalStore"]
    end

    subgraph SHAPP["apps/second-heartbeat: Preact + Vite"]
      shCoach["coach.ts phantom heart pacer<br/>guide.ts fingertip guidance"]
      shDraw["pens.ts + chart.ts canvas over plate.webp<br/>sound.ts Thump via AudioContext"]
    end

    subgraph NWAPP["apps/night-watch: Preact + Vite"]
      nwDetect["detector.ts snoring and possible pauses<br/>night/session.ts, night/clips.ts"]
      nwView["tape, timeline, summary/doctor.ts<br/>print to PDF"]
      nwSample["sample/night-sample.json + clip-0312.mp3<br/>See a recorded night"]
    end

    clap["examples/clap-counter<br/>defineApp in 39 lines"]
    idb[("IndexedDB<br/>sessions, nights, clips")]
    ls[("localStorage<br/>night-watch.screening")]
    wake["Screen Wake Lock API"]
  end

  host["Vercel static hosting<br/>scripts/vercel-output.mjs: CSP connect-src 'none'"]

  cam --> capture
  mic --> capture
  capture --> signal
  capture --> audio
  demo --> runtime
  signal --> runtime
  audio --> runtime
  runtime --> shCoach
  runtime --> nwDetect
  runtime --> clap
  runtime --> wake
  shCoach --> shDraw
  nwDetect --> nwView
  nwSample --> nwView
  storage --> idb
  shCoach --> storage
  nwDetect --> storage
  nwView -->|"screening.ts"| ls
  host -->|"serves HTML, JS, fonts only"| PHONE
```

No arrow leaves the phone: the engine has no network code, the `privacy-guard` hook blocks any that gets added, and the deployed pages send `connect-src 'none'`.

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
