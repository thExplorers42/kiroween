# Requirements Document

## Introduction

This spec covers the claimant's address and what they pay to live there. The address must be inside Hollowmere. Rent questions only apply to people who pay rent and are not routed to Universal Credit.

## Requirements

### Requirement 1: Your address
<!-- familiar: anchor="#s-home" title="Where you live" say="Type your postcode and press Find address. Hollowmere ones start with HM. Then tell me how you live there." -->

**User Story:** As a claimant, I want to find my address from my postcode, so that I do not have to type it out and get it slightly wrong.

#### Acceptance Criteria

1. WHEN the claimant enters a postcode and selects Find address, THE Form SHALL list matching Hollowmere addresses to choose from.
   - Hint: Hollowmere postcodes start with HM, like HM1 4QT.
2. IF the postcode is not a valid UK postcode format, THEN THE Form SHALL show the error "PC-01: Postcode failed BS7666 validation".
   - Fix: Enter your full postcode with the space, like HM1 4QT. Lower-case letters are fine. Hollowmere postcodes start with HM.
   - Field: #postcode
3. IF no address has been chosen on submit, THEN THE Form SHALL show the error "ADR-02: UPRN not bound to claim".
   - Fix: Select Find address, then pick your home from the list.
   - Field: #address-select
4. WHEN the claimant says how they live in their home, THE Form SHALL offer: renting from a private landlord, housing association, council, lodging, or owning the home.

### Requirement 2: Rent
<!-- familiar: anchor="#s-rent" title="Your rent" say="Copy your rent exactly as your tenancy agreement shows it. I'll do the weekly sums, I always did." when="you rent your home and do not get Universal Credit" -->

**User Story:** As a tenant, I want to enter my rent the way my tenancy agreement shows it, so that I do not have to convert monthly rent to weekly myself.

#### Acceptance Criteria

1. WHEN the claimant rents their home and is not on the Universal Credit route, THE Form SHALL reveal the rent section.
2. IF a rent amount is entered without choosing how often it is paid, THEN THE Form SHALL show the error "RNT-04: Periodicity mismatch".
   - Fix: Choose how often you pay this rent, for example every month.
   - Field: #rent-freq
3. IF the rent amount is empty or not a positive amount of money, THEN THE Form SHALL show the error "RNT-01: Gross liability not numeric".
   - Fix: Type your rent as a number of pounds, like 725 or £725.50. Leave out words like "pcm" and choose how often you pay below.
   - Field: #rent-amount
4. IF the service charge amount is larger than the rent, THEN THE Form SHALL show the error "RNT-09: Service charge exceeds gross rent".
   - Fix: Make the service charge smaller than your total rent. It is only the part for heating, meals or cleaning.
   - Field: #service-amount
5. IF the tenancy start date is in the future, THEN THE Form SHALL show the error "TEN-11: Liability start date post-dates claim".
   - Fix: Enter the date your tenancy started. If you have not moved in yet, wait and claim from the day you move in.
   - Field: #tenancy-start
6. WHEN the claimant pays service charges, THE Form SHALL ask for the service charge amount separately.
   - Hint: Service charges are things like heating or meals included in your rent. The council takes them off to work out your eligible rent.
