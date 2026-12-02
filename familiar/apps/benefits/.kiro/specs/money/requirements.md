# Requirements Document

## Introduction

The council needs the claimant's income and savings to work out an award. This spec keeps the money questions short and explains the savings limit before the claimant types a figure.

## Requirements

### Requirement 1: Income from work
<!-- familiar: anchor="#s-money" title="Money coming in" tour="off" -->

**User Story:** As a claimant, I want to tell the council what I earn in the same terms as my payslip, so that I do not have to do sums.

#### Acceptance Criteria

1. WHEN the claimant reaches the money section, THE Form SHALL ask whether they or their partner work, which benefits they get, and how much they have in savings.
   - Hint: Use your payslip. The council wants pay before tax and National Insurance.
2. IF the claimant has not said whether they work, THEN THE Form SHALL show the error "INC-00: Employment status indeterminate".
   - Fix: Choose Yes or No for whether you or your partner do paid work.
   - Field: #work-no

### Requirement 2: Employment details
<!-- familiar: anchor="#s-employment" title="Your job" tour="off" when="you said you or your partner work" -->

**User Story:** As a working claimant, I want to enter my pay and how often I get it, so that the council can average it fairly.

#### Acceptance Criteria

1. WHEN the claimant says they work, THE Form SHALL reveal employer name, gross pay and pay frequency.
2. IF gross pay is empty for a claimant who works, THEN THE Form SHALL show the error "INC-02: Earnings figure absent for declared employment".
   - Fix: Enter your pay before tax and deductions, from your latest payslip.
   - Field: #gross-pay

### Requirement 3: Savings
<!-- familiar: anchor="#s-capital" title="Savings" say="Over £16,000 in savings means no Housing Benefit, so I'm telling you now, not after twenty minutes. Your home doesn't count." -->

**User Story:** As a claimant with some savings, I want to see the savings limit before I answer, so that I do not feel tricked.

#### Acceptance Criteria

1. WHEN the claimant reaches the savings question, THE Form SHALL explain that savings over £16,000 mean no Housing Benefit, and that their home does not count.
   - Hint: Count bank accounts, ISAs, shares and premium bonds for you and your partner. Do not count the home you live in.
2. IF savings are above £16,000, THEN THE Form SHALL show the error "CAP-16K: Capital exceeds upper limit (Reg 43)".
   - Fix: Check the figure is your total savings, not yearly income. Over £16,000 in savings means you cannot get Housing Benefit.
   - Field: #savings
3. IF the savings field is empty, THEN THE Form SHALL show the error "CAP-00: Capital value null".
   - Fix: Type your total savings in pounds. Type 0 if you have none.
   - Field: #savings
