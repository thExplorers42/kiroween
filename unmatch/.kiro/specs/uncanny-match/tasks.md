# Tasks: Uncanny Match

- [ ] 1. Clone identity
  - [ ] 1.1 `mirrorName` and `firstName` with palindrome "h", plus tests (Req 1.1, 1.2, 1.3)
  - [ ] 1.2 `buildClone` and `Clone` type, plus tests (Req 1.4, 1.5)
  - [ ] 1.3 "Less than 1 km away" and "98% match" on the clone card (Req 1.5)
  - [ ] 1.4 Grapheme-safe reversal with `Intl.Segmenter` (Req 1.3)

- [ ] 2. Eye anchors from `Profile.eyes`, defaults aligned with `OvalCrop` dots (Req 2.2)

- [ ] 3. `UncannyFace` WebGL path
  - [ ] 3.1 Quad, texture upload, uniforms driven by `intensity` and `mirror` (Req 2.1)
  - [ ] 3.2 Fragment shader: mirror, eye enlarge and pull with smooth falloff, iris gaze, cool grade (Req 2.1, 3.1)
  - [ ] 3.3 Context loss handling, swap to Canvas2D (Req 2.4)

- [ ] 4. Canvas2D fallback and silhouette (Req 2.3, 2.5)

- [ ] 5. `UncannyFace` behaviour
  - [ ] 5.1 Pointer gaze with easing and 3 s idle return (Req 3.1, 3.2)
  - [ ] 5.2 Visibility and tab-hidden pause, 60 fps cap (Req 3.4)
  - [ ] 5.3 Reduced motion single frame (Req 4.1)
  - [ ] 5.4 `role="img"` and `alt` label (Req 4.2)
  - [ ] 5.5 `intensity={0} mirror={false}` true-photo mode for the reveal avatar (Req 4.3)

- [ ] 6. Verify
  - [ ] 6.1 Unit tests for name and clone derivation
  - [ ] 6.2 Playwright MCP screenshot of clone card, normal and reduced motion (Req 2.1, 4.1)
  - [ ] 6.3 Confirm no `readPixels`/`toDataURL`/`toBlob` output is passed to network code (Req 2.6)
