# Requirements Document

## Introduction

The landing page shows Familiar working on a real form in the first screen, then gives a developer a one-step install. It is the third host the kit runs on: the ghost on this page is compiled from this folder's `.kiro`.

## Requirements

### Requirement 1: The live form
<!-- familiar: anchor="#hero" title="A real form, a real ghost" say="This card is a real form. Type a wrong postcode and I rewrite its error, exactly as I would in your app." -->

**User Story:** As a developer, I want to see the ghost fix a real error in the first screen, so that I know in seconds what Familiar does.

#### Acceptance Criteria

1. WHEN the visitor presses "Type a wrong postcode", THE Landing SHALL type a postcode that is one character short into the hero form and submit it.
   - Hint: Or type your own. Any real UK postcode, like SW1A 1AA, passes.
2. IF the hero postcode is empty on submit, THEN THE Landing SHALL show the error "PC-00: Required field missing"
   - Fix: Type your postcode, like SW1A 1AA.
   - Field: #hero-postcode
3. IF the hero postcode is not a valid UK postcode, THEN THE Landing SHALL show the error "PC-01: Postcode failed validation"
   - Fix: Type it with the space, like SW1A 1AA. Lower-case letters are fine.
   - Field: #hero-postcode
4. WHEN the hero postcode is valid, THE Landing SHALL clear the error and confirm it.

### Requirement 2: Install in one step
<!-- familiar: anchor="#install" title="Install in one step" say="Two lines before the closing body tag. That is the whole install. The ghost you are talking to was added the same way." -->

**User Story:** As a developer, I want one copy-paste step that works, so that I can try the ghost on my own app in a minute.

#### Acceptance Criteria

1. THE Landing SHALL show a two-line embed (the hosted script and the element) with a copy button, and nothing else is needed for error rewrites.
   - Hint: It rewrites anything shown in role="alert", .field-error or .error-message.
2. THE Landing SHALL show the optional Kiro step (init and build) that adds tours and the exact fixes from your specs.

### Requirement 3: The demo apps
<!-- familiar: anchor="#demos" title="Two real apps" -->

**User Story:** As a developer, I want to try the ghost inside complete products, so that I can judge it in context.

#### Acceptance Criteria

1. THE Landing SHALL link the rent help form and the candle shop checkout, each with a picture of the ghost at work.

### Requirement 4: Try it on your own error
<!-- familiar: anchor="#try" title="Hand me your worst error" -->

**User Story:** As a developer, I want to paste a real error message from my app, so that I can judge the rewrite on my own words.

#### Acceptance Criteria

1. WHEN the developer submits an error message, THE Landing SHALL show the ghost's quip and fix, and say whether it came from the LLM or the offline fallback.
   - Hint: Unknown errors go to a rate-limited serverless endpoint. If it is busy, you get the offline rewrite instead.
2. IF the message box is empty on submit, THEN THE Landing SHALL show the error "TRY-01: Payload empty"
   - Fix: Paste an error message from your app into the box, then press Rewrite.
   - Field: #try-input
3. IF the message is longer than 300 characters, THEN THE Landing SHALL show the error "TRY-02: Payload exceeds 300 chars"
   - Fix: Paste just the error line, under 300 characters, not the whole stack trace.
   - Field: #try-input

### Requirement 5: How it's built
<!-- familiar: anchor="#kiro" title="The spec is the guide" -->

**User Story:** As a Kiro user, I want to see which part of my .kiro folder becomes which ghost behaviour, and the numbers, so that I know what to write and that it helps.

#### Acceptance Criteria

1. THE Landing SHALL map each Kiro source (requirement anchors, EARS criteria with Fix lines, tasks, steering, glossary) to the ghost behaviour it produces.
2. THE Landing SHALL show, for both demo apps, the share of errors that say what to do next and the reading ease, before and after.
