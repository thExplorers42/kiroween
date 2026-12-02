# Voice twin rules

These hold for any app built with this power.

- Own writing only. Profile and imitate only text the user wrote. Do not build a twin of another person.
- Ask before ingesting. A consent step says what is stored, where, and for how long.
- Label every output. Drafts, spoken audio and any shared text say they were written by the twin. Copying a draft adds a label line.
- No voice cloning. Text to speech uses stock voices only. Never accept reference audio or a custom voice id.
- Keep the twin on the device. Send a small brief per request and keep nothing on the server, except data the user chose to share, with an expiry.
- One action deletes everything, local and hosted.
- Never log message text on the server. Log route, mode, status, latency and counts.
- Work without the model. Rate limits and a daily cap fall back to a deterministic draft built from the user's own phrases, labelled as such.
