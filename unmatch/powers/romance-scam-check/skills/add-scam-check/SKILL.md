---
name: add-scam-check
description: Add an on-device "Check a match" feature to a dating or messaging app, so users can paste a conversation and see romance-scam red flags (love-bombing, moving off-platform, crypto or investment talk, emergencies, gift cards, money asks) with reporting links.
---
# Add a "Check a match" feature

## Step 1: Copy the engine
Copy `lib/redflags.mjs` from this power into the app (for TypeScript apps, the typed source is `src/lib/redflags.ts` in github.com/thExplorers42/unmatch). It exports `FLAGS`, `analyse(text)`, `SCAM_EXAMPLE` and `NORMAL_EXAMPLE`. It has no dependencies and makes no network calls.

## Step 2: Build the screen
1. A text area for pasted messages, a primary "Check messages" button, and buttons to load `SCAM_EXAMPLE` and `NORMAL_EXAMPLE`.
2. A visible notice: the text is analysed on this device and nothing is sent.
3. Results after the user presses Check:
   - Risk card from `analysis.level`: "High risk", "Some warning signs" or "No common warning signs", with one calm sentence. Never say the person is a scammer or is safe.
   - The pasted text with each hit wrapped in `<mark>` (use `analysis.hits` start and end offsets), coloured by the flag's weight.
   - One card per flagged category from `analysis.byFlag`, showing the name, matched phrases, `why` and `todo`.
4. Reporting links for the user's country. Verified links (December 2026): FTC reportfraud.ftc.gov and FBI ic3.gov (US), Report Fraud reportfraud.police.uk, 0300 123 2040 (UK, replaced Action Fraud), cybercrime.gov.in and helpline 1930 (India), scamwatch.gov.au (Australia), reportcyberandfraud.canada.ca, 1-888-495-8501 (Canada). Add a line: if you sent money, call your bank now.

## Step 3: Optional AI second opinion
Only on an explicit button press. Redact emails, phone numbers, URLs, long digit runs and @handles before sending. Keep the on-device result as the baseline, and label model findings "Found by AI".

## Step 4: Verify
- Run `check_messages` from this power's MCP server on `SCAM_EXAMPLE`: it must return level `high`.
- Run it on `NORMAL_EXAMPLE`: it must return level `low`.
- Check the screen at 390px wide, with keyboard only and with a screen reader label on each mark.
