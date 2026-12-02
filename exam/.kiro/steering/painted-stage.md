---
inclusion: fileMatch
fileMatchPattern: ["**/*.css", "**/*.html", "js/stage.js", "js/main.js"]
---
# Painted-stage rules

- Fixed 1600x900 stage on landscape screens, letterboxed. Painted plate as background; live text only
  inside painted slots (LED: hall [620,230,359,212], group room [616,225,360,189], ending [612,228,375,221]).
- Portrait is its own composition: crop each scene to its focal area at the top, captions and buttons
  below at 18px+, no empty black band, nothing important cropped. Check 390x844, 360x740, 1440x900, 1920x1080.
- Palette (only these): cream #ece8de, ink #0b0b0c, red #ff2b1c, steel #8a949a (tints by opacity only).
- Fonts (only these): Doto (title, LED clock), Special Elite (typewriter, captions), Archivo Narrow (body/UI).
- Darkness layer with a radial spotlight that moves to the active subject; white or red flash on key beats.
- Idle motion on a 12 fps ticker (stop-motion feel). Tweens are hand-written on rAF.
- prefers-reduced-motion: no flicker, no flash, no shake; keep every story beat and caption.
- Captions always on. Buttons are real <button>s with a visible focus ring. Body text 16px+.
- Never ship the trial face-1..8 strip; use face-01..08. Invigilator uses the three pose sprites.
