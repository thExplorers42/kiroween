# Requirements: Meal capture and analysis

## Introduction

The core tracker: take or upload a meal photo, get an itemized estimate from `gpt-5-mini` vision through `api/analyze.ts`, edit it, log it, and see the day's total against a fuel range. Photos stay on the device. The server call is guarded by a rate limit, a daily cap, and a deterministic fallback so the app never dead-ends.

## Glossary

- **Photo**: an image captured or uploaded by the user, stored as a Blob in IndexedDB.
- **Analysis**: the JSON result of `/api/analyze` for one photo.
- **Model estimate**: the total kcal of the analysis items before any user edit.
- **Meal**: a logged set of food items linked to at most one photo.
- **Fuel range**: the user's daily energy band (`min`-`max` kcal). A range, never a limit.

## Requirement 1: Capture a photo

**User story:** As a user, I want to snap or upload a meal photo, so that I don't have to type what I ate.

### Acceptance criteria

1. WHEN the user taps the capture button THE SYSTEM SHALL open a file input with `accept="image/*"` and `capture="environment"` so mobile browsers offer the rear camera.
2. WHEN the user selects an image THE SYSTEM SHALL store it in IndexedDB as a Photo (re-encoded JPEG, long edge ≤ 2048 px) with `takenAt` set to the current time and `mealId` set to null, before any network call.
3. WHEN a Photo is stored THE SYSTEM SHALL navigate to the Review screen for that Photo and start analysis.
4. IF the selected file is not a decodable image THEN THE SYSTEM SHALL show a friendly error from `copy.ts` and keep the user on Capture, storing nothing.
5. THE SYSTEM SHALL allow a meal to be logged without a photo by adding items manually from Review.

## Requirement 2: Analyze a photo

**User story:** As a user, I want the app to identify the foods and estimate calories and macros, so that logging takes seconds.

### Acceptance criteria

1. WHEN analysis starts THE SYSTEM SHALL downscale the photo to ≤ 768 px on the long edge, re-encode as JPEG (quality ≈ 0.8, no EXIF), and POST it as a base64 data URL to `/api/analyze`. No other photo data SHALL leave the device.
2. WHEN the model responds THE SYSTEM SHALL return `items[]` where each item has `name`, `portion`, `kcal`, `protein_g`, `carbs_g`, `fat_g`, `fibre` (g), `group` (one of `veg`, `fruit`, `protein`, `grain`, `dairy`, `treat`, `drink`, `fat`, `other`), `confidence` (0-1), and `bbox` (`[x, y, w, h]` normalized 0-1, or null), plus an overall `confidence` 0-1 and `source: "model"`.
3. THE SYSTEM SHALL validate the model JSON on the server, clamp numbers to non-negative values within sane bounds (kcal ≤ 5000, fibre ≤ 100 per item), clamp confidences and bbox values into 0-1, map unknown groups to `other`, default a missing item confidence to the overall confidence, and set invalid bboxes to null.
4. WHILE analysis is in flight THE SYSTEM SHALL show a themed loading state on Review with the photo visible, and SHALL allow the user to cancel.
5. IF the request takes longer than 25 s on the client THEN THE SYSTEM SHALL abort it and use the local fallback.
6. WHEN analysis completes THE SYSTEM SHALL store the analysis on the Photo, including the model estimate total, so it can be compared later.
7. WHEN overall confidence is below 0.5 THE SYSTEM SHALL show a gentle note asking the user to check the items.
8. WHEN analysis results are returned THE SYSTEM SHALL apply remembered corrections before showing them (see the `corrections-memory` spec).

## Requirement 3: Server guards and fallback

**User story:** As the operator, I want the analysis endpoint to be cheap, abuse-resistant, and never break the app, so that a public hackathon demo stays up.

### Acceptance criteria

1. THE SYSTEM SHALL read the model endpoint, key, and deployment only from server environment variables; no model credential SHALL appear in the client bundle or in any response.
2. IF one IP sends more than 8 requests within 60 s THEN THE SYSTEM SHALL return the fallback with `reason: "rate"` and HTTP 200.
3. IF the per-instance daily count reaches the cap (default 300, `ANALYZE_DAILY_CAP`) THEN THE SYSTEM SHALL return the fallback with `reason: "cap"` without calling the model.
4. IF the key is missing THEN THE SYSTEM SHALL return the fallback with `reason: "no-key"`.
5. IF the model errors, times out after 20 s, or returns unparseable JSON THEN THE SYSTEM SHALL return the fallback with `reason: "model-error"`.
6. IF the body is over 1.5 MB or the image is not a JPEG, PNG, or WebP data URL THEN THE SYSTEM SHALL return HTTP 400 with `reason: "bad-image"`.
7. THE fallback SHALL be deterministic: the same input yields the same placeholder items (e.g. "Something tasty", 400 kcal, bbox null), marked `source: "fallback"`.
8. THE SYSTEM SHALL NOT log the key, the image data, or request bodies; logs SHALL contain only status, reason, latency, and item count.

## Requirement 4: Review and edit items

**User story:** As a user, I want to correct the estimate before logging, so that my log reflects what I actually ate.

### Acceptance criteria

1. WHEN analysis results are shown THE SYSTEM SHALL draw each item's bbox over the photo with its name as a label, and list items in an editor.
2. THE SYSTEM SHALL let the user rename an item, change portion text, change kcal, macros, fibre, and group, remove an item, and add a new item (default group `other`, confidence 1).
3. WHEN the user edits kcal THE SYSTEM SHALL update the meal total live.
4. WHEN the analysis came from the fallback THE SYSTEM SHALL say so in plain copy and focus the first item for editing.
5. THE SYSTEM SHALL keep the original model items unchanged alongside the edited items so the model estimate stays comparable.
6. THE SYSTEM SHALL show each item's confidence as a qualitative label ("sure" ≥ 0.8, "fairly sure" ≥ 0.5, "guessing" < 0.5) with a small meter, and SHALL highlight "guessing" items for a check without blocking logging.
7. WHERE hide-numbers is on THE SYSTEM SHALL show portion and a qualitative size (small, medium, large) instead of kcal and macros, while still allowing a numeric edit behind an explicit "show numbers for this item" control.

## Requirement 5: Log the meal

**User story:** As a user, I want to tap "Feed it" and see the meal in today's log, so that tracking feels done.

### Acceptance criteria

1. WHEN the user taps "Feed it" THE SYSTEM SHALL save a Meal with the edited items, `photoId`, `dayKey`, `loggedAt`, and `modelKcal` (the model estimate total, or null for manual meals), and set the Photo's `mealId`.
2. WHEN a Meal is saved THE SYSTEM SHALL return to Today and play the eat animation (see `morsel-honesty-hunger`).
3. THE SYSTEM SHALL let the user reopen a logged meal from Today or History, edit it, or delete it.
4. WHEN a meal is deleted THE SYSTEM SHALL clear the Photo's `mealId` but keep the Photo.

## Requirement 6: Daily view, fuel range, and history

**User story:** As a user, I want to see today's total and past days, so that I understand my eating over time.

### Acceptance criteria

1. THE SYSTEM SHALL show today's logged total and macros against the fuel range as a soft band, with the total marker in the same accent color whether below, inside, or above the band.
2. THE SYSTEM SHALL NOT show "remaining", "over", or a countdown, and SHALL NOT use red for any total.
3. THE SYSTEM SHALL default the fuel range to 1800-2400 kcal and let the user change it in Settings (min 1200, max 5000, min < max).
4. WHEN the local date changes THE SYSTEM SHALL start a new day using the local `YYYY-MM-DD` key.
5. THE SYSTEM SHALL list past days in History, newest first, with total (or qualitative fullness when numbers are hidden) and meal thumbnails.
