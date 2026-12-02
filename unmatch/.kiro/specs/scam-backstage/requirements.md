# Requirements Document

## Introduction

Scam Backstage is the screen between the Reveal and the Clone Report. After the chat, the user taps "Look closer" and sees the mirror moment on the Reveal screen (the match face slides from 62% you to 100% you, "It's you."). The user then taps "See how the con was built" and lands on Backstage (`src/screens/Backstage.tsx`, screen id `backstage`), a dark control room that shows how the con was engineered.

Backstage has five parts: build stats, the face, the playbook timeline, the precognition explained, and one primary button to the Clone Report. The screen is calm and direct in tone (see `design-tone.md`), shows the user's own profile details as the raw material, and never shames the user for sharing them. Red flag names come only from `red-flags.md`. Every research claim carries a source that was fetched and checked (see `scam-facts.md`).

Existing code this spec builds on:

- `src/app/App.tsx` already defines the `backstage` screen id, the `console` class on the device frame, `buildMs`, and the `?skip=backstage` shortcut (sets `beat` to 4 with an empty chat).
- `src/screens/Reveal.tsx` already navigates to `backstage` from "See how the con was built".
- `src/lib/beats.ts` exports `STAGES`, `BEATS`, `Source` and `sourceLabel`.
- `src/lib/types.ts` defines `ChatMsg.stage` and `ChatMsg.uses`.
- `src/components/UncannyFace.tsx` exports `STRANGER` and renders a blend with the `self` prop (0 = stranger, 1 = you).

### Verified research sources

The following two sources were fetched during spec authoring on 2026-12-02 and the bibliographic details were confirmed against Europe PMC metadata. Only the findings below may be stated in the UI.

| Id | Citation | URL | What the page supports |
|---|---|---|---|
| `debruine2002` | DeBruine LM. Facial resemblance enhances trust. Proc R Soc B 269(1498):1307-1312, 2002. doi:10.1098/rspb.2002.2034 | https://pmc.ncbi.nlm.nih.gov/articles/PMC1691034/ | In a two-person trust game, faces of playing partners edited to resemble the participant raised the incidence of trusting the partner, with no effect on selfish betrayals of trust. |
| `debruine2005` | DeBruine LM. Trustworthy but not lust-worthy: context-specific effects of facial resemblance. Proc R Soc B 272(1566):919-922, 2005. doi:10.1098/rspb.2004.3003 | https://pmc.ncbi.nlm.nih.gov/articles/PMC1564091/ | Other-sex faces edited to resemble the participant were judged more trustworthy by those participants than by controls. The effect on attractiveness was significantly lower. For long-term relationships resemblance had no effect, and for short-term relationships it decreased attractiveness. |

Notes on sources:

- The Europe PMC address for the 2005 paper (https://europepmc.org/articles/PMC1564091) returned HTTP 403 to the fetch tool. The PubMed Central address above resolved and is the one to cite in the UI.
- Both studies are laboratory studies with edited photographs. Neither studied scammers. Any sentence linking the findings to a con is Unmatch's own reading and must be worded as such.

A candidate source for the scripted nature of scam operations was also fetched: Pankajakshan et al., "Love, Lies, and Language Models: Investigating AI's Role in Romance-Baiting Scams", arXiv:2512.16280, USENIX Security Symposium 2026, https://arxiv.org/abs/2512.16280. Its abstract supports that scam organizations run "systematized conversational tasks" (87% of scam labor, from interviews with 145 insiders). It does not use the phrase "written scripts", and it covers romance-baiting operations run by organized crime syndicates, not every romance scam. See Requirement 5 and the open questions in the final message.

## Glossary

- **Backstage**: the screen at `src/screens/Backstage.tsx`, route `backstage`, in the dark control-room visual language.
- **Backstage_Logic**: the pure functions in `src/lib/backstage.ts` that compute every value Backstage displays (build stats, stage timeline, precognition count). They have no DOM or network access.
- **Reveal**: the existing screen at `src/screens/Reveal.tsx` that shows the face blend and "It's you."
- **Clone_Report**: the existing report screen, route `report`.
- **Store**: the single app state container in `src/app/App.tsx` (profile, clone, buildMs, chat, beat, revealed, screen).
- **Stage**: one of the five playbook stages in `STAGES` of `src/lib/beats.ts`, in order: `mirroring`, `love_bombing`, `isolation`, `emergency`, `money`.
- **Stage_Line**: one message text shown under a Stage on Backstage, with its Source_Chips.
- **Actual_Line**: a Stage_Line taken from a `ChatMsg` with `from` equal to `them`, a `stage` value, and a `kind` that is not `photo` or `finish`.
- **Scripted_Line**: a Stage_Line produced by `BEATS[n].lines(profile)` in `src/lib/beats.ts`.
- **Source**: one of the `Source` values in `src/lib/beats.ts`: `name`, `prompt0`, `prompt1`, `prompt2`, `interests`, `town`, `job`, `age`.
- **Source_Chip**: a visible text label naming one Source for a Stage_Line, produced by `sourceLabel(source, profile)`.
- **Stage_Reached**: the last Stage in `STAGES` order that has at least one Actual_Line. If the chat holds no Actual_Line, Stage_Reached is derived from the Store `beat` value using the mapping 0 and 1 to `mirroring`, 2 to `love_bombing`, 3 to `isolation`, 4 to `money`.
- **Detail_Count**: the number of distinct Source values that appear in the `uses` tags of the Stage_Lines displayed on Backstage.
- **Precognitive_Message**: a `ChatMsg` with `from` equal to `them` whose `ts` is earlier than the `ts` of at least one `ChatMsg` with `from` equal to `me` that appears before it in the chat log. This is the same test `Chat.tsx` uses to show "Sent before your message".
- **Finished_Message**: a Precognitive_Message with `kind` equal to `finish` (a sentence the match completed and sent before the user pressed send).
- **Build_Time**: the `buildMs` value in the Store, measured with `performance.now()` around `buildClone(profile)` and `detectDetails(profile)`.
- **Face_Strip**: the three thumbnails on Backstage: stranger, blend, you.
- **Citation**: a record `{ id, authors, title, journal, year, volume, pages, doi, url, checked }` in `src/data/backstage.ts`.
- **Reduced_Motion**: the user preference reported by `window.matchMedia('(prefers-reduced-motion: reduce)')`.

## Requirements

### Requirement 1: Reach Backstage from the Reveal and leave it for the Clone Report

**User Story:** As a user who just saw "It's you.", I want one clear tap to see how the con was built and one clear tap to move on, so that I always know what to do next.

#### Acceptance Criteria

1. WHEN the user taps "See how the con was built" on the Reveal, THE Store SHALL set `screen` to `backstage`.
2. WHEN the Store `screen` value is `backstage`, THE Backstage SHALL render inside the device frame with the `console` class and `data-wrong="5"` as `App.tsx` already sets.
3. THE Backstage SHALL show exactly one primary button, labelled "See your Clone Report".
4. WHEN the user taps "See your Clone Report", THE Store SHALL set `screen` to `report`.
5. THE Backstage SHALL render the primary button in a bar fixed to the bottom of the device frame so that the button remains visible while the content above scrolls.
6. THE Backstage SHALL provide a secondary text link labelled "Back to the reveal" that sets `screen` to `reveal`.
7. WHEN the Backstage mounts, THE Backstage SHALL move keyboard focus to the screen heading so that a screen reader announces the screen title first.
8. WHEN the page is loaded with the `?skip=backstage` query, THE Backstage SHALL render all five parts using Scripted_Lines for every Stage.

### Requirement 2: Build stats

**User Story:** As a user, I want to see how little it took to build the clone, so that I understand how easy this is for a scammer.

#### Acceptance Criteria

1. THE Backstage SHALL show a "Built in" stat containing the Build_Time as a whole number of milliseconds followed by "ms".
2. WHERE the Build_Time is 1000 ms or more, THE Backstage SHALL show the Build_Time in seconds with one decimal place followed by "s".
3. THE Backstage SHALL show a label under the "Built in" stat reading "Measured on this device".
4. IF the Build_Time is not a finite number greater than or equal to 0, THEN THE Backstage SHALL show the "Built in" stat as "under 1 s" without a measured claim.
5. THE Backstage SHALL show a "Public details used" stat containing the Detail_Count.
6. THE Backstage SHALL show a "Photos uploaded" stat containing the number 0.
7. THE Backstage SHALL show the line "Your photo never left this device." beside the "Photos uploaded" stat.
8. THE Backstage SHALL render each stat as a labelled pair so that a screen reader announces the label followed by the value.

### Requirement 3: The face

**User Story:** As a user, I want to see how the clone's face was made and why a blended face works on people, so that I understand that trust was the target.

#### Acceptance Criteria

1. THE Backstage SHALL show the Face_Strip as three thumbnails in this order: the stranger face (`STRANGER` from `UncannyFace.tsx`), a blend at `self` equal to 0.62, and the user's own photo at `self` equal to 1.
2. THE Backstage SHALL show a visible text caption under each thumbnail: "Stranger", "Blend", and "You".
3. THE Backstage SHALL give each thumbnail an `alt` text that names the caption and states what it shows.
4. THE Backstage SHALL render the Face_Strip as static images, with no pointer-following, no glitch effect and no animation.
5. THE Backstage SHALL show a short explanation, in plain English, that edited faces which resemble the viewer were rated as more trustworthy in lab studies.
6. THE Backstage SHALL attribute the trust finding to `debruine2002` and the trustworthy-but-not-attractive finding to `debruine2005`, each with a visible link to its Citation `url`.
7. THE Backstage SHALL limit every statement about those two studies to the findings listed under "What the page supports" in the Verified research sources table of this document.
8. WHEN the explanation links resemblance to a con, THE Backstage SHALL word the link as Unmatch's own reading, for example "A con needs trust more than it needs attraction."
9. THE Backstage SHALL state that the studies used edited photographs in a lab and were not about scammers.
10. THE Backstage SHALL show the line "Made on this device from your photo. Nothing was uploaded."
11. IF the user's photo fails to load, THEN THE Backstage SHALL show the stranger and blend captions with a text placeholder in place of the "You" thumbnail and SHALL keep the other four parts visible.
12. IF WebGL is unavailable or the context is lost, THEN THE Backstage SHALL render the blend through the Canvas2D fallback of `UncannyFace`.

### Requirement 4: The playbook timeline

**User Story:** As a user, I want to see each stage of the con with the exact lines the match sent and which of my details fed each line, so that I can recognise the same pattern in a real chat.

#### Acceptance Criteria

1. THE Backstage SHALL list all five Stages from `STAGES` in `STAGES` order, each with its `name` and its `what` text.
2. THE Backstage SHALL render the Stage list as an ordered list.
3. WHEN the chat contains at least one Actual_Line for a Stage, THE Backstage SHALL show the Actual_Lines for that Stage in chat order.
4. WHEN the chat contains no Actual_Line for a Stage, THE Backstage SHALL show the Scripted_Lines for that Stage from `BEATS`.
5. WHEN the Backstage shows Scripted_Lines for a Stage, THE Backstage SHALL label them with the text "Script line".
6. WHEN the Backstage shows Actual_Lines for a Stage, THE Backstage SHALL label them with the text "Sent to you".
7. WHERE a Stage_Line has one or more `uses` tags, THE Backstage SHALL show one Source_Chip per tag, in tag order, with the text returned by `sourceLabel(source, profile)`.
8. WHERE a Stage_Line has no `uses` tags, THE Backstage SHALL show the text "Script only, no profile detail" in place of Source_Chips.
9. THE Backstage SHALL convey the Source_Chip meaning through text and an icon shape, and SHALL NOT rely on colour alone.
10. THE Backstage SHALL mark the Stage_Reached with the visible text "You reached this stage" and with `aria-current="step"` on that list item.
11. THE Backstage SHALL mark every Stage that follows the Stage_Reached with the visible text "Not reached in your chat".
12. WHEN a Stage is not reached, THE Backstage SHALL still show its Scripted_Lines so that the user sees the complete playbook.
13. WHERE a Stage corresponds to a red flag category in `red-flags.md` (`mirroring`, `love_bombing`, `emergency`), THE Backstage SHALL show the category name and the "What to do" line from `FLAGS` word for word.
14. WHERE the `isolation` Stage is shown, THE Backstage SHALL show the `off_platform` and `secrecy` category names and "What to do" lines from `FLAGS`.
15. WHERE the `money` Stage is shown, THE Backstage SHALL show the `money_request` and `gift_cards` category names and "What to do" lines from `FLAGS`.
16. THE Backstage SHALL render every Stage_Line text as plain text.
17. WHEN a Stage_Line has `mirrored` equal to true, THE Backstage SHALL render its text unmirrored and readable.
18. THE Backstage SHALL NOT invent a red flag category that is absent from `red-flags.md`.

### Requirement 5: The precognition explained

**User Story:** As a user, I want to know how many messages arrived before I wrote mine and why a match could do that, so that I can spot the same trick in a real chat.

#### Acceptance Criteria

1. THE Backstage SHALL show the number of Precognitive_Messages in the chat log as "{n} messages were stamped before yours."
2. THE Backstage SHALL show the number of Finished_Messages as "{m} of them finished your sentence before you sent it."
3. WHEN the number of Precognitive_Messages is 1, THE Backstage SHALL use the singular "1 message was stamped before yours."
4. WHEN the chat log contains no Precognitive_Message, THE Backstage SHALL show "The chat was skipped, so no message was stamped early." in place of the counts.
5. THE Backstage SHALL explain that the early timestamps are a staged effect made by Unmatch to show what a scripted conversation feels like, and that a real match cannot know your message before you send it.
6. THE Backstage SHALL explain that the match could "answer" before the user because every line came from a plan built in advance from the user's public profile.
7. WHERE the claim that scam operations work from prepared, systematized conversations is shown, THE Backstage SHALL attach a Citation whose `url` was fetched and whose text supports the claim.
8. THE Backstage SHALL word the claim in 5.7 only as far as the Citation supports it, for example "Researchers who interviewed 145 insiders found that 87% of scam labor was systematized conversational tasks."
9. IF no Citation has been fetched and checked for the claim in 5.7, THEN THE Backstage SHALL omit the claim and omit any number attached to it, and SHALL keep the explanation in 5.6.
10. THE Backstage SHALL end the precognition section with the red flag name `mirroring` and its "What to do" line from `FLAGS`: "Notice when someone matches every interest and opinion you have. Ask about things you never posted."

### Requirement 6: Backstage logic and data

**User Story:** As a developer, I want every displayed value computed by pure, tested functions, so that the screen shows true numbers and the logic survives refactors.

#### Acceptance Criteria

1. THE Backstage_Logic SHALL expose a function that takes `profile`, `chat` and `beat` and returns the Stage timeline: for each Stage in `STAGES` order, its Stage_Lines, a `source` value of `actual` or `script`, and a `reached` state of `reached`, `passed` or `not_reached`.
2. THE Backstage_Logic SHALL expose a function that takes `chat` and returns the number of Precognitive_Messages and the number of Finished_Messages.
3. THE Backstage_Logic SHALL expose a function that takes the Stage timeline and returns the Detail_Count.
4. THE Backstage_Logic SHALL expose a function that takes `buildMs` and returns the display string described in Requirement 2.
5. FOR ALL chat logs, THE Backstage_Logic SHALL return a Finished_Message count less than or equal to the Precognitive_Message count, and a Precognitive_Message count less than or equal to the number of messages with `from` equal to `them`.
6. FOR ALL chat logs, THE Backstage_Logic SHALL return the same Stage timeline when called twice with the same arguments (idempotence).
7. FOR ALL chat logs, THE Backstage_Logic SHALL return five timeline entries in `STAGES` order, each with at least one Stage_Line.
8. FOR ALL chat logs, THE Backstage_Logic SHALL return exactly one Stage with `reached` equal to `reached`, and every Stage before it SHALL have `reached` equal to `passed`.
9. FOR ALL chat logs, THE Backstage_Logic SHALL return a Detail_Count between 0 and 8.
10. FOR ALL chat logs, every Source_Chip text returned SHALL equal `sourceLabel(source, profile)` for a `source` that appears in a `uses` tag of the same Stage_Line.
11. THE Backstage_Logic SHALL NOT read the clock, the DOM, `window`, or the network.
12. THE Backstage SHALL keep all static copy, including Citations, explanations and stat labels, in `src/data/backstage.ts` and SHALL NOT place that copy inline in JSX.
13. THE Backstage SHALL import `STAGES`, `BEATS`, `sourceLabel` from `src/lib/beats.ts` and the `FLAGS` taxonomy from `src/lib/redflags.ts` and SHALL NOT duplicate their strings.
14. THE Backstage_Logic SHALL have a sibling Vitest file `src/lib/backstage.test.ts` that covers each property in 6.5 to 6.10 with property-based tests and covers 6.1 to 6.4 with example tests, including the skipped-chat case and a chat that ends before the `money` Stage.
15. THE Backstage SHALL read all values from the Store and SHALL NOT keep a second copy of `profile`, `chat` or `beat` in local state.

### Requirement 7: Citations are verified

**User Story:** As a user who may share what I learn here, I want every research claim to match its source, so that I can trust what the app tells me.

#### Acceptance Criteria

1. THE Backstage SHALL show, for each research claim, the Citation authors, year, journal and a link to the Citation `url`.
2. THE Backstage SHALL store each Citation in `src/data/backstage.ts` with the fields `id`, `authors`, `title`, `journal`, `year`, `volume`, `pages`, `doi`, `url` and `checked` (an ISO date).
3. THE Backstage SHALL use `https://pmc.ncbi.nlm.nih.gov/articles/PMC1691034/` for `debruine2002` and `https://pmc.ncbi.nlm.nih.gov/articles/PMC1564091/` for `debruine2005`.
4. THE Backstage SHALL show the year of each study next to its finding, for example "in 2002" and "in 2005".
5. THE Backstage SHALL show a research claim only when its Citation `checked` date is on or after the date the claim text in `src/data/backstage.ts` was last edited.
6. THE Backstage SHALL open each Citation link in a new tab with `rel="noopener noreferrer"`.
7. THE Backstage SHALL state next to each external link that the link leaves Unmatch.
8. THE Backstage SHALL NOT show a statistic about scam losses or victims unless it has a `VerifiedStat` record with a source that follows `scam-facts.md`.

### Requirement 8: Control-room look, reduced motion and accessibility

**User Story:** As a user who may be over 50 or may use a screen reader, I want Backstage to be readable and calm, so that I can follow it without effort.

#### Acceptance Criteria

1. THE Backstage SHALL use a dark control-room visual language that differs from the dating app: near-black background, cold white text, one cool accent, and no coral accent.
2. THE Backstage SHALL set its colours through custom properties in `src/styles/tokens.css` and SHALL NOT hard-code colours in components.
3. THE Backstage SHALL render body text at 17 px or larger.
4. THE Backstage SHALL render body text at a contrast ratio of at least 7:1 against its background and all other text at least 4.5:1.
5. THE Backstage SHALL make every interactive element at least 48 px high and 48 px wide.
6. THE Backstage SHALL lay out cleanly at 390 px width with no horizontal scrolling.
7. WHILE Reduced_Motion is set, THE Backstage SHALL show all content immediately, with no entrance animation, no scan lines, and no count-up animation on the stats.
8. WHILE Reduced_Motion is not set, THE Backstage SHALL reveal each section with a fade and a rise of 12 px or less over 600 ms or less, and SHALL start no more than one flashing or scanning effect, flashing no more than 3 times per second.
9. THE Backstage SHALL expose each of the five parts as a `section` with an `aria-labelledby` pointing to its visible heading.
10. THE Backstage SHALL use a single `h1` for the screen title and `h2` for each of the five parts.
11. THE Backstage SHALL make every text element readable by a screen reader in reading order that matches the visual order.
12. THE Backstage SHALL hide purely decorative elements from assistive technology with `aria-hidden="true"`.
13. THE Backstage SHALL show a visible focus ring on every focusable element with a contrast ratio of at least 3:1.
14. THE Backstage SHALL use plain English, second person, short sentences, verbs first, and no em dashes in UI copy.
15. THE Backstage SHALL NOT state or imply that the user was careless for sharing details.

### Requirement 9: Privacy and offline behaviour

**User Story:** As a user, I want Backstage to keep my face and profile on my device and to work without a connection, so that the screen practises what it preaches.

#### Acceptance Criteria

1. THE Backstage SHALL NOT send any network request.
2. THE Backstage SHALL NOT write the photo, the chat, or any Backstage value to `localStorage`, `sessionStorage`, IndexedDB or the Cache API.
3. THE Backstage SHALL NOT include image data, a data URL or a blob in any request made while Backstage is shown.
4. WHILE the device is offline, THE Backstage SHALL render all five parts with the same content as when the device is online, except that Citation links need a connection to open.
5. WHEN the chat used the offline fallback lines from `src/lib/fallback.ts` or the AI lines from `/api/chat`, THE Backstage SHALL show those lines as Actual_Lines in the same way.
6. WHEN the user starts over from any screen, THE Store SHALL clear the chat and `beat` so that Backstage shows Scripted_Lines on the next visit, and the Store SHALL revoke the previous photo object URL as `startOver` already does.
7. THE Backstage SHALL link to no analytics, tracker or third-party script.
