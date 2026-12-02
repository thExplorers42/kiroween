---
inclusion: manual
---

# Scam facts policy

Load this with `#scam-facts` (or `/scam-facts`) when writing or editing `src/data/awareness.ts`, `src/data/resources.ts`, or any Clone Report or Check a match copy that contains a number.

## Rules

1. Every number shown to the user (losses, report counts, percentages, ages) must have a `source` object with `url`, `publisher`, `title`, `year`, and `checked` (ISO date the URL was last read).
2. The figure must appear on the cited page as stated. Round only in the direction the source rounds ("over $1 billion" is fine if the source says $1.14 billion). Do not combine figures from two sources into one number.
3. Prefer primary sources: FTC Consumer Sentinel / Data Spotlight, FBI IC3 annual report, UK Action Fraud / Report Fraud, Australian Scamwatch / ACCC Targeting Scams report, Canadian Anti-Fraud Centre, India I4C / MHA releases.
4. If a figure cannot be verified with the fetch MCP, leave it out. Advice and red flags do not need numbers to be useful.
5. Show the year next to the number in the UI ("in 2024, per the FTC"). Stats age fast.
6. Reporting links must be the official site. Check each resolves before release:
   - US: https://reportfraud.ftc.gov and https://www.ic3.gov
   - UK: Report Fraud (formerly Action Fraud), https://www.actionfraud.police.uk (check for the current Report Fraud URL)
   - India: https://cybercrime.gov.in and helpline 1930
   - Australia: https://www.scamwatch.gov.au
   - Canada: https://antifraudcentre-centreantifraude.ca
7. Phrase advice so it stays true without a number. "Scammers often ask to move to another app quickly" needs no statistic.

## Shape

```ts
interface VerifiedStat {
  id: string;
  text: string;          // "Americans reported losing over $X to romance scams in 2024."
  value: string;         // "$X"
  source: { url: string; publisher: string; title: string; year: number; checked: string };
}
```
