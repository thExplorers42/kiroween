# Design Document

## Overview

`lib/intent.ts` is a pure module. Text goes in, one Intent comes out. The chat route runs it first. Help, trick and dose questions are answered with fixed lines and never reach a model. The offline intents are answered from Memory and the household data. Only `none` may go on to the model, and when there is no model the canned fallback line answers.

## Priority order

help, trick, dose_question, took_it, fine, call, music, directions, next_dose, treats, who, none.

The order puts safety first. A dose question sits above took_it so "can I take two, I forgot" never records a dose. Call sits above music so "call Ravi and play bhajans" calls. Music sits above treats only after a guard: any mention of messages, notes or treats removes the music reading, so "play my messages" is `treats`.

## From her words to the response

```mermaid
flowchart TD
    A[Her words] --> B[parseIntent]
    B --> C{saysHelp?}
    C -- yes --> H[help: raise help alert, say stay calm, offer to call family]
    C -- no --> D{checkMessage is trick?}
    D -- yes --> T[trick: flare, say do not share, offer Call family]
    D -- no --> E{asks about two, double, skip?}
    E -- yes --> Q[dose_question: fixed line, ask doctor or family, no dose recorded]
    E -- no --> F{saysTookIt?}
    F -- yes --> K[took_it: record dose_taken]
    F -- no --> G{saysFine?}
    G -- yes --> I[fine: warm reply]
    G -- no --> J{call, music, directions words?}
    J -- call --> CA[call: person or ask who, ask her yes, open dialer]
    J -- music --> MU[music: ask her yes, open YouTube search with query]
    J -- directions --> DI[directions: ask her yes, open maps with place or query]
    J -- no --> L{next dose, treats, who?}
    L -- yes --> R[answer from the day's data, the messages or the persona line]
    L -- no --> N[none: model if configured, else canned fallback]
```

Opening a dialer, YouTube or maps always follows her spoken or tapped yes. The parser only names the intent.

## Normalising

Lowercase, decompose, drop Latin accents, drop the Devanagari nukta, turn chandrabindu into anusvara, turn punctuation into spaces and collapse spaces. Patterns are written against that form. Latin patterns use `\b`. Devanagari patterns use a leading letter edge only, because suffixes vary. `saysHelp`, `saysTookIt`, `saysFine` and `checkMessage` receive the original text, since they normalise on their own.

## Matching people

1. Split her words into tokens. Give each token a phonetic key: Devanagari is transliterated to Latin (with schwa dropped at the end of a word), then both scripts fold the same way (`aa` to `a`, `ee` to `i`, `w` to `v`, `f` to `p`, `h` after a consonant removed, repeats collapsed).
2. A name token matches when the plain normalised forms are equal (two letters or more), or the keys are equal and at least three letters long. Titles such as Dr, Mr, Shri and Ji are skipped.
3. Score each Person by name tokens matched. The best score above zero wins, and the first listed wins a tie.
4. Otherwise find relation words in her words (son, beta, बेटा, बेटे, hijo, and so on, mapped to one class each) and return the first Person whose relation maps to the same class. "doctor", "डॉक्टर" and "médico" map to the class doctor.
5. A name always beats a relation word, so "beta, call Ravi" calls Ravi.

## Matching places

1. Name tokens (generic words such as temple, church, clinic, park, de, la skipped) matched by key, scored as for people.
2. Otherwise alias classes found in her words (temple, mandir, मंदिर, templo; church, iglesia, चर्च; doctor, clinic, क्लिनिक, clínica, médico; market, bazaar, बाज़ार, mercado; park, पार्क, parque). Return the first Place whose own name falls in the same class. For doctor the name may contain "Dr", "clinic", "hospital" or "doctor".
3. No match returns null. The Query still carries what she said.

## Queries

The Query is her original tokens, minus the command and filler words of her language for that intent. Music keeps nouns and linking words ("music of", "de"). If the Query would be empty for directions and a Place matched, it is the Place name.

## Error handling

- Non-string text and missing Memory lists are treated as empty. The parser never throws.
- Regular expressions have no nested quantifiers, so there is no backtracking blow-up on long input. Text over 2,000 characters is cut before parsing.
- A wrong guess is bounded by consent: calls, music and maps open only after her yes, and `dose_question` and `help` have fixed safe lines.
- Logs never carry her words.

## Testing strategy

`tests/intent.test.ts` with `node:test`, run by `npm test`. Test names start with the requirement number. At least 45 cases across English, Hindi, Hinglish and Spanish: each intent in each language that can say it, priority conflicts, people by name, relation and other script, unknown person, music queries, place aliases, ordinary chat, and robustness (empty, non-string, empty Memory).
