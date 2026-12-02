# Exam

**One room. One blank paper. Eighty minutes. One question.**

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
