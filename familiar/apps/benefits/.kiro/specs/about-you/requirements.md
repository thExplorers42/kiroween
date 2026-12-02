# Requirements Document

## Introduction

The first part of the claim identifies the claimant and routes them. Two questions here decide which parts of the form they see: whether they have reached State Pension age, and whether they get Universal Credit. Working-age claimants on Universal Credit get help with rent through Universal Credit, so for them this form becomes a Council Tax Reduction claim only.

## Requirements

### Requirement 1: Personal details
<!-- familiar: anchor="#s-about" title="Who you are" say="Name, date of birth and National Insurance number. Use the name on your bank account, or the money goes on a little holiday." -->

**User Story:** As a claimant, I want to give my name, date of birth and National Insurance number, so that the council can match my claim to DWP and HMRC records without asking me again.

#### Acceptance Criteria

1. WHEN the claimant opens the form, THE Form SHALL show the personal details section first with full name, date of birth and National Insurance number fields.
   - Hint: Use the name on your bank account, so payments are not held up.
2. IF the full name field is empty on submit, THEN THE Form SHALL show the error "E1001: Mandatory field not populated".
   - Fix: Type your full name, as it appears on your bank account.
   - Field: #full-name
8. IF the full name is a single word, THEN THE Form SHALL show the error "E1002: Surname token absent".
   - Fix: Type your first name and your last name, like Ana Reed.
   - Field: #full-name
3. IF the National Insurance number does not match two letters, six digits and a final letter A to D once spaces are removed, THEN THE Form SHALL show the error "HB-VAL-0113: NINO fails checksum mask".
   - Fix: Type it as two letters, six numbers, then A, B, C or D, like QQ 12 34 56 C. It is on your payslip or P60.
   - Field: #nino
4. IF any part of the date of birth is missing, not a number, or the month is not 1 to 12, THEN THE Form SHALL show the error "DOB-01: Malformed date tuple".
   - Fix: Use numbers for the day, month and full year, like 07 03 1988.
   - Field: #dob-day
7. IF the date of birth is made of numbers but that day does not exist in that month, THEN THE Form SHALL show the error "DOB-03: Calendar date does not exist".
   - Fix: Check the day exists in that month. February has 28 days, or 29 in a leap year.
   - Field: #dob-day
5. IF the date of birth gives an age under 16, THEN THE Form SHALL show the error "DOB-02: Value outside permitted claimant range".
   - Fix: Enter your own date of birth, not your child's. You must be 16 or over to claim.
   - Field: #dob-year
6. WHEN the claimant types a National Insurance number, THE Form SHALL accept upper or lower case letters and any spacing.
   - Hint: Spaces and lower case letters are fine. The form tidies them up.

### Requirement 2: Pension age and Universal Credit check
<!-- familiar: anchor="#s-eligibility" title="The two questions that change the form" say="These two answers decide which pages you see. Get them right and I'll hide everything that doesn't apply to you." -->

**User Story:** As a claimant, I want to find out early if I am claiming in the wrong place, so that I do not fill in pages for nothing.

#### Acceptance Criteria

1. WHEN the claimant answers whether they have reached State Pension age, THE Form SHALL show the Universal Credit question only to working-age claimants.
   - Hint: Answer about yourself. If you have a partner, the older of you decides which rules apply.
2. IF a working-age claimant says they or their partner get Universal Credit, THEN THE Form SHALL show the message "HB-ELIG-07: UC housing element supersedes HB claim (route: CTR only)".
   - Fix: Ask for help with rent in your Universal Credit journal instead. You can still finish this form to get money off your council tax.
   - Field: #uc-yes
3. WHEN a working-age claimant gets Universal Credit, THE Form SHALL hide the rent questions and label the claim "Council Tax Reduction only".
   - Hint: Universal Credit pays rent help for working-age people, so the rent questions disappear.
4. IF the claimant has not answered the State Pension age question on submit, THEN THE Form SHALL show the error "ELG-00: Routing attribute null".
   - Fix: Choose Yes or No for whether you have reached State Pension age.
   - Field: #spa-no
