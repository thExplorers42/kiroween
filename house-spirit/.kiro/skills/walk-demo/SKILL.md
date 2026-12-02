---
name: walk-demo
description: Walk the deployed House Spirit demo end to end with the Playwright MCP server (both sides, all four languages, the dose, message, quiet-house and knock flows) and report what broke. Use before a deploy is called done, or when asked to QA, smoke test or walk the demo.
---

# Walk the demo

Production URL: https://kiroween-house-spirit.vercel.app (override with the argument, e.g. `/walk-demo https://preview-url`).

## Step 1: Fresh demo house
POST `/api/demo` with `{"tz":"Asia/Kolkata"}` via the browser's fetch (browser_evaluate) and note the code. Never reuse a real household.

## Step 2: Kitchen machine at 390x844
Open `/home/<code>`. Tap "Wake the spirit". Check: the greeting caption appears within 5 seconds; the LCD shows a time and `MSG 1`; the big button reads "I took it" because a dose is due; no element overflows horizontally (`document.documentElement.scrollWidth <= 390`). Tap the big button; the caption confirms the medicine. Tap Messages; the caption shows Priya's message. Tune each station (हिन्दी, Español, Polski, English) and confirm the caption changes language.

## Step 3: Family dashboard at 390x844 and 1280x800
Open `/family/<code>`. Check: the status hero, today's medicines (the due dose now shows taken), last voice heard, the hour strip, the message now shows "Played". Press "Skip ahead" in the demo banner; the hero turns to an alert and names the quiet house.

## Step 4: Knock
On the dashboard press Knock. Within 20 seconds the machine's big button reads "I am fine". Tap it. The dashboard shows the reply time.

## Step 5: Report
List each step as PASS or FAIL with the console errors (browser_console_messages, level error) and a screenshot for each FAIL. Do not change code.
