# Design references: Act 1 must pass as a real dating app

Collected 2 Dec 2026 for the design reset (`kiroween-briefs/DESIGN_RESET.md`). App Store frames were read through
screenies.app (apps.apple.com rate-limited us). Hex values come from official brand pages, computed CSS on the live
sites, or design-capture sites, as noted. Mobbin needs a login and Dribbble is mostly concept work (the "dummy"
look we are leaving), so neither is used.

## What we take from each

| # | Reference | Link | What we take |
|---|---|---|---|
| 1 | Hinge, App Store frames | https://screenies.app/apps/595287172-hinge-dating-app-match-date | Profile as one vertical scroll of photos and prompt cards. A small white round heart in the corner of every photo and prompt, so you like a specific thing. Prompt question in small sans, answer in a large serif. Chat opens by quoting the liked prompt. |
| 2 | Hinge brand resources | https://hinge.co/brand-resources | Off-white #FFFEFD, black #1A1A1A, one plum accent (about #67295F). Serif for the person's voice, sans for the system. Stand-ins: Newsreader + Inter. |
| 3 | hinge.co homepage | https://kage.design/designs/hinge-landing-page | Full-bleed candid photo hero, two-line serif headline bottom-left, flat pill buttons, lots of space. |
| 4 | Bumble, bumble.com | https://bumble.com/en/ | A brand colour used with confidence, real phone-selfie photo cards with 16px radius, name and age small in a corner. |
| 5 | Bumble, App Store frames | https://screenies.app/apps/930441707-bumble-dating-app-meet-date | Photo fills the card, name, age and a verified tick bottom-left on a dark gradient. Thin-line five-icon tab bar. |
| 6 | Tinder, tinder.com (2025-26 rebrand) | https://tinder.com/ | Type-only hero in a heavy serif in red on white, two pills. Editorial serif now reads premium in this category. |
| 7 | Tinder, App Store frames | https://screenies.app/apps/547702041-tinder-dating-app-date-chat | Full-bleed photo card, bold name, small icon rows ("2 miles", "Long term"). Prompt answers as white stickers over the photo. |
| 8 | Raya, App Store frames | https://screenies.app/apps/957215308-raya | Cinematic photos, near-black chrome, white sans name, four small translucent circle actions inside the photo. Restraint is the luxury signal. |
| 9 | Feeld, feeld.co + Made Thought rebrand | https://feeld.co/ · https://madethought.com/work/feeld/ | Full-screen photo or video hero, big light-weight type, one acid accent CTA. |

## What makes a dating app look fake, and the fix

1. **Photos.** Fake: centred studio headshots, same crop, backlit and pale. Real: candid, saturated, mixed framing,
   several per profile. For us: warmer, more saturated photos, crisp cards, never a pastel wash over them.
2. **Specific detail.** Fake: "loves travel and coffee". Real: "3 km away", "Long-term", a verified tick, prompt
   answers with a joke in them.
3. **Restrained chrome.** One accent colour, consistent 12-20px radii, hairline dividers, small icon buttons, a
   real tab bar. No gradients on buttons, no rainbow action bar.

## Directions these support (the variants)

- **Daylight** (Hinge): off-white, black, plum, serif answers, corner hearts. Landing = full-bleed photo + serif headline.
- **Swipe** (Tinder/Bumble): white, one bold red-pink accent, full-bleed photo cards, heavy type. Landing = type-led with a fan of photo cards.
- **After dark** (Raya/Feeld): near-black, cinematic photos, white type, translucent controls. Landing = photo mosaic + one line.

## Skills Atlas exhibits read (round 2)

From `kiroween-briefs/ref/skills-atlas/apps/` (read only; techniques borrowed, not content):

- **measure** (Taste Skill): real photographs carry every screen, compressed to webp at the sizes used, each with a
  plain alt text; one brand ground colour and one accent. Taken: every profile and hero image is a real-looking
  photograph in webp, nothing drawn in CSS.
- **afterimage** (Emil Kowalski): colour comes from the photos, the chrome stays neutral; presses scale to 0.97 with an
  ease-out curve, hover styles only under `(hover: hover) and (pointer: fine)`; a top-lit hairline on dark cards.
  Taken: After dark tiles now show full-colour photos, press and hover states on every button in all three variants.
- **clean-room** (anti UI slop): one accent, flat 1px lines, a small radius set, one primary action per screen.
  Taken: one accent per variant, no gradients on buttons, one main button per first screen.

## Imagery

All people are AI-generated with FLUX.2-pro on Azure Foundry (no real people), pre-rendered and compressed to webp in
`design/variants/img/`. Candid, saturated, mixed framing: market selfie, bookshop, garden, kitchen, ridge trail,
karaoke, pottery wheel, rooftop bar, river run. The match's avatar is cropped from the river-run photo and chosen to
look like the user's own photo (`jordan-self`), which is the twist.

## Round 2 (design/round2/)

Brief: "your best match is quietly built from you". Three concepts on three different axes: play (a card trick),
assembly (a police identikit) and time (a darkroom print developing). All faces are the existing persona headshots in
`public/personas/`, treated in canvas by `design/round2/lib/treat.js` (engraving, halftone, Galton-style composite,
grain). No photo is shown as-is.

Games and fiction where the other side is secretly you or knows too much:
- Simulacra, phone-as-interface horror: https://www.gamedeveloper.com/design/deep-dive-simulacra
- Sara Is Missing (found phone): https://saraismissing.itch.io/
- Replica (someone else's phone, surveillance): https://store.steampowered.com/app/545230/Replica/
- Emily Is Away (chat UI as the whole game, messages that type themselves): https://store.steampowered.com/app/417860/Emily_is_Away/
- Flash Mind Reader (the classic "it already knew" trick): https://archive.org/details/AndyNaughtonTheFlashMindReader

Magic and the forced card (concept 4):
- Card forces explained: https://internetmagictricks.com/trick/card-force/
- Kensuke Koike, cut-and-reassembled found photos: https://www.instagram.com/kensukekoike/
- Palette taken from card tables: felt #1F3B2D, ivory #F2EAD8, card red #9E1B1B; Bodoni Moda + Inter Tight.

Composite faces and identikits (concept 5):
- Nancy Burson, composite portraits: https://www.moma.org/collection/works/183530 and https://www.metmuseum.org/art/collection/search/266254 (both block scripts; open in a browser)
- Francis Galton, composite photographs: https://galton.org/composite.htm
- Jason Salavon, averaged images: https://salavon.com/
- Identi-Kit: https://historybytheyard.co.uk/identikit.htm and https://www.cia.gov/resources/csi/static/The-Identi-Kit.pdf
- Palette from case files: manila #E8D9B0, carbon #1A1A1A, evidence red #C8102E, pencil #5B6770; Oswald + Courier Prime.

Darkroom and photobooth (concept 6):
- Photobooth strips and their format: https://www.photobooth.net/
- Halftone and print texture technique: https://pixisgood.com/en/guides/dithering-halftone-ascii-retro-effects/
- Palette from a darkroom: black #0B0B0B, safelight #B3121B, paper #EFEDE6; Archivo Narrow + IBM Plex Mono.

Gesture physics:
- Award-site physics card stacks for the throw and rubber band: https://www.awwwards.com/websites/physics/

Skills Atlas exhibits used: afterimage (throw physics: decay-rate projection and flick threshold), papercraft
(torn paper, tape, layered shadows), plain (scrubbable phases), first-frame (contact-sheet strips, feTurbulence grain),
signet (delayed gaze) and lumen (cue sheet layout for the trick explanation).
