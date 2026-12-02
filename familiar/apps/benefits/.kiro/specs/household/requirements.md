# Requirements Document

## Introduction

The council assesses the claimant together with their partner, and expects other adults in the home to contribute towards rent. This spec covers who lives with the claimant. Two follow-up sections only appear when they apply: partner details, and non-dependants.

## Requirements

### Requirement 1: Who lives with you
<!-- familiar: anchor="#s-household" title="Who lives with you" say="Tell me who's at home. A partner, children, and any grown-ups who aren't your partner. I'll ask more only if I need to." -->

**User Story:** As a claimant, I want to say who lives in my home in a few taps, so that the council works out the right amount without a long interview.

#### Acceptance Criteria

1. WHEN the claimant reaches the household section, THE Form SHALL ask whether they live with a partner, how many children live with them, and whether any other adults live with them.
   - Hint: A partner means someone you live with as a couple, married or not.
2. IF the number of children is not a whole number from 0 to 15, THEN THE Form SHALL show the error "HH-CNT-3: Dependant count out of bounds".
   - Fix: Type how many children under 16 live with you, as a number from 0 to 15.
   - Field: #children

### Requirement 2: Partner details
<!-- familiar: anchor="#s-partner" title="Your partner" tour="off" when="you said you live with a partner" -->

**User Story:** As a claimant with a partner, I want to add my partner's details once, so that we make one joint claim.

#### Acceptance Criteria

1. WHEN the claimant answers Yes to living with a partner, THE Form SHALL reveal the partner details section.
2. IF the partner's National Insurance number is the same as the claimant's, THEN THE Form SHALL show the error "HB-VAL-0119: Duplicate NINO in claim unit".
   - Fix: Enter your partner's own National Insurance number, not yours.
   - Field: #partner-nino
3. IF the partner's National Insurance number is not in the right format, THEN THE Form SHALL show the error "HB-VAL-0113P: Partner NINO fails checksum mask".
   - Fix: Type your partner's number as two letters, six numbers, then A, B, C or D.
   - Field: #partner-nino

### Requirement 3: Non-dependants
<!-- familiar: anchor="#s-nondeps" title="Other adults at home" tour="off" when="you said other adults live with you" -->

**User Story:** As a claimant who lives with a grown-up child or a lodger-like relative, I want to know why the council asks about them, so that I answer honestly without worrying.

#### Acceptance Criteria

1. WHEN the claimant says other adults live with them, THE Form SHALL reveal the non-dependants section with a name, age and weekly income band for each adult.
   - Hint: A non-dependant is an adult who is not your partner, like a grown-up child or a parent. Their income may reduce your award a little.
2. IF a non-dependant has no weekly income band chosen, THEN THE Form SHALL show the error "HB-VAL-0221: ND income band unresolved".
   - Fix: Choose roughly how much this person earns before tax each week. A best guess is fine.
   - Field: #nd-income-1
3. IF a non-dependant's age is under 18, THEN THE Form SHALL show the error "HB-VAL-0224: ND age below threshold".
   - Fix: Only add adults aged 18 or over here. Count younger people as children above.
   - Field: #nd-age-1
