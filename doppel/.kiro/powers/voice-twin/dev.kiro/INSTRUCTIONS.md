# Voice twin

This power helps you add a feature that drafts text in a specific user's own voice, the way Doppel does, without building a deepfake.

## What it covers

- Measuring how someone writes with a deterministic profile: message length, casing, end punctuation, emoji, laughs, shorthand, openers. Run the `style-profile` skill on a file of their messages.
- The architecture that worked in Doppel: profile and embeddings kept on the user's device, a small brief sent per request, a model that drafts from the profile plus the user's closest past messages, a likeness score on every draft, and a deterministic offline fallback. The `add-voice-twin` skill walks through it.
- The rules in `steering/voice-twin-ethics.md`, which apply to every app that uses this power.

## Where to start

Ask "add drafts in the user's voice to this app" and follow the `add-voice-twin` skill. Ask "profile how I write" with a text file to run `style-profile`.
