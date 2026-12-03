# Requirements Document

## Introduction

A message that scares her can reach her by text, by WhatsApp, or by a voice on the phone. Trick-check lets her hand that message to the lantern and get a plain verdict: **trick**, **careful** or **safe**. She can paste the text, share it to the app, or read or say it aloud. The lantern flares for under a second at a trick, then calms and tells her what to do. The family sees only "1 trick turned away" and the kind of trick, never the message.

This spec covers the whole feature. The first build covers the pure guard (`lib/guard.ts`) and its tests. Routes, device screens and the dashboard line come in later tasks.

The guard is deterministic and works with no AI key, no database and no network. It judges the text on the device or in a route and keeps nothing.

## Glossary

- **Guard**: the pure function `checkMessage(text)` in `lib/guard.ts`.
- **Verdict**: `trick`, `careful` or `safe`.
- **Kind**: why a message is a trick: `asks_code`, `bank_kyc`, `prize`, `family_emergency`, `remote_access`, `payment`, `impersonation`, `link`, `other`.
- **Signal**: one clue found in the text: `asks_code`, `contains_code`, `urgency`, `threat`, `money`, `link`, `prize`, `bank`, `authority`, `new_number`, `remote_app`, `secrecy`, `delivery`.
- **Code**: an OTP, PIN, CVV, password, passcode or verification code.
- **Elder**: the person using the lantern. **Family**: the people who set it up.
- **Trick event**: the one event stored when a check finishes (`trick_checked`).

## Requirements

### Requirement 1: Never hand over a code

**User Story:** As an elder, I want the lantern to stop me from sharing a code with a stranger, so that nobody empties my account.

#### Acceptance Criteria

1. WHEN the text asks the reader to share, tell, send, give, read out or forward a code, THE Guard SHALL return verdict `trick` and kind `asks_code`.
2. WHEN the text is the elder's own account of being asked for a code (for example "someone called and asked for my OTP"), THE Guard SHALL return verdict `trick` and kind `asks_code`. (Rule 9 covers the same case from her voice.)
3. WHEN a phrase tells the reader not to share a code ("do not share", "never share", "no lo comparta", "share na karein", "साझा न करें") or says the bank never asks for one, THE Guard SHALL ignore that phrase when it looks for a request.
4. WHEN the text is about a shared household password such as the wifi password, THE Guard SHALL NOT treat it as a request for a code.
5. WHERE the text is English, Hindi in Devanagari, Hinglish in Latin script or Spanish, THE Guard SHALL apply the rule.

### Requirement 2: Remote-control apps

**User Story:** As an elder, I want the lantern to refuse requests to install a remote-control app, so that a stranger cannot take over my phone.

#### Acceptance Criteria

1. WHEN the text names AnyDesk, TeamViewer, QuickSupport, RustDesk or a similar remote-control app, in Latin or Devanagari, THE Guard SHALL return verdict `trick` and kind `remote_access`.

### Requirement 3: Bank, KYC and blocked accounts

**User Story:** As an elder, I want fake bank warnings unmasked, so that I do not click or call the number in them.

#### Acceptance Criteria

1. WHEN the text mentions a bank, KYC or an account and also contains a link, asks for a code, shows urgency or makes a threat (including "account blocked" or "KYC band ho jayega"), THE Guard SHALL return verdict `trick` and kind `bank_kyc`.
2. WHEN the text mentions a bank and money but has no link, no request for a code, no urgency and no threat (for example a balance or debit alert), THE Guard SHALL return verdict `safe`.

### Requirement 4: Prizes and lotteries

**User Story:** As an elder, I want fake prize messages unmasked, so that I do not pay a fee to win something that does not exist.

#### Acceptance Criteria

1. WHEN the text mentions a prize, lottery, KBC, jackpot or lucky draw and also mentions money or a fee, contains a link or asks for a code, THE Guard SHALL return verdict `trick` and kind `prize`.
2. WHEN the text mentions a prize and nothing else suspicious, THE Guard SHALL return verdict `careful`.

### Requirement 5: Family emergency

**User Story:** As an elder, I want a "your grandson needs money" message unmasked, so that I call the family before I send anything.

#### Acceptance Criteria

1. WHEN the text says it is a new number, or says "it's me" or "abuela soy yo" as a grandchild or son, and also asks for or mentions money, THE Guard SHALL return verdict `trick` and kind `family_emergency`.
2. WHEN the text mentions an accident, arrest, bail, jail or hospital and also mentions money, THE Guard SHALL return verdict `trick` and kind `family_emergency`.
3. WHEN a family member writes "it's me" with no money, THE Guard SHALL NOT return `trick`.

### Requirement 6: Police, courts and government offices

**User Story:** As an elder, I want threats from "the police" or "Social Security" unmasked, so that fear does not make me pay.

#### Acceptance Criteria

1. WHEN the text names police, CBI, customs, a court, "digital arrest", the IRS, Social Security, Medicare or a similar office and also contains a threat or mentions money, THE Guard SHALL return verdict `trick` and kind `impersonation`.

### Requirement 7: A real one-time-code message is not a trick

**User Story:** As an elder, I want the lantern to stay calm when the bank really sends me a code, so that I can still log in.

#### Acceptance Criteria

1. WHEN the text holds a code with 4 to 8 digits and its only other clues are bank words, urgency or an amount, and it does not ask for the code, THE Guard SHALL return verdict `careful` with signal `contains_code` and kind `null`.
2. THE Guard SHALL NOT return `trick` for such a message.
3. WHEN the text holds a code and also asks for it, contains a link, names a remote app, or carries a threat or authority clue, THE Guard SHALL apply the other rules and MAY return `trick`.

### Requirement 8: One weak signal means careful

**User Story:** As an elder, I want a gentle "look twice" for messages that are odd but not clearly a trick, so that the lantern does not cry wolf.

#### Acceptance Criteria

1. WHEN the text has exactly one weak signal (a link, urgency, a prize word, secrecy or an explicit new number) and no rule above applies, THE Guard SHALL return verdict `careful`. The kind is `link` for a link and `other` otherwise.
2. WHEN a delivery notice contains a link and no money or pressure, THE Guard SHALL return `careful` with kind `link`.
3. WHEN a delivery notice has no link, THE Guard SHALL return `safe`.
4. WHEN the text has no signal, or only context signals (`bank`, `money`, `authority`, `threat`, `delivery`) that do not satisfy a rule, THE Guard SHALL return verdict `safe` and kind `null`.
5. WHEN a message asks for money and carries a link plus urgency, a threat or a delivery notice, THE Guard SHALL return `trick` with kind `payment`. WHEN a message asks her to buy gift cards or use Western Union, Bitcoin or crypto, THE Guard SHALL return `trick` with kind `payment`.
6. WHEN a message carries a link, urgency and a threat together, THE Guard SHALL return `trick` with kind `link`.

### Requirement 9: Her own spoken words

**User Story:** As an elder who cannot read the message, I want to tell the lantern what happened, so that it still protects me.

#### Acceptance Criteria

1. WHEN she describes a scam in her own words, for example "someone called and asked for my OTP", "किसी ने फ़ोन पर OTP माँगा", "kisi ne OTP manga" or "me pidieron el código", THE Guard SHALL return verdict `trick` and kind `asks_code`.
2. WHEN the Guard receives text from the paste box, the share target or the voice transcript, THE Guard SHALL treat all three the same.

### Requirement 10: Ordinary family texts stay quiet

**User Story:** As an elder, I want the lantern to leave my family's messages alone, so that I keep trusting it.

#### Acceptance Criteria

1. WHEN the text is an ordinary family message ("Dinner at 8?", "Maa I reached safely", "Feliz cumpleaños abuela", "Call me when free"), THE Guard SHALL return verdict `safe` and kind `null`.
2. WHEN the text is empty or not a string, THE Guard SHALL return `safe` and SHALL NOT throw.

### Requirement 11: Guard purity

**User Story:** As a maintainer, I want the guard to be a pure function, so that it is easy to test and cannot leak text.

#### Acceptance Criteria

1. THE Guard SHALL NOT read the clock, the network, the database or the environment, and SHALL NOT log its input.
2. THE Guard SHALL return the signals in a fixed order without duplicates.
3. THE module SHALL export `TRICK_KIND_LABEL`, a short plain English label per kind for the family, such as "Asked for her OTP or PIN".

### Requirement 12: The family hears what happened, not what was said

**User Story:** As a family member, I want to know when a trick was turned away and what kind it was, so that I can call her, without reading her messages.

#### Acceptance Criteria

1. WHEN a check finishes with verdict `trick` or `careful`, THE Trick_Service SHALL store one `trick_checked` event with `{ verdict, kind, via }` where `via` is `paste`, `share` or `voice`.
2. THE Trick_Service SHALL NOT store the checked text, the transcript, the elder's audio or the signals' matched words.
3. WHEN a check returns `safe`, THE Trick_Service SHALL store nothing.
4. WHEN the dashboard loads, THE Dashboard SHALL show "N tricks turned away today" with the kind labels, and nothing else about the messages.
5. WHEN the day's log is asked a question, THE Ask box SHALL answer from these events only.

### Requirement 13: What she sees and does

**User Story:** As an elder, I want a short answer in my own language and a clear next step, so that I know what to do.

#### Acceptance Criteria

1. WHEN the verdict is `trick`, THE Device SHALL flare the lantern for under a second, then calm it and show one plain sentence in her language naming the trick and one next step ("Do not share it. Call Ravi.").
2. WHEN the verdict is `careful`, THE Device SHALL say it is not sure and offer "Call Ravi".
3. WHEN the verdict is `safe`, THE Device SHALL say it looks fine and that she can still ask the family.
4. THE Device SHALL NOT call, send, open a link or pay without her yes.
5. THE Device SHALL work with no AI key. WHERE an AI key exists, the model MAY only rephrase the explanation. The verdict stays the Guard's.
6. THE Device SHALL keep every line in `lib/i18n.ts` and `lib/spirits.ts`.
