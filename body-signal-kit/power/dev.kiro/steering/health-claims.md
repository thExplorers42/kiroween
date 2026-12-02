# Health claims for body-signal apps

- Apps built on this kit are wellness tools, not medical devices. Say so on the first screen that shows a measurement.
- Never say an app "detects", "diagnoses" or "monitors" a condition. Say what was measured: "silence of 21 s after regular breathing", "pulse estimate 72 bpm".
- Show a quality grade next to every number. Hide the number when quality is poor instead of guessing.
- Name what the method cannot do (e.g. camera pulse cannot detect arrhythmia or measure oxygen).
- Point to a doctor for symptoms, with the specific signs, and to emergency services for emergencies.
- Privacy: state where data lives (this device), what is kept, and how to delete it. Do not add network code: the deployed CSP sets `connect-src 'none'`.
