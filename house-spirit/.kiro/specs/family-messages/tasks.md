# Tasks: family messages

- [ ] 1. Add `messages` table and store methods
  - Columns for kind, relation, text, audio bytea, audio_mime; index; Neon and memory implementations.
  - `createText`, `createVoice`, `listMessages` (meta only), `getAudio`, `markPlayed`.
  - _Requirements: 1.2, 2.4_

- [ ] 2. Messages API
  - GET meta lists; POST JSON text with validation; POST multipart voice with 400 KB and mime checks (413, 415); PATCH played writing `message_played` with id only.
  - _Requirements: 1.1, 1.4, 2.4, 2.5, 4.5_

- [ ] 3. Audio route
  - `GET /api/household/[code]/messages/[id]/audio` with stored mime and `no-store`; household match required.
  - _Requirements: 4.3, 6.4_

- [ ] 4. Relation strings in `lib/i18n.ts`
  - `relation.*` keys and the announce and intro lines in all 4 languages.
  - _Requirements: 3.5, 4.2_

- [ ] 5. Dashboard composer
  - Record tab with 30 s countdown, playback, discard, send at 64 kbps; Type tab with 280 char limit; sender name remembered locally.
  - _Requirements: 1.1, 2.1, 2.2, 2.3, 2.6_

- [ ] 6. Device message light
  - `MessageLight.tsx` blinking or steady under reduced motion; LCD "MESSAGE n"; poll every 60 s and on heartbeat; one-time announcement.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [ ] 7. Device playback queue
  - Oldest first; spirit intro with relation and name; play audio or TTS text with caption; mark played; pause VAD; replay last when none unplayed; failure leaves unplayed.
  - _Requirements: 1.3, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_

- [ ] 8. Played receipts
  - Dashboard list with status words; push "Your message was played" once per message.
  - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [ ] 9. Retention in the daily cron
  - Null out audio 7 days after played; delete unplayed after 30 days; cascade on household delete.
  - _Requirements: 6.1, 6.2, 6.3_

- [ ] 10. Tests and walkthrough
  - Validation and retention unit tests; oversize upload test; Playwright MCP walk on a demo household.
  - _Requirements: 1.4, 2.5, 6.1, 6.2_
