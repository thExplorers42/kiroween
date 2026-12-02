# Requirements Document

## Introduction

The landing page explains Familiar to a developer in 30 seconds and lets them try the ghost on an error of their own.

## Requirements

### Requirement 1: The fold
<!-- familiar: anchor="#hero" title="A spec, folded into a guide" say="This page is a requirements.md folding itself into me. That is the whole idea: your specs already say how the app works, so I read them and teach it." -->

**User Story:** As a developer, I want to see the idea in one moment, so that I know in seconds whether this is for me.

#### Acceptance Criteria

1. WHEN the page loads, THE Landing SHALL fold a printed requirements page into the paper ghost and show one rewritten error.
   - Hint: Press "Fold it again" to replay it. With reduced motion on, you see the finished fold straight away.

### Requirement 2: Try it on your own error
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

### Requirement 3: The numbers
<!-- familiar: anchor="#numbers" title="Same errors, measured" -->

**User Story:** As a developer, I want evidence that the rewrites help, so that I am not taking the ghost's word for it.

#### Acceptance Criteria

1. THE Landing SHALL show, for each demo app, the share of errors that say what to do next, the share that lead with a code, and the average reading ease, before and after.

### Requirement 4: How it compiles
<!-- familiar: anchor="#how" title="The spec is the tour" -->

**User Story:** As a Kiro user, I want to see which part of my .kiro folder becomes which ghost behaviour, so that I know what to write.

#### Acceptance Criteria

1. THE Landing SHALL map each Kiro source (requirement anchors, user stories, EARS criteria with Fix lines, tasks, bugfix specs, steering, glossary) to the ghost behaviour it produces.

### Requirement 5: Install
<!-- familiar: anchor="#install" title="Install" say="Three commands and two lines of HTML. The ghost you are talking to was installed exactly like this." -->

**User Story:** As a developer, I want a short copyable install, so that I can try it on my own app in a minute.

#### Acceptance Criteria

1. THE Landing SHALL show the install commands and the two-line embed with a copy button.
   - Hint: The copy button copies the commands and the embed. Then run familiar build again whenever a spec changes, or let the Kiro hook do it.
