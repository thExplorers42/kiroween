# Requirements: Meal capture and analysis

## Introduction

The core tracker: take or choose a meal photo, get an itemized estimate from `gpt-5-mini` vision through `api/analyze.ts`, edit it, log it, and see the day's total against a soft daily target. Photos stay on the device. The server call is guarded by a same-origin check, rate limits, a daily cap, and an offline fallback so the app never dead-ends.

## Glossary

- **Photo**: an image captured or chosen by the user, stored as a JPEG Blob in IndexedDB, or a bundled sample.
- **Analysis**: the result of `/api/analyze` for one photo: `source`, `items`, `estimateKcal`, `note`.
- **Seen kcal**: each item's kcal as the model gave it, scaled by the portion chip the user picked (`FoodItem.seenKcal`).
- **Estimate** (`Meal.estimateKcal`): the sum of seen kcal over the items still listed when the meal is logged.
- **Meal**: a logged set of food items linked to at most one photo.
- **Daily target**: `Settings.targetKcal`, default 2000, adjustable from 1200 to 5000. A soft guide, never a limit.

## Requirement 1: Capture a photo

**User story:** As a user, I want to snap or choose a meal photo, so that I don't have to type what I ate.

### Acceptance criteria

1. WHEN the user taps "Take a photo" in the Feed sheet THE SYSTEM SHALL open a file input with `accept="image/*"` and `capture="environment"`, and "Choose from library" SHALL open one without `capture`.
2. WHEN the user selects an image THE SYSTEM SHALL re-encode it as a JPEG with its long edge at most 1280 px (quality 0.85), store the Blob in IndexedDB, and add a Photo with `takenAt` set to now and no `mealId`, before any network call.
3. WHEN a Photo is stored THE SYSTEM SHALL close the sheet, open Review for that Photo and start analysis.
4. IF the selected file cannot be decoded THEN THE SYSTEM SHALL show `copy.errors.photoRead`, keep the sheet open, and store nothing.
5. THE SYSTEM SHALL let the user log a meal without a photo by adding items manually. (Not reachable yet: Review opens only for a photo or an existing meal.)

## Requirement 2: Analyze a photo

**User story:** As a user, I want the app to identify the foods and estimate calories and macros, so that logging takes seconds.

### Acceptance criteria

1. WHEN analysis starts THE SYSTEM SHALL downscale the photo to at most 768 px on the long edge, re-encode it as JPEG (quality 0.78, no EXIF), and POST it as a base64 data URL to `/api/analyze`. No other photo data SHALL leave the device.
2. WHEN the model responds THE SYSTEM SHALL return `{ source: 'model', items, estimateKcal, note }` with at most 8 items, each with `name`, `portion`, `grams`, `kcal`, `protein`, `carbs`, `fat`, `fibre`, `group` (veg, fruit, protein, grain, dairy, treat, drink, fat or other), `confidence` (0-1) and `bbox` (`[x, y, w, h]` in 0-1, or null).
3. THE SYSTEM SHALL validate the model JSON on the server, round and clamp numbers to non-negative values (kcal 4000, protein 400, carbs 800, fat 400, fibre 150, grams 5000), clamp confidences and bbox values into 0-1, map unknown groups to `other`, default a missing item confidence to 0.5, and set malformed bboxes to null.
4. WHILE analysis is in flight THE SYSTEM SHALL show the photo with a sniffing Morsel and rotating themed lines on Review, and closing Review SHALL abort the request.
5. THE SYSTEM SHALL abort a model call after 25 s on the server and return the offline fallback. The client has no timeout of its own.
6. WHEN analysis completes THE SYSTEM SHALL store the analysis on the Photo, so reopening the photo does not call the model again.
7. THE SYSTEM SHALL show the analysis `note` and a source label ("Estimated from your photo", "Saved analysis" or "Placeholders: please edit") on Review.
8. WHEN analysis results arrive THE SYSTEM SHALL set `seenKcal` on model and sample items and apply remembered corrections before showing them (see `corrections-memory`).

## Requirement 3: Server guards and fallback

**User story:** As the operator, I want the analysis endpoint to be cheap, abuse-resistant, and never break the app, so that a public hackathon demo stays up.

### Acceptance criteria

1. THE SYSTEM SHALL read the model base URL and key only from the server environment variables `AZURE_FOUNDRY_OPENAI_V1` and `AZURE_FOUNDRY_KEY` (model name from `FEED_IT_MODEL`, default `gpt-5-mini`); no model credential SHALL appear in the client bundle or in any response.
2. IF the request method is not POST THEN THE SYSTEM SHALL return 405.
3. IF the `Origin` header is missing, or its host is not the request host, `localhost`, or a `kiroween-feed-*.vercel.app` host, THEN THE SYSTEM SHALL return 403.
4. IF the body's `image` is not a string of at most 2,000,000 characters matching a JPEG, PNG or WebP base64 data URL THEN THE SYSTEM SHALL return 400.
5. IF the key or base URL is missing THEN THE SYSTEM SHALL return the offline fallback with `reason: 'no-key'` and HTTP 200.
6. IF the instance's daily count reaches the cap (default 400, `FEED_IT_DAILY_CAP`), one IP exceeds 60 requests in 24 h, or one IP exceeds 8 requests in 60 s THEN THE SYSTEM SHALL return the offline fallback with `reason` `daily-cap`, `ip-day` or `ip-minute` and HTTP 200, without calling the model.
7. IF the model errors, times out after 25 s, or returns unparseable JSON THEN THE SYSTEM SHALL return the offline fallback with `reason: 'model-error'` and HTTP 200.
8. THE offline fallback SHALL be deterministic: `source: 'offline'`, `estimateKcal: 0`, and two placeholder items ("Main dish" 450 kcal, "Side or drink" 150 kcal, `bbox: null`, `confidence: 0`) with a plain note.
9. THE SYSTEM SHALL NOT log the key, the image data, or request bodies; the only log is the failure class.
10. WHEN the client cannot reach the endpoint or gets a non-OK response THE SYSTEM SHALL use local placeholders with the same shape instead of an error.

## Requirement 4: Review and edit items

**User story:** As a user, I want to correct the estimate before logging, so that my log reflects what I actually ate.

### Acceptance criteria

1. WHEN analysis results are shown THE SYSTEM SHALL list the items in an editor, each with a circular crop cut by its bbox, its name, portion text, group and confidence.
2. THE SYSTEM SHALL let the user rename an item, change kcal, pick a ×0.5 / As seen / ×1.5 / ×2 portion chip, change portion text, macros, fibre and group under "Details", remove an item, and add a new item (group `other`, confidence 1).
3. WHEN the user edits kcal or picks a chip THE SYSTEM SHALL update the meal total live.
4. WHEN a chip is picked THE SYSTEM SHALL scale kcal, macros, fibre, grams and `seenKcal` from the item's base values, so a smaller portion is an honest declaration.
5. WHEN the analysis came from the offline fallback THE SYSTEM SHALL say so in plain copy.
6. THE SYSTEM SHALL show each item's confidence as a word ("Sure" at 0.8 or more, "Fairly sure" at 0.55 or more, "Guessing" above 0, "Placeholder" at 0) with a small bar, without blocking logging.
7. WHERE hide-numbers is on THE SYSTEM SHALL show a portion word instead of the kcal input and totals, and hide the macro fields.
8. WHEN the typed kcal total is below 60% of the seen estimate (at least 150) THE SYSTEM SHALL show a hint with "Use Morsel's estimate" (see `care-and-safety`).

## Requirement 5: Log the meal

**User story:** As a user, I want to tap "Feed Morsel" and see the meal in today's log, so that tracking feels done.

### Acceptance criteria

1. WHEN the user taps "Feed Morsel" THE SYSTEM SHALL save a Meal with the edited items, `photoId`, the photo's `day`, `loggedAt`, `eatenAt` (the photo time), a time-of-day `label`, and `estimateKcal` (the seen estimate, or none when it is 0), and set the Photo's `mealId`.
2. WHEN a Meal is saved THE SYSTEM SHALL return to Today and play the eat animation (see `morsel-honesty-hunger`).
3. THE SYSTEM SHALL let the user reopen a logged meal from Today or History and save changes to it.
4. WHEN the user chooses "Remove from log" THE SYSTEM SHALL delete the Meal, clear the Photo's `mealId`, mark the Photo released, and keep the Photo.
5. WHEN the user leaves Review of a new photo without logging THE SYSTEM SHALL keep the Photo unlogged (it counts toward the grace period like any unlogged photo), with "Save photo, log later" and "I didn't eat this" as the exits.

## Requirement 6: Daily view and history

**User story:** As a user, I want to see today's total and past days, so that I understand my eating over time.

### Acceptance criteria

1. THE SYSTEM SHALL show today's logged kcal as "~target kcal" text with a single-color fill bar capped at 100%, plus macros when numbers are shown.
2. THE SYSTEM SHALL NOT show "remaining", "over", or a countdown, and SHALL NOT use red for any total.
3. THE SYSTEM SHALL default the daily target to 2000 and let the user change it in Settings between 1200 and 5000.
4. WHEN the local date changes THE SYSTEM SHALL start a new day using the local `YYYY-MM-DD` key; a meal's day is its photo's day.
5. THE SYSTEM SHALL show a 7-day strip and past days in History, newest first, with a total (or a fullness word when numbers are hidden) and the meals with thumbnails.
