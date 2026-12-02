# Requirements Document

## Introduction

The GUT and the TONGUE turn a person's own writing into a twin, and the anatomy screen shows the result. This spec describes what the code in `lib/parse.ts`, `lib/unzip.ts`, `lib/style.ts`, `lib/organs.ts`, `lib/store.ts`, `components/OrganStrip.tsx`, `app/(app)/feed/page.tsx` and `app/(app)/anatomy/page.tsx` does today, and the rules from `.kiro/steering/consent-and-labelling.md`, `.kiro/steering/product.md` and `.kiro/steering/voice-and-tone.md` it must also meet.

- The GUT (`lib/parse.ts`, `lib/unzip.ts`) digests pasted text, `.txt` files and WhatsApp exports (`.txt` or `.zip`) into `Sample[]`, keeping only the user's own lines.
- The TONGUE (`lib/style.ts`) computes a deterministic `StyleProfile` and a `likeness()` score.
- The anatomy screen draws the profile as a specimen card and shows the organ strip.
- The Mara fixture (`npm run fixtures`, `scripts/fixtures.ts`, `lib/__fixtures__/mara-profile.json`, `lib/fixtures.test.ts`) pins the TONGUE output for the seeded demo twin. The fixture files are planned and do not exist yet.

Everything in this spec runs in the browser with no model and no network call, so it works offline and is testable under `npm test`.

Where the original draft and the code disagreed, this spec follows the code. Four cases where the code breaks a steering rule are written here as the rule and listed under Open issues in `design.md`.

## Glossary

- **Sample**: one message the user wrote, type `Sample` in `lib/types.ts`. Its `source` is `paste`, `text`, `whatsapp`, `voice` or `seed`.
- **StyleProfile**: the measured style, type `StyleProfile` in `lib/types.ts`.
- **Likeness**: an integer from `likeness(text, profile)` that says how much a text looks like a StyleProfile.
- **Parser**: the GUT code in `lib/parse.ts`: `looksLikeWhatsApp`, `parseWhatsApp`, `samplesFromChat`, `samplesFromPlain`, `newId`.
- **Zip_Reader**: `firstTextFromZip` in `lib/unzip.ts`.
- **Profiler**: `computeProfile` and `emptyProfile` in `lib/style.ts`.
- **Likeness_Scorer**: `likeness` and `likenessBreakdown` in `lib/style.ts`.
- **ParsedChat**: the Parser's result for a WhatsApp export: `senders` with counts, and `messages` of `{ sender, text, at? }`. It lives in component state only and is never saved.
- **Feed_Screen**: `app/(app)/feed/page.tsx`.
- **Anatomy_Screen**: `app/(app)/anatomy/page.tsx`.
- **Pending_List**: the samples the user has added on the Feed_Screen but not yet saved into a twin.
- **Twin_Store**: `lib/store.ts`: `getTwin`, `saveTwin`, `getConsent`, `wipeAll`.
- **Organ_Strip**: `components/OrganStrip.tsx`, the row of seven organ cells in the app header (rendered by `components/Shell.tsx`).
- **Organ_Bus**: `pulse`, `using` and `useOrgans` in `lib/organs.ts`.
- **Organ_Label**: the archival label for an organ, such as `Fig. 4 · Tongue, stylometry` or `Fig. 2 · Gut, chat parser`, from the table in `.kiro/steering/voice-and-tone.md`.
- **Mara_Corpus**: `DEMO_SAMPLES` in `lib/seed.ts`, the calibration set for Mara.
- **Fixture_Script**: `scripts/fixtures.ts`, run by `npm run fixtures`.
- **Fixture_Test**: `lib/fixtures.test.ts`.
- **Fixture_File**: `lib/__fixtures__/mara-profile.json`.

## Requirements

### Requirement 1: Consent gate and feed intake

**User Story:** As a person with a backlog of chats, I want to paste text or drop a file of my own messages, so that I can build a twin in under a minute without sending anything anywhere.

#### Acceptance Criteria

1. IF no consent record exists, THEN THE Feed_Screen SHALL show the consent prompt with a link to `/consent` and SHALL NOT render any intake control.
2. WHEN the user taps "Add" on the paste tab, THE Feed_Screen SHALL call `samplesFromPlain(text, "paste")` and add the result to the Pending_List.
3. WHEN the user picks a file that is not a WhatsApp export, THE Feed_Screen SHALL call `samplesFromPlain(text, "text")` and add the result to the Pending_List.
4. WHEN the user picks a file whose name ends in `.zip` or whose type contains `zip`, THE Feed_Screen SHALL read the text with `firstTextFromZip` before parsing.
5. WHEN a zip archive holds a `_chat.txt` entry, THE Zip_Reader SHALL return that entry, and WHEN it holds no such entry, THE Zip_Reader SHALL return the first entry whose name ends in `.txt`.
6. THE Zip_Reader SHALL read entries stored with method 0 and entries deflated with method 8.
7. IF the archive has no `.txt` entry, no end-of-central-directory record, an unsupported compression method, or no `DecompressionStream`, THEN THE Zip_Reader SHALL return `null` and THE Feed_Screen SHALL show "Couldn't find a chat inside that file. Export the chat without media and try the .txt or .zip again." and add nothing.
8. IF reading a picked file throws, THEN THE Feed_Screen SHALL show "Couldn't read that file." and add nothing.
9. THE Feed_Screen SHALL read picked files in the browser and SHALL make no network request carrying the file.
10. WHEN a text is already in the saved twin or in the Pending_List, THE Feed_Screen SHALL skip it, comparing by exact text.
11. WHEN the Pending_List would hold more than 2,000 samples, THE Feed_Screen SHALL keep the newest 2,000.
12. WHEN the Feed_Screen adds samples from text or a chat, THE Feed_Screen SHALL pulse the `gut` organ for 900 ms and the `tongue` organ for 1,200 ms.
13. WHEN the user feeds more messages while the saved twin is the demo twin, THE Feed_Screen SHALL start a new twin and SHALL NOT mix Mara's samples into it.
14. WHEN the GUT has parsed a file or a paste, THE Feed_Screen SHALL label the parse summary `Fig. 2 · Gut, chat parser`.

### Requirement 2: Plain text sampling

**User Story:** As a user who pastes a block of text, I want each message treated as one sample, so that the profile counts messages and not wrapped lines.

#### Acceptance Criteria

1. WHEN `samplesFromPlain(raw, source)` runs, THE Parser SHALL split `raw` into paragraphs on blank lines and normalise `\r\n` and `\r` to `\n`.
2. WHEN a paragraph has more than one line and the mean length of all lines except the last is at least 45 characters and at least half of those lines do not end in `.`, `!`, `?`, `…`, `:`, a quote or a closing bracket, THE Parser SHALL join the lines with single spaces into one sample.
3. WHEN a paragraph has more than one line and its mean line length is at least 80 characters, THE Parser SHALL join the lines with single spaces into one sample.
4. WHEN a paragraph meets neither joining rule, THE Parser SHALL make one sample per non-empty trimmed line.
5. THE Parser SHALL collapse runs of spaces and tabs to one space, and SHALL cut each sample to 1,200 characters.
6. THE Parser SHALL drop empty samples and exact duplicates within one call, keeping the first.
7. THE Parser SHALL give each sample an id `"p"` plus the FNV-1a base-36 hash of its text and its position, and SHALL set `source` to the value passed in.
8. THE Parser SHALL return identical samples for identical input.
9. THE Parser SHALL return a new id from `newId()` of 9 to 16 lowercase alphanumeric characters, different on each call.

### Requirement 3: WhatsApp parsing and own lines only

**User Story:** As someone whose real voice lives in WhatsApp, I want to upload an export and keep only my own lines, so that the twin learns from me and not from my friends.

#### Acceptance Criteria

1. WHEN `looksLikeWhatsApp(raw)` runs, THE Parser SHALL return true when at least 2 of the first 60 lines match the header pattern, or when 1 matches and the first 60 lines hold at most 2 non-empty lines.
2. THE Parser SHALL accept the iOS header `[12/03/2024, 21:14:05] Name: text`, the Android header `12/03/2024, 21:14 - Name: text`, dotted dates such as `12.03.24, 21:14 - ...`, two-digit and four-digit years, year-first dates, and 12-hour times with `AM` or `PM`.
3. THE Parser SHALL strip U+200E, U+200F, bidirectional control marks, the byte order mark, and replace non-breaking spaces before matching headers.
4. WHEN a date is year-first, THE Parser SHALL read it as year, month, day. WHEN any first number is above 12, THE Parser SHALL read dates as day first. WHEN no first number is above 12 and any second number is above 12, THE Parser SHALL read dates as month first. Otherwise THE Parser SHALL read dates as day first.
5. WHEN a time has `PM` and an hour below 12, THE Parser SHALL add 12 hours, and WHEN it has `AM` and hour 12, THE Parser SHALL use hour 0.
6. THE Parser SHALL set `at` to the local Unix time of the header, and SHALL omit `at` when the date is invalid.
7. WHEN a line has no header, THE Parser SHALL append it with `\n` to the message above it, and SHALL collapse three or more newlines to two.
8. THE Parser SHALL drop lines with no `Sender: ` part, empty bodies, and system or media bodies: the encryption notice, `<Media omitted>`, `image omitted` and the other omitted media kinds, `<attached: ...>`, deleted messages, missed or plain call lines, `null`, waiting-for-message, shared locations and `poll:`.
9. WHEN a body ends with `<This message was edited>`, THE Parser SHALL remove that marker.
10. THE Parser SHALL list senders sorted by message count descending, then by name ascending.
11. IF a file looks like WhatsApp and yields no messages, THEN THE Feed_Screen SHALL show "That looked like WhatsApp but had no messages." and add nothing.
12. WHEN a parsed chat has messages, THE Feed_Screen SHALL ask "Which one is you?" and list every sender with the message count, and SHALL NOT add any sample before the user picks one.
13. WHEN the user picks a sender, THE Parser SHALL keep only that sender's messages as samples with `source: "whatsapp"` and the message's `at`.
14. THE Parser SHALL set a sample's `context` to the block of other senders' messages directly before the user's run of messages, walking back while each step is at most 12 hours earlier, keeping at most 280 characters from the end, and SHALL omit `context` when the block is empty.
15. THE Feed_Screen SHALL discard the ParsedChat after the user picks a sender, and THE Parser SHALL never store another sender's line except as the `context` of one of the user's samples.
16. THE Parser SHALL give each WhatsApp sample the id `"w"` plus the FNV-1a base-36 hash of its text and its message index, so the same export parsed twice yields the same ids.
17. WHEN the user picks a sender and the name field is empty, THE Feed_Screen SHALL fill the name with the first word of the sender's name.

### Requirement 4: Deterministic style profile

**User Story:** As a user, I want my style measured the same way every time, so that the anatomy and the likeness meter are honest and repeatable.

#### Acceptance Criteria

1. WHEN `computeProfile(samples)` runs on the same samples in any order, THE Profiler SHALL return a deep-equal StyleProfile.
2. WHEN every sample is empty or the list is empty, THE Profiler SHALL return `emptyProfile()`, with `version: 1` and every count and rate at 0.
3. THE Profiler SHALL round rates to 3 decimals, `avgWords` and `stdWords` to 2 decimals and `stretchRate` to 4 decimals.
4. THE Profiler SHALL count words with a tokeniser that removes URLs, lowercases, keeps apostrophes inside words, and normalises curly apostrophes.
5. THE Profiler SHALL put each message in one of five length buckets of 1 to 3, 4 to 7, 8 to 15, 16 to 30 and 31 or more words.
6. THE Profiler SHALL set `lowercaseRate` to the share of messages with no uppercase letter, `periodEndRate` to the share ending in a single period (an ellipsis does not count), and `exclaimRate`, `questionRate`, `ellipsisRate` and `emojiRate` to the share of messages containing `!`, `?`, `...` or `…`, and at least one emoji.
7. THE Profiler SHALL extract emoji with ZWJ sequences, skin tones and flags kept whole, and SHALL ignore ©, ® and ™.
8. THE Profiler SHALL set `lowercaseIRate` to the share of messages containing a standalone "i" in which lowercase "i" outnumbers uppercase, counted over messages that contain a standalone "i", and SHALL set `stretchRate` to the share of words with a letter repeated three or more times.
9. THE Profiler SHALL rank `signatureWords` (top 12) by `count * ln(count / (expected + 0.5))`, where `expected` comes from a built-in word-frequency list and the total word count, keeping only words that appear at least twice, have at least 2 characters, and are not stopwords, digits, laughs or shorthand.
10. THE Profiler SHALL rank `signaturePhrases` (top 10) from 2-word and 3-word sequences that do not cross sentence punctuation, appear at least twice, are not all stopwords, contain no number and are not one repeated word.
11. WHEN a trigram contains a bigram and both have the same count, THE Profiler SHALL drop the bigram.
12. THE Profiler SHALL report laughs (top 6) matching `haha`, `hehe`, `lol`, `lmao`, `lmfao`, `rofl`, `jaja`, `kkkk`, `xd` and their stretched spellings, each spelling separately.
13. THE Profiler SHALL report shorthand (top 12) from the fixed `SHORTHAND` set, openers (top 8, first word of a message, minimum count 2 when there are 12 or more samples), and `topEmoji` (top 8).
14. THE Profiler SHALL sort every ranked list by count descending, then term ascending.
15. THE Profiler SHALL make no network call and import no module from `lib/server/`.

### Requirement 5: Likeness score

**User Story:** As a user picking a draft, I want a number that says how much each draft sounds like me, so that I can trust the one I send.

#### Acceptance Criteria

1. WHEN `likeness(text, profile)` runs, THE Likeness_Scorer SHALL return an integer from 0 to 99 with no randomness and no network call.
2. WHEN the text is blank, THE Likeness_Scorer SHALL return 0, and WHEN the profile has `sampleCount` 0, THE Likeness_Scorer SHALL return 50.
3. THE Likeness_Scorer SHALL take a weighted mean of these parts: length fit (weight 18), casing (22), punctuation (22), emoji (14), vocabulary (20), laugh (up to 10) and stretched letters (up to 6), including laugh and stretch only when they apply.
4. THE Likeness_Scorer SHALL lower the vocabulary part for formal phrases and for a spelled-out phrase where the profile uses shorthand that appears at least twice.
5. WHEN the text holds more than 2 signature hits, THE Likeness_Scorer SHALL add a bonus of 4 points per hit above 2, up to 20.
6. THE Likeness_Scorer SHALL pull short texts toward a score of 60, pull scores above 60 toward 60 when the profile has fewer than 30 samples, and compress scores above 85, so that 100 is never reached.
7. WHEN `likenessBreakdown(text, profile)` runs, THE Likeness_Scorer SHALL return one entry per applicable part with `label`, a `score` from 0 to 100 and a plain `note`, and SHALL return an empty list when the text is blank or the profile is empty.
8. WHEN a formal sentence such as "Certainly, I would be delighted to attend." is scored against the Mara_Corpus profile, THE Likeness_Scorer SHALL return 35 or less.
9. WHEN each message of the Mara_Corpus is scored against a profile built from the other messages in a 5-fold split, THE Likeness_Scorer SHALL average 70 or more.

### Requirement 6: Anatomy screen

**User Story:** As a new user, I want to see my twin's anatomy as a specimen card, so that I understand what it learned and feel how closely it sees me.

#### Acceptance Criteria

1. WHILE local storage has not been read, THE Anatomy_Screen SHALL show "opening the specimen drawer" and no twin data.
2. IF no twin exists, THEN THE Anatomy_Screen SHALL show an empty state that reads "No specimen yet. Feed it at least 20 messages.", a button to `/consent` and a button "Look at Mara's" that saves the demo twin.
3. WHEN a twin exists, THE Anatomy_Screen SHALL show the twin name, the message count, the word count, the mean words per message, a "demo" mark for the demo twin, and the twin's voice notes labelled as written by the mouth when present.
4. WHEN a twin exists, THE Anatomy_Screen SHALL show cards for: the four organ tallies (GUT, EAR, MEM, TNG), the length histogram with the standard deviation, seven habit rates, laugh, emoji, signature words, signature phrases, openers and shorthand.
5. THE Anatomy_Screen SHALL set the GUT tally to the samples not from voice, the EAR tally to the samples from voice, and the MEM tally to the number of stored vectors, and SHALL dim the EAR and MEM cards when their tally is 0.
6. THE Anatomy_Screen SHALL show each habit rate as a whole-number percentage in text next to its bar.
7. THE Anatomy_Screen SHALL show a plain-language empty line in the laugh, emoji, words, phrases and shorthand cards when the profile has none.
8. WHEN the user types in the tongue test, THE Anatomy_Screen SHALL show the `likeness()` score in a meter and one line per `likenessBreakdown()` part, for a probe of up to 400 characters.
9. THE Anatomy_Screen SHALL label every card whose content comes from the TONGUE `Fig. 4 · Tongue, stylometry`, and the GUT tally `Fig. 2 · Gut, chat parser`.
10. WHILE the viewport is 390 px wide, THE Anatomy_Screen SHALL show every card in one column with no horizontal scroll.
11. THE Anatomy_Screen SHALL read the twin from the browser only and make no network call to show a profile.

### Requirement 7: Organ strip

**User Story:** As a viewer, I want to see which organ is working, so that the stitched-together design is visible.

#### Acceptance Criteria

1. THE Organ_Strip SHALL show seven cells in the order ear, gut, memory, tongue, mouth, voicebox, nerves, abbreviated EAR, GUT, MEM, TNG, MTH, VOX and NRV.
2. WHILE an organ has an active pulse, THE Organ_Strip SHALL light that organ's cell, and WHILE an organ has been used at least once, THE Organ_Strip SHALL mark its cell and the stitch before it as used.
3. WHEN the user taps the strip, THE Organ_Strip SHALL open or close a sheet that lists each organ's name, technology, job and its status: `×N` uses, "idle", or "stand-in" when the organ fell back to offline.
4. THE Organ_Strip SHALL set `aria-expanded` on the strip button to match the sheet.
5. WHERE a screen passes `highlight`, THE Organ_Strip SHALL mark those organs.
6. WHEN `pulse(id, ms, offline)` runs, THE Organ_Bus SHALL raise that organ's `active` and `uses` counts by 1 and lower `active` by 1 after `ms` milliseconds, 1,400 by default.
7. WHEN `using(id, work)` runs, THE Organ_Bus SHALL keep the organ active until `work` settles plus 500 ms, and SHALL set `offline` from the result's `mode` when present.
8. THE Organ_Strip SHALL be in the header of every app screen.

### Requirement 8: Build and save the twin

**User Story:** As a user who has fed some messages, I want to build my twin and see its anatomy, so that I get to the first chill without extra steps.

#### Acceptance Criteria

1. WHILE the Pending_List is not empty, THE Feed_Screen SHALL show the five newest samples and a preview of the profile of the saved samples plus the Pending_List: mean words, lowercase share, favourite emoji and top laugh.
2. IF the saved samples plus the Pending_List total fewer than 5 when the user taps build, THEN THE Feed_Screen SHALL show "Give it at least a few messages first." and save nothing.
3. WHEN the saved samples plus the Pending_List total fewer than 40, THE Feed_Screen SHALL tell the user the twin will be a rough sketch.
4. WHEN the user taps build, THE Feed_Screen SHALL compute the profile over all samples, trim the twin name to 30 characters, save the twin with `saveTwin`, and go to `/anatomy?new=1`.
5. IF local storage is full, THEN THE Twin_Store SHALL retry the save without vectors and report that vectors were dropped, and IF that also fails, THEN THE Feed_Screen SHALL show "This browser is out of storage space. Try fewer messages." and stay on the Feed_Screen.
6. WHEN `wipeAll()` runs, THE Twin_Store SHALL remove every `doppel.*` key, so the Anatomy_Screen shows its empty state.
7. THE Twin_Store SHALL save no sample before the consent record exists.

### Requirement 9: Mara fixture and calibration

**User Story:** As the developer of the TONGUE, I want a readable fixture of Mara's profile, so that a change to `lib/style.ts` shows up as a diff I can read.

#### Acceptance Criteria

1. WHEN `npm run fixtures` runs, THE Fixture_Script SHALL compute `computeProfile(DEMO_SAMPLES)` and write it to `lib/__fixtures__/mara-profile.json` as JSON with sorted keys, 2-space indentation and a final newline.
2. WHEN `npm run fixtures` runs twice with no code change, THE Fixture_Script SHALL write byte-identical output.
3. WHEN `npm test` runs and `computeProfile(DEMO_SAMPLES)` differs from the Fixture_File, THE Fixture_Test SHALL fail and print each differing field with the stored value and the computed value.
4. IF the Fixture_File is missing, THEN THE Fixture_Test SHALL fail with a message that names `npm run fixtures`.
5. THE Fixture_Script and THE Fixture_Test SHALL run with Node's strip-types mode, import with `.ts` extensions and need no network.
6. WHEN `npm test` runs, THE Fixture_Test SHALL check the held-out average and the formal sentence limit from Requirement 5, criteria 8 and 9, on the Mara_Corpus.
