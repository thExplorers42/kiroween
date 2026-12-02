# Implementation Plan

- [x] 1. Build the personal details section
  - Full name, date of birth as three inputs, National Insurance number with a format hint
  - _Requirements: 1.1, 1.6_
- [x] 2. Add validation for name, NINO and date of birth with the exact error strings from the spec
  - _Requirements: 1.2, 1.3, 1.4, 1.5, 1.7_
- [x] 3. Build the pension age and Universal Credit routing questions
  - Show the Universal Credit question only to working-age claimants
  - _Requirements: 2.1, 2.4_
- [x] 4. Switch to Council Tax Reduction only when a working-age claimant gets Universal Credit
  - Show the HB-ELIG-07 routing message and hide the rent section
  - _Requirements: 2.2, 2.3_
- [ ] 5. Pre-fill name and NINO from a GOV.UK One Login account
  - _Requirements: 1.1_
