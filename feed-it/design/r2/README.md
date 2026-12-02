# Round 2 variants

Open `index.html` (serve the `feed-it/` folder, e.g. `python3 -m http.server`, then visit `/design/r2/`). Add `?s=log` for the logging screen.

- `a-fridge.html`, **4. Fridge door**: real meal photos stuck to a fridge door; the felt Morsel is a die-cut sticker next to the breakfast it bit; all logging sits in one white panel with one button.
- `b-camera.html`, **5. Camera line**: screen one is the camera; today's photos hang on a pegged clothesline; Morsel waits, mouth open, by the shutter.

`img/morsel-*.svg` are static exports of `src/components/Morsel.tsx` (each mood, food-group patches on, ground shadow removed). They were rendered with react-dom/server through esbuild, with `useHaunt` stubbed to `calm`. Screenshots in `shots/` are at 390x844 and 1440x900.
