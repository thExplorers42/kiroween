# Planning the demo

Do this before anyone records and before any voice is generated.

## Pick one path

Write three lines and stop:

- The person watching should remember one sentence about what the product does.
- They should see one artifact (one script, one record, one screen) go through the product.
- They should hear one concrete number or result (a token count, a PASS line, an empty state that is explained).

Everything else is a cut. A second case, a settings tour, and a list of every collector are how a six-minute film becomes a manual nobody finishes.

For a technical product the path is: front door, the artifact in the editor, the action (validate, launch, build), the result on screen, the same result explained on a diagram, the same artifact in the CLI or API that proves the claim, then the next step as boxes you already drew.

## Reject / prefer

| Reject | Prefer |
| --- | --- |
| A feature tour | One artifact through the product |
| Title cards, a bezel drawn into the capture | Fullscreen app. Cap adds its frame later |
| GitHub as the docs | The local file in the editor |
| A live webcam | A silent face clip from [lips.md](lips.md) |
| Regenerating a locked voice | A new closer mixed into the silent tail only |
| "Next we would…" said twice | That sentence once, on boxes already shown |

## narration.md

One markdown file. Two kinds of text, kept apart.

```markdown
## Section name

Screen: what is already visible when this voice starts. What must not be in frame.

Voice:

The sentences to speak. Short enough to breathe. One idea each.
```

Rules:

- `Voice:` blocks are the only text sent to TTS. Screen notes never enter the audio.
- The screen is already on the subject before the first word. Say "I sign in" while the sign-in card is up, not while the next page is loading.
- Name the thing the picture shows. If the picture cannot show it, cut the sentence.
- Say what a control does in the product's own words (Sign in, Validate, Launch). Do not rename the UI in the voice.
- Write like a teammate. Short sentences. A pause before the proof number. No sales cadence.
- Generate at about 0.95 of the model's natural speed. Bake pronunciations into `spoken` before the first full render. Do not fix a mangled name in post.
- Say the forward-looking line ("Next we would…") once.
- End on one closer, spoken once. Hold the last picture. No new zoom.
- Read the voice aloud. If you run out of breath, the line is too long. Split it and give the second half its own picture.

## Spoken aliases

Keep two strings per line once you generate audio: `text` (what you meant) and `spoken` (what the model must say). Generate from `spoken`. Show the human `text`.

Spell a name the way the voice should pronounce it. Acronyms that the model glues into a word get letter-spaced in `spoken` only (`C M C`, `T L S`). Product names that look like other English words get a phonetic hint (`Jockey` for a name the model may stress wrong). Do this before the first full render. Regenerating a whole film because one acronym was wrong is a waste of the take.

## Time the film before the shoot

Generate the voice before the shooter starts. Store start time and duration per line in `lines.json` (`id`, `seconds`, `text`, `spoken`). The sum of `seconds` is the film length. Line 01 starts at 0.0. Screen, voice, and face share that clock so a lip-synced mouth stays locked.

Beat table, one row per audio file:

| Start | Audio file | Screen while this line plays |
| --- | --- | --- |
| 0.00 | 01-open.mp3 | Sign-in window, already up. Face on |

The shooter follows the screen column and does not change the picture mid-line. The editor adds a zoom column only after the pixels exist. If a page arrives late, move the zoom to the frame that shows the thing. Do not keep a zoom on the script's timestamp when the picture says otherwise.

## Diagrams

If the product has an architecture figure, use the local file in the editor the team already uses. Do not open the figure from GitHub in the browser. The title bar and the URL become part of the story, and they are the wrong story.

Walk the figure in reading order. One sentence, one box. A later section may return to a box you promised to come back to. Do not introduce a box in the voice that the figure does not contain.

## What the human approves before the shoot

Show them the voice text, the shot list, and the list of commands that will be on screen. After they accept, treat the voice files as frozen. A later closer can be mixed into silence at the end. Do not re-roll the earlier lines to "make them match."
