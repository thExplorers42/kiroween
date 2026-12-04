# Exam

**One room. One blank paper. Eighty minutes. One question.**

## How Kiro built this

```mermaid
flowchart LR
  subgraph STEER[".kiro/steering/ · 6 files"]
    S1["always<br/>product.md · tech.md · structure.md<br/>game-rules.md"]
    S2["fileMatch: room-protocol.md<br/>api, js/group.js, tests, dev-server.mjs"]
    S3["fileMatch: painted-stage.md<br/>css, html, js/stage.js, js/main.js"]
  end
  subgraph SPECS[".kiro/specs/"]
    SP1["group-room · feature spec<br/>requirements.md → design.md → tasks.md"]
    SP2["say-before-clock-starts · bugfix spec<br/>bugfix.md → design.md → tasks.md"]
  end
  AGENT[".kiro/agents/invigilator.json<br/>custom agent: steering and specs as resources<br/>allow node, npx, curl · deny git push, vercel, rm -rf"]
  MCP[".kiro/settings/mcp.json<br/>playwright, headless Chrome"]
  RUN["kiro-log/run.sh<br/>kiro-cli chat --no-interactive"]
  CODE["Group-room server and tests<br/>api/room.js · api/_lib/game.js · store.js · http.js<br/>dev-server.mjs · tests/game.test.js · tests/api.test.js"]
  subgraph HOOKS[".kiro/hooks/"]
    H1["room-engine-tests.json · PostFileSave<br/>node --test tests/ + game.js purity check"]
    H2["copy-and-rules-check.json · PostFileSave<br/>player-facing strings"]
    H3["protocol-drift.json · PostFileSave<br/>on room-protocol.md"]
    H4["walk-the-room.json · Manual<br/>Playwright walk of the preview"]
  end
  LOGS["kiro-log/01 to 05<br/>full output of every run"]

  RUN -->|01 spec| SP1
  RUN -->|03 bugfix| SP2
  STEER --> SPECS
  STEER --> AGENT
  SPECS --> AGENT
  SP1 -->|02 execute tasks| CODE
  SP2 -->|not_started fix| CODE
  MCP --> AGENT
  AGENT -->|05 review walk| CODE
  CODE -.->|on save| HOOKS
  H3 -.-> CODE
  RUN --> LOGS
```

- Steering: [`.kiro/steering/`](.kiro/steering/), with the game rules in [`game-rules.md`](.kiro/steering/game-rules.md) and the client and server contract in [`room-protocol.md`](.kiro/steering/room-protocol.md).
- Specs: [`group-room`](.kiro/specs/group-room/) (Kiro wrote it, then built the server and 55 tests from it) and the bugfix [`say-before-clock-starts`](.kiro/specs/say-before-clock-starts/bugfix.md).
- Hooks: [`.kiro/hooks/`](.kiro/hooks/). Custom agent: [`.kiro/agents/invigilator.json`](.kiro/agents/invigilator.json) with the Playwright MCP server.
- Who built what, and the prompts and logs of every Kiro run: [KIRO.md](KIRO.md) and [`kiro-log/`](kiro-log/).

## Architecture

```mermaid
flowchart LR
  subgraph BROWSER["Browser · static HTML, CSS, ES modules, no build"]
    HTML["index.html + css/exam.css<br/>scenes as sections"]
    MAIN["js/main.js<br/>scene controller"]
    STAGE["js/stage.js<br/>1600x900 painted stage, tweens, spotlight"]
    AUDIO["js/audio.js<br/>WebAudio effects + voice lines"]
    SCRIPT["js/script.js<br/>solo table-talk script"]
    GROUP["js/group.js<br/>GroupClient, polls about every 1.5 s"]
  end
  ASSETS["assets/img · WebP painted plates<br/>assets/voice · invigilator MP3 lines"]
  subgraph SERVER["Vercel serverless function or local dev-server.mjs"]
    ROOM["api/room.js<br/>GET state · POST create, join, start, say,<br/>spoil, leave, speak, lens, answer, ping"]
    GAME["api/_lib/game.js<br/>pure room state machine"]
    HTTP["api/_lib/http.js<br/>body parsing, limits"]
    STORE["api/_lib/store.js<br/>storage adapter"]
  end
  NEON[("Neon Postgres<br/>exam_rooms table<br/>when DATABASE_URL is set")]
  MEM["In-memory store<br/>optional JSON file via EXAM_STORE_FILE"]

  HTML --> MAIN
  MAIN --> STAGE
  MAIN --> AUDIO
  MAIN --> SCRIPT
  MAIN --> GROUP
  HTML --> ASSETS
  AUDIO --> ASSETS
  GROUP -->|fetch api/room| ROOM
  ROOM --> HTTP
  ROOM --> GAME
  ROOM --> STORE
  STORE --> NEON
  STORE -.-> MEM
```

A short puzzle game for one player or a room of up to eight. The invigilator states three rules once, asks "Any questions?" and leaves. The paper looks blank. Find the question before your seat empties.

![The opening poster](assets/img/og.jpg)

## The 30-second version

- **What:** a lateral-thinking puzzle you sit inside: painted rooms, a running clock, other candidates who help and then turn.
- **Who for:** people who like escape rooms, riddles and game nights in a group chat. Solo in 5 to 10 minutes; group sittings over a shared link.
- **Why it matters:** the rules are the haunting. Breaking one (writing too soon, speaking to the guard, opening the door) empties your seat, and in a group the room loses what you knew.

## Play

- **Solo:** open the page and press **turn over your paper**.
- **Group:** press **Sit with others**, pick how long the sitting really takes (10, 20 or 80 minutes; the clock always shows 80:00), and share the link. Up to eight seats. Candidate 1 begins the sitting.
- Mouse, touch and keyboard all work. Space skips a caption. On the paper: arrows move the lens, Esc goes back.
- Sound starts on your first tap; the speaker button in the corner mutes it. Captions are always on. Reduced motion is honoured.

## Run it locally

Needs Node 20 or newer. No install step for local play.

```bash
cd exam
node dev-server.mjs --port 8781
# open http://localhost:8781/            solo
# group: press "Sit with others", then open the copied ?room=ABCD link in a second tab or browser
```

`dev-server.mjs` serves the static files and the same `api/room.js` handler that runs on Vercel. Without `DATABASE_URL` rooms live in memory (set `EXAM_STORE_FILE=/tmp/exam-rooms.json` to keep them across restarts). With `DATABASE_URL` set (Neon Postgres) it uses `@neondatabase/serverless`; run `npm install` first.

Tests: `node --test tests/` (room state machine and HTTP protocol).

Dev only: `EXAM_TIME_SCALE=4` makes the server's sitting four times shorter, and `?fast&debug` speeds up the client, for automated walkthroughs.

## How it is built

- Plain HTML, CSS and ES modules. No framework, no build step.
- `js/stage.js`: a fixed 1600×900 painted stage, letterboxed on landscape, with its own camera crop on portrait; hand-written tweens, a 12 fps idle ticker, a moving spotlight, and a homography that maps the sheet onto the painted paper so the pencil, the breath and the lens all land in perspective.
- `js/audio.js`: the exam hall in WebAudio (room tone, fluorescent hum, clock tick, paper, pencil, stamp, door) and the invigilator's pre-recorded lines in `assets/voice/`.
- `js/script.js`: the solo sitting, original dialogue. `js/group.js`: the group client, polling every 1.5 s.
- `api/room.js` + `api/_lib/`: one Vercel serverless endpoint over a pure state machine (`game.js`) and a storage adapter (`store.js`).

See [KIRO.md](KIRO.md) for how Kiro built the group-room server, the spec, the bugfix spec, hooks, steering and the custom agent. The one-page product brief is [BRIEF.md](BRIEF.md).

## Credits

Painted plates, sprites and faces were generated for this project and graded by hand. The invigilator's voice was synthesised for this project. Fonts: Doto, Special Elite and Archivo Narrow (Google Fonts, SIL Open Font License). Original story and dialogue; inspired by the premise of a locked-room exam.

MIT licence, see [LICENSE](LICENSE).
