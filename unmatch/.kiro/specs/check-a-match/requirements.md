# Requirements: Check a Match

## Introduction

The part of Unmatch that outlives Halloween. Anyone can paste messages from a real match and get a plain-English read on romance scam warning signs. A rule engine on the device (`analyse()` in `src/lib/redflags.ts`) is the always-on baseline. An AI second opinion through `/api/check` is optional and only runs when the user asks. Categories, names, weights and advice come only from `.kiro/steering/red-flags.md`.

## Requirement 1: Entry points

**User story:** As someone worried about a match, I want to find the checker quickly, so that I do not have to play the Halloween story first.

1.1 THE SYSTEM SHALL link to Check a match from the Welcome screen (secondary link "Worried about a match? Check their messages"), from the Clone Report (primary button "Check a real match"), and at the URL path `/check`.
1.2 WHEN opened at `/check` THE SYSTEM SHALL show the checker with the calm light theme and no story effects (wrongness 0).

## Requirement 2: Paste and analyse on the device

**User story:** As a private person, I want my match's messages checked on my phone, so that I am not handing a stranger's chat to another stranger.

2.1 THE SYSTEM SHALL provide a large text area labelled "Paste their messages" accepting up to 20,000 characters, with a "Paste" button that reads the clipboard where permitted.
2.2 THE SYSTEM SHALL show the line "Checked on this device. Nothing is sent unless you ask for a second opinion." above the text area.
2.3 WHEN the user taps "Check messages" THE SYSTEM SHALL run `analyse(text)` locally and show results within 200 ms for 20,000 characters on a mid-range phone.
2.4 THE SYSTEM SHALL NOT send the pasted text over the network, store it, or log it, unless the user taps "Get an AI second opinion".
2.5 THE SYSTEM SHALL offer "Try an example" buttons that fill the scam example (`SCAM_EXAMPLE`) or the normal example (`NORMAL_EXAMPLE`).
2.6 WHEN the user leaves the screen or taps "Clear" THE SYSTEM SHALL clear the text and results from memory.

## Requirement 3: Results

**User story:** As a user, I want to see exactly which words worried the checker and why, so that I can judge for myself.

3.1 THE SYSTEM SHALL show the risk level from `analyse()` using the labels in `red-flags.md`: `high` "Several warning signs. Pause before you reply.", `elevated` "Some warning signs. Keep your guard up.", `low` "No strong warning signs found. Stay alert."
3.2 THE SYSTEM SHALL compute the level exactly as the engine does: `high` if any weight-3 category is hit or the total weight of distinct categories is 5 or more; `elevated` if the total is 2 or more; else `low`.
3.3 THE SYSTEM SHALL list each hit category with its name, why it matters, what to do, and the matched phrases.
3.4 THE SYSTEM SHALL show the pasted text with every matched phrase highlighted and labelled by category (visible label or `aria-label`, not colour alone).
3.5 WHEN the user taps a category THE SYSTEM SHALL scroll to and focus its first highlighted phrase.
3.6 THE SYSTEM SHALL never state that the match is or is not a scammer.
3.7 WHEN the level is `low` THE SYSTEM SHALL still show the three most common categories (`money_request`, `off_platform`, `no_video`) as "Watch for these".

## Requirement 4: Mirroring self-check

**User story:** As a user, I want help spotting the too-perfect match, since words alone rarely show it.

4.1 THE SYSTEM SHALL ask one optional yes/no question: "Do they seem to like everything you like?"
4.2 WHEN the user answers yes THE SYSTEM SHALL add the `mirroring` category to the results with its standard copy, even if no `mirroring` pattern matched.
4.3 WHERE the user has a profile in the current session THE SYSTEM SHALL count profile interests and prompt phrases that appear in the pasted text and, if 3 or more appear, add `mirroring` with the matched phrases highlighted.

## Requirement 5: Reporting and next steps

**User story:** As a user who found warning signs, I want to know what to do next, so that I can act now.

5.1 WHEN the level is `high` or `elevated` THE SYSTEM SHALL show the reporting resources for the user's country from `src/data/resources.ts`, plus "Report the profile in the app" and "If you sent money, call your bank now".
5.2 THE SYSTEM SHALL show a "Talk to someone you trust" line with a "Copy a summary" button that copies the categories found (not the pasted messages) to the clipboard.
5.3 THE SYSTEM SHALL keep one primary action per state: before analysis "Check messages", after analysis "See what to do".

## Requirement 6: Optional AI second opinion

**User story:** As a user who wants more than keyword matches, I want an optional second opinion, so that I catch scams that use different words.

6.1 THE SYSTEM SHALL show "Get an AI second opinion" only after a local analysis has run, with the note "This sends the text, with phone numbers, emails and links removed, to our server for one check. It is not stored."
6.2 WHEN the user taps it THE SYSTEM SHALL redact phone numbers, emails, URLs and digit runs of 6 or more on the client, cap the text at 4,000 characters, and POST it to `/api/check`.
6.3 THE SYSTEM SHALL accept from `/api/check` only category ids that exist in `FlagId`, each with a short quote and reason, plus an optional overall note of at most 280 characters.
6.4 THE SYSTEM SHALL show AI findings in a separate "Second opinion" section and SHALL NOT change the local risk level, except to add categories the user can see marked "Found by AI".
6.5 IF `/api/check` fails, times out after 8 s, or is rate limited THEN THE SYSTEM SHALL show "The second opinion isn't available right now. The on-device check above still applies." and keep the local results.

## Requirement 7: `/api/check` contract

**User story:** As the developer, I want the endpoint narrow and cheap, so that it is safe to leave running after the hackathon.

7.1 THE SYSTEM SHALL accept `POST /api/check` with JSON `{ text: string }`, text 1 to 4,000 characters, body at most 6 KB; it SHALL return 405 for other methods, 413 for large bodies and 400 for invalid shape.
7.2 THE SYSTEM SHALL limit each IP to 5 requests per 10 minutes and share the instance daily cap with `/api/chat`; over limit it SHALL return 429 `{ "unavailable": true }`.
7.3 THE SYSTEM SHALL call Azure gpt-5-mini with a system prompt listing the `FLAGS` ids, names and descriptions from `red-flags.md`, asking for JSON only, and forbidding verdicts ("is a scammer") and advice beyond the taxonomy's "what to do" lines.
7.4 THE SYSTEM SHALL validate the model's JSON, drop unknown ids and quotes not found in the submitted text, and return `{ findings: { id, quote, reason }[], note?: string }`.
7.5 THE SYSTEM SHALL NOT log the text or findings, only status, latency and the number of findings.
