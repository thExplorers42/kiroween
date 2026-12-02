# DSP conventions

- Units are seconds and Hz everywhere. Sample rates are explicit parameters, never assumed.
- Everything is streaming and causal: `push(sample)` in, results out. Offline helpers wrap the streaming version.
- Resample camera frames to a uniform rate (`UniformResampler`) before filtering; frame times jitter.
- Every primitive has a fixture test with a known answer: a tone of known frequency, `PpgSynth` at a known heart rate, or `NightSynth` with its truth list. State the tolerance in the test name or a comment.
- Randomness only through `mulberry32(seed)`, so demos and tests are identical on every run.
