---
name: add-language-station
description: Add a new language to a multilingual voice companion for older adults, with a culturally grounded persona, every string translated, safety keywords, voice fallback and tests. Use when asked to add or support a new language, locale or station.
---

# Add a language station

A "station" is a language plus a companion persona from that culture's folklore. Adding one is more than translating strings.

## Step 1: Research the persona (cite sources)
Find a household or guardian figure from the language's folklore. Record two or three concrete, gentle details the persona can joke about (what it is offered, where it lives, what small mischief it does). Note any religious sensitivity: never voice a deity or a figure in active worship; use a humble "guardian" framing instead. Put the sources in the project's research notes.

## Step 2: Persona and voice
Add the persona to the spirits file: station label in its own script, a frequency for the dial, name, one-line lore, BCP-47 tag for the browser voice fallback, a TTS voice, TTS instructions (slow, warm), and a persona prompt in the language itself with the register rules (formal address where the culture expects it).

## Step 3: Every string
Add the language to the dictionary type so a missing key is a compile error. Translate every key, including spoken templates and relation words with the right possessive and case. Keep sentences short.

## Step 4: Safety words
Extend the "I took it" and "help" keyword patterns with native script and common romanised spellings. Add a negation guard ("I did not take it").

## Step 5: Steering and tests
Add `.kiro/steering/lang-<code>.md` (fileMatch on the i18n and spirits files) with register, taboos and the persona's folklore. Extend the parity test: every key present, placeholders preserved, keywords detected, negatives not detected. Run the tests.

## Step 6: Native review
Flag the new strings for review by a native speaker before release. Say so in the summary.
