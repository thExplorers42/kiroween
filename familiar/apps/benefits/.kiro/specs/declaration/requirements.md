# Requirements Document

## Introduction

The last part collects evidence and the claimant's declaration, then submits the claim and tells the claimant what happens next.

## Requirements

### Requirement 1: Evidence
<!-- familiar: anchor="#s-evidence" title="Proof the council needs" tour="off" -->

**User Story:** As a claimant, I want to upload photos of my documents from my phone, so that I do not have to post anything.

#### Acceptance Criteria

1. WHEN the claimant reaches the evidence step, THE Form SHALL list the documents needed based on earlier answers and allow uploading them.
   - Hint: Clear phone photos are fine. You can also send documents within one calendar month of claiming.
2. IF an uploaded file is not a PDF, JPG or PNG, THEN THE Form SHALL show the error "UPL-415: Unsupported media type".
   - Fix: Upload a PDF, JPG or PNG. A phone photo of the document works.
   - Field: #evidence
3. IF an uploaded file is larger than 10 MB, THEN THE Form SHALL show the error "UPL-413: Payload exceeds limit".
   - Fix: Upload a file under 10 MB. Take the photo again at a lower resolution, or upload one page at a time.
   - Field: #evidence

### Requirement 2: Declaration and submit
<!-- familiar: anchor="#s-declare" title="Sign and send" say="Tick the declaration and send. You'll get a reference number. Write it down; I used carbon paper." -->

**User Story:** As a claimant, I want to check my answers and get a reference number, so that I can prove I claimed on this date.

#### Acceptance Criteria

1. IF the declaration box is not ticked on submit, THEN THE Form SHALL show the error "DEC-00: Declaration not affirmed".
   - Fix: Tick the box to confirm your answers are true. The claim cannot be sent without it.
   - Field: #declare
2. WHEN the claim has errors on submit, THE Form SHALL show an error summary at the top that links to each field.
   - Hint: The red box at the top lists every problem. Each one links straight to the field.
3. WHEN the claim submits successfully, THE Form SHALL show a reference number and what happens next.
