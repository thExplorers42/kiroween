# The House Spirit: design references

Collected 2026-12-02. All images in `design/references/` are screenshots of public App Store
listings, press pages and product pages. **Internal reference only. Do not ship, publish or trace them.**

Two surfaces, two jobs:
- **Family phone app** (the customer, far away): "Is Mum's day normal?" answered in one second.
- **Kitchen tablet** (Mum): huge, calm, one thing at a time, a friendly spirit doing the talking.

---

## 1. Apple Home (iOS 18+)
- Links: https://www.apple.com/home-app/ · https://apps.apple.com/us/app/home/id1110145103
- Image: `references/apple-home.jpg` (Home overview, Security room, Activity log)
- Take:
  - The **status chip row** under the big title ("Climate 73-75°", "Lights 1 On", "Security 2 Open"): icon + one word + one value. Ours: "Medicines 2 of 3", "Last voice 9:40", "Messages 1 new".
  - **Accessory tiles**: rounded rectangle (~22 px radius), glyph top-left, name + state in two short lines, active tiles go bright/white, idle tiles stay frosted. Use for Medicines / Voices / Messages / Knock.
  - The **Activity list**: one event per row, small icon, plain sentence, right-aligned time. This is our "Today" timeline.
- Do not copy: the photo-wallpaper glass look (needs a real wallpaper and gets muddy); the camera grid (we never show video).

## 2. Google Home app (2024+ redesign)
- Links: https://home.google.com/get-app/ · https://apps.apple.com/us/app/google-home/id680819774
- Image: `references/google-home.jpg` (Favorites, Activity with "Home Brief", Automations)
- Take:
  - **Favorites first screen**: one hero card on top, then mixed-size tiles (half-width pairs, one full-width card). Hero = "Mum's day" summary card, not a camera.
  - The **"Home Brief"**: an AI-written plain-language paragraph about the day. Ours, much shorter: "A normal morning. Mum took her 8am tablets and was chatting at 9:40." Keep it to 1-2 sentences.
  - **Pastel state colours on tiles**: locked = soft blue, light on = soft yellow, heating = soft coral. Colour carries meaning, text stays small.
  - **Upcoming cards** with a big time ("10:00 AM") on the Automations tab: use for "Next dose 1:00 PM".
- Do not copy: the Gemini search bar, the filter dropdowns, Material grey everywhere.

## 3. Nest app (classic, pre-merge)
- Link: https://apps.apple.com/us/app/nest/id464988855
- Image: `references/nest-app.jpg` (home overview, Protect "Everything is OK.", camera history)
- Take:
  - **"Everything is OK."**: one big ring that glows green, one short sentence under it. This is the exact emotional job of our family app's top state. Green ring = normal day, amber = check in, red = act now.
  - **Away/Home mode circle** in the header: one round status glyph, place name under it.
  - **The event timeline scrubber**: a vertical day line with coloured event ticks. Ours: a day strip with dose dots and voice-activity ticks (no recordings, just ticks).
- Do not copy: thin-weight type, the dated iPhone 6 chrome, saturated orange screens.

## 4. Calm
- Links: https://www.calm.com/ · https://apps.apple.com/us/app/calm/id571800810
- Image: `references/calm.jpg`
- Take:
  - **First-run "Take a deep breath"**: the app opens on one sentence over a nature scene, then asks one question per screen. Our onboarding: one question per screen ("Who is this tablet for?", "When are her medicines?").
  - **Scene as a background layer** with a gradient sky: a daylight sky gradient (#BFE3FF to #FFF6E8) behind the tablet idle screen.
  - **Content cards with a person's face** (Daily Calm, Daily Jay): our family message cards should show the sender's photo large.
- Do not copy: the deep navy night palette and award-laurel clutter; we are a daytime product.

## 5. Headspace
- Links: https://www.headspace.com/ · https://apps.apple.com/us/app/headspace-sleep-meditation/id493145008
- Image: `references/headspace.jpg` (brand sun, course card, "Today" timeline)
- Take:
  - **Character craft**: a single flat shape (a circle) with two closed-eye arcs and a smile carries the whole brand. Our spirit should be this simple: one soft blob shape, two dot eyes, readable at 24 px and at 400 px.
  - **Warm flat palette**: Headspace orange #FF7A1A, sunny yellow #FFCE00, on cream. Flat colour, no gradients on the character.
  - **"Today" vertical timeline** with small illustrated cards on a dotted rail: our tablet's day plan (8am tablets, 1pm tablets, call with Raj).
  - Rounded geometric sans with heavy headlines and friendly two-colour headlines ("Stress **less**").
- Do not copy: the purple night mode; the exact sun mascot.

## 6. Monument Valley 3 (ustwo games)
- Links: https://www.monumentvalleygame.com/ · https://apps.apple.com/us/app/monument-valley-3/id6443563379
- Image: `references/monument-valley-3.jpg`
- Take:
  - **Toy-world isometric miniature**: the house as a small isometric model with rooms you can see into. Our hero illustration: Mum's house as a cut-away doll's house with the spirit in the kitchen.
  - **Two-tone flat backgrounds** (sunshine yellow #FFC93C, peach pink #FF8FA3, mint #9EE6D2) with soft pastel shadows instead of black shadows.
  - **Motion**: slow, satisfying, mechanical (pieces slide and rotate into place). Use for state changes: dose taken = a little window lights up.
- Do not copy: the dark temple levels, the puzzle framing, the impossible-geometry trick.

## 7. Alba: A Wildlife Adventure (ustwo games)
- Links: https://www.albagame.com/ · https://apps.apple.com/us/app/alba-a-wildlife-adventure/id1528014682
- Image: `references/alba.jpg`
- Take:
  - **Bright Mediterranean daylight**: warm sand, terracotta, blue sky, low-poly with soft ambient shading. This is the "daylight, never horror" mood board for the spirit's world.
  - **Hand-drawn white line icons** over the scene (journal, map, phone): a warm, sketchy icon set for the tablet's few buttons.
  - **Big, kind characters**: chunky proportions, big head, simple face. The spirit should have the same chunky, toy-like proportions.
- Do not copy: 3D rendering cost; full-scene backgrounds behind dense UI (keep them for idle and success screens).

## 8. Snug (daily check-in for people living alone) + Medisafe (dose card)
- Links: https://apps.apple.com/us/app/snug-daily-safety-check-in/id1122758716 · https://apps.apple.com/us/app/medisafe-medication-management/id573916946
- Image: `references/snug-medisafe.jpg`
- Take:
  - **Snug's mascot + one big button**: a smiling sun says "Hi Annie!", one green "Check in now" button. This is our **knock** screen on the tablet: spirit says "Raj is checking on you. All OK?" and one huge "I'm fine" button.
  - Snug's **confirmation state**: "You're all checked in" in green with the mascot happy. Reuse as the dose-taken state.
  - Medisafe's **dose card**: medicine name large, scheduled time, then three round actions (Skip / Take / Later). Ours on the tablet: only "Taken" big, "Later" small.
- Do not copy: Medisafe's dated blue gradient and dense report list; Snug's quote-of-the-day filler.

## 9. Life360 + Apple Find My (family "peace of mind")
- Links: https://www.life360.com/ · https://apps.apple.com/us/app/life360-family-safety-gps/id384830320 · https://apps.apple.com/us/app/find-my/id1514844621
- Image: `references/life360-findmy.jpg`
- Take:
  - **Life360 place alerts as notifications**: avatar + name + one line ("Peggy, Arrived at Home"). Our alerts: "Mum took her 1pm tablets", "Quiet since 11am. Knock?"
  - **Avatar-first people list**: round photo with a status badge. Use for the family member who sent a message / who knocked.
  - **Find My bottom sheet**: person name large, one line of context ("1 minute ago"), 2x2 action tiles (Contact, Directions, Notifications). Our "Mum" sheet: Call, Knock, Send message, Settings.
  - Find My's full-bleed green "Precision finding" screen: one colour, one huge number. Use for the knock-in-progress screen on the phone.
- Do not copy: maps, driving stats, surveillance tone ("Know where they are"). Ours is "she's having a normal day", never tracking.

## 10. Apple Assistive Access (iOS 17+)
- Links: https://www.apple.com/newsroom/2023/05/apple-previews-live-speech-personal-voice-and-more-new-accessibility-features/ · https://support.apple.com/guide/assistive-access/welcome/web
- Image: `references/apple-assistive-access.jpg` (iPad grid, Calls, Messages)
- Take:
  - **The elder tablet layout rule**: at most 4-6 huge tiles, each an icon + one word, on a plain light background. Our tablet home: Medicines, Messages, Call family, (spirit).
  - **Full-width row buttons** with a face photo + name (Calls: Mom, Tania, Graham): the family message list.
  - **Persistent giant "Back" bar** at the bottom and binary choices as two big pills (Back / Send). Never more than 2 choices on one screen.
  - Type: SF Pro / system sans at 28-34 pt for labels, bold, black on near-white.
- Do not copy: the generic grey; we add warmth with the spirit and a cream background.

## 11. Komp by No Isolation (one-button screen for seniors)
- Links: https://komp.family/ · https://www.noisolation.com/komp
- Image: `references/komp.jpg`
- Take:
  - **Product truth**: a screen that lives on a counter/sideboard, always on, no login, family pushes photos and calls to it. Exactly our tablet's role, marketed with warm daylight photos of real kitchens.
  - **Idle screen = big clock**. Our idle screen: large time + the spirit + "Next: tablets at 1pm".
  - **Photography direction** for the landing page: real older people laughing, daylight through windows, plants, wood.
- Do not copy: the black hardware bezel aesthetic; the Norwegian-only copy.

## 12. Google Nest Hub product page (Google Store)
- Link: https://store.google.com/us/product/nest_hub_2nd_gen
- Image: `references/nest-hub-landing.jpg`
- Take:
  - **Hero structure**: a short, huge headline (Google Sans, ~80 px, near-black on white), then a full-bleed photo of the device **on a kitchen counter** next to flour and herbs. Our landing: "Mum's kitchen, a little less quiet." over the tablet propped by a kettle.
  - **Sticky buy bar** at the bottom (name, price, one blue pill button). Ours: "Get the House Spirit" / "Set up Mum's tablet".
  - **Pill tab bar** for page sections (Overview / How it works / Privacy).
- Do not copy: the YouTube content on the device screen; show our spirit UI on the device instead.

---

## Patterns to use
1. **Family app first screen** = one hero status card + three tiles + a short Today timeline. Hero: spirit illustration, status ring, one sentence ("Mum's having a normal day"), "Updated 2 min ago". (Google Home Favorites + Nest "Everything is OK.")
2. **Status at a glance** uses a three-state ring and colour, not words: Normal green #2FBF71, Check in amber #FFB020, Act now coral-red #F0524F. Text is the backup, never the primary signal.
3. **Status chips** under the title (Apple Home): "Medicines 2/3", "Last voice 9:40", "Messages 1 new". Tap a chip to open its detail.
4. **Tiles for state, timeline for history.** Tiles answer "now" (next dose, last voice, unplayed messages, Knock). The Today timeline answers "what happened" with one-line rows and right-aligned times (Apple Home Activity, Headspace Today rail). No charts on the first screen.
5. **The spirit is the narrator, not decoration.** It says the summary sentence, appears happy/neutral/curious with state, and on the tablet it is the one who asks ("Time for your 1pm tablets"). One character, one name ("the Spirit" or a name the family picks), Headspace-simple shape, Alba-chunky proportions, small mischievous detail (a tilted hat, a wink on success).
6. **Knock = Snug check-in.** Phone: one big "Knock" tile, then a full-bleed calm colour screen while waiting (Find My precision screen). Tablet: spirit + one sentence + one huge "I'm fine" button + small "Call Raj".
7. **Elder tablet screen**: cream background #FFF8EE, max 4 tiles or 2 choices per screen, labels 32 px bold, buttons at least 96 px tall, persistent big Back bar, huge idle clock (Assistive Access + Komp).
8. **Palette (daylight toy-world)**: cream #FFF8EE, sky #CFEAFF, sunshine #FFC93C, peach #FF9E7A, mint #8FE3C8, ink #1F2430 (text), soft ink #5B6170. Pastel tiles at ~15% tint of the state colour (Google Home). Shadows are tinted (e.g. rgba(255,158,122,.25)), never black.
9. **Type**: one rounded, friendly geometric sans for everything (Nunito, "SF Pro Rounded", or Plus Jakarta Sans). Headline 28-34 px bold, body 17 px, tablet labels 32 px+. Big numerals for times ("1:00 PM") like Google Home's upcoming cards.
10. **Illustration**: flat shapes, soft pastel shading, isometric cut-away house as the hero (Monument Valley), daylight scenes for idle/success only (Alba). Halloween is a wink (a tiny lantern, a sheet-ghost silhouette for the spirit), never fog, bats or blood.
11. **Motion**: slow and mechanical-pleasant (300-500 ms ease-out): a window lights up when a dose is taken, the spirit bobs gently while idle, the ring fills on update. No flicker.
12. **Landing page**: Nest Hub hero (huge short headline, device on a sunny kitchen counter), Komp-style real-people photography, sticky CTA bar, three steps "Put it on the counter / Add your voice / Get peace of mind".

## Anti-patterns we had (do not return to these)
- **Dim brown-on-black** "haunted house" palette: unreadable for older eyes, reads as horror, and looks cheap in screenshots. Daylight cream and sky instead.
- **Walls of text**: paragraphs of explanation on the first screen. One sentence per card, one question per onboarding screen.
- **Disclaimers in the UI** ("This is not a medical device...", privacy essays): move to Settings / a single "How privacy works" page; show one icon line "Counts voices, never records".
- **Radio-station language picker** (a dial/tuner metaphor for choosing languages): use the plain system list with native names.
- **Multicultural spirit names** (Domovoi, Kikimora, Zashiki-warashi etc. as a menu): one spirit, one look, the family can name it.
- **Pixel / CRT / terminal fonts** and scanline effects: illegible at distance, wrong tone. Use one rounded sans.
