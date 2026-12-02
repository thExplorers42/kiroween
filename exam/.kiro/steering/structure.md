# Structure

```
index.html        the whole game shell (scenes as <section>s)
css/exam.css      palette, fonts, stage, dock, portrait compositions
js/stage.js       stage kit (fit, tween, spotlight, flash, homography for the sheet)
js/audio.js       WebAudio mixer, procedural effects, voice playback
js/script.js      solo table-talk script (beats, lines, choices)
js/main.js        scene controller: opening, hall, room, paper, return, ending
js/group.js       group-room client (polling, chat, seats)
api/room.js       single serverless endpoint for the group room
api/_lib/game.js  pure room state machine (no I/O); all rules live here
api/_lib/store.js storage adapter (memory/file or Neon Postgres)
api/_lib/http.js  body parsing, JSON replies, limits
dev-server.mjs    static server + api handlers for local runs
tests/            node:test suites for the state machine and the HTTP protocol
assets/img        painted plates and sprites (WebP)
assets/voice      invigilator lines (compressed audio)
```
