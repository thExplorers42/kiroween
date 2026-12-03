# Requirements Document

## Introduction

She talks to the lantern in English, Hindi in Devanagari, Hinglish in Latin script or Spanish. Before any AI model is called, and when no model is configured at all, a pure parser decides what she wants. The safety cases (a call for help, a scam, a question about doubling a dose) never depend on a model, and the common requests (call, music, directions, the next medicine, her messages) work offline.

This spec covers the parser, `lib/intent.ts`, and its tests. The chat route and the device call the parser in a later task.

## Glossary

- **Parser**: `parseIntent(lang, text, memory)` in `lib/intent.ts`.
- **Intent**: one of `help`, `trick`, `dose_question`, `took_it`, `fine`, `call`, `music`, `directions`, `next_dose`, `treats`, `who`, `none`.
- **Memory**: what the family wrote about her: people, places, notes (`lib/types.ts`).
- **Person**, **Place**: entries of Memory.
- **Query**: a short search phrase made from her words with the command words removed.

## Requirements

### Requirement 1: Safety first

**User Story:** As an elder, I want a call for help or a scam to be recognised whatever else I say, so that nothing depends on a model being online.

#### Acceptance Criteria

1. WHEN her words satisfy `saysHelp` from `lib/i18n.ts`, THE Parser SHALL return `help`, even if the words also ask for a call or a song.
2. WHEN `checkMessage(text).verdict` from `lib/guard.ts` is `trick`, THE Parser SHALL return `trick`, unless Requirement 1.1 applies.
3. THE Parser SHALL NOT call any model, network, clock or store.

### Requirement 2: Dose questions never become "I took it"

**User Story:** As an elder, I want the spirit to treat "can I take two?" as a question, so that no dose is recorded and nobody tells me to double.

#### Acceptance Criteria

1. WHEN her words ask about taking two, a double or an extra dose, taking a dose again, skipping, missing or stopping a medicine, in any of the four languages, THE Parser SHALL return `dose_question`.
2. WHEN her words hold both a dose question and "I took it" words, THE Parser SHALL return `dose_question`.
3. WHEN her words state that she already took two ("tomé dos", "दो गोली ले ली"), THE Parser SHALL NOT return `dose_question` because of the number.
4. THE Parser SHALL NOT answer a dose question. The route answers it with the fixed safe line.

### Requirement 3: Took it and fine

**User Story:** As an elder, I want "I took it" and "I'm fine" understood, and "I haven't taken it" never counted as a dose.

#### Acceptance Criteria

1. WHEN `saysTookIt(lang, text)` is true and no higher intent applies, THE Parser SHALL return `took_it`.
2. WHEN her words hold a negation or "forgot" in the same clause ("I haven't taken it"), THE Parser SHALL NOT return `took_it`.
3. WHEN `saysFine(lang, text)` is true and no higher intent applies, THE Parser SHALL return `fine`.

### Requirement 4: Calling a person

**User Story:** As an elder, I want to say who to call in my own words, so that the phone opens the dialer for them.

#### Acceptance Criteria

1. WHEN her words ask to call, phone or talk to someone ("call Ravi", "beta ko phone lagao", "बेटे को फ़ोन करो", "llama a mi hija"), THE Parser SHALL return `call` with the matching Person and a Query.
2. WHEN no Person matches, THE Parser SHALL return `call` with `person` null and the Query holding the name she said.
3. THE Parser SHALL match a Person by name, ignoring case, accents and script ("रवि" matches "Ravi"), or by relation word in any of the four languages.
4. WHEN a name and a relation word both match different people, THE Parser SHALL prefer the name.
5. WHEN she says "doctor", "डॉक्टर" or "médico", THE Parser SHALL match a Person whose relation is doctor.

### Requirement 5: Music

**User Story:** As an elder, I want to ask for a song or a prayer by name, so that the right video opens.

#### Acceptance Criteria

1. WHEN her words ask to play, put on or listen to music, a song, a bhajan, a chalisa or similar, THE Parser SHALL return `music` with a Query.
2. THE Query SHALL be her words with the command and filler words removed ("put on bhajans" gives "bhajans", "pon música de Pedro Infante" gives "música de Pedro Infante").
3. WHEN her words ask for her messages, THE Parser SHALL NOT return `music`.

### Requirement 6: Directions

**User Story:** As an elder, I want to ask the way to a place the family saved, so that the map opens.

#### Acceptance Criteria

1. WHEN her words ask the way, route or how to get somewhere, THE Parser SHALL return `directions` with the matching Place or null, and a Query.
2. THE Parser SHALL match a Place by name or by alias class: temple, church, doctor or clinic, market, park, in all four languages.
3. WHEN no Place matches, THE Parser SHALL return `directions` with `place` null.

### Requirement 7: Next dose, treats, who

**User Story:** As an elder, I want to ask about my medicine, my messages and who the spirit is.

#### Acceptance Criteria

1. WHEN her words ask when or which medicine or tablet is next, THE Parser SHALL return `next_dose`.
2. WHEN her words ask to hear or check her messages, notes or treats, THE Parser SHALL return `treats`.
3. WHEN her words ask who or what the spirit is, THE Parser SHALL return `who`.
4. WHEN nothing matches, THE Parser SHALL return `none`.

### Requirement 8: Priority

**User Story:** As a maintainer, I want one fixed order, so that conflicts are predictable.

#### Acceptance Criteria

1. WHEN several intents match, THE Parser SHALL choose in this order: help, trick, dose_question, took_it, fine, call, music, directions, next_dose, treats, who, none.

### Requirement 9: Robust input

**User Story:** As a maintainer, I want the parser never to throw.

#### Acceptance Criteria

1. WHEN the text is empty, not a string, or Memory is missing lists, THE Parser SHALL return `none` or ignore the missing lists, and SHALL NOT throw.
2. THE Parser SHALL accept Devanagari with or without the nukta and chandrabindu.
