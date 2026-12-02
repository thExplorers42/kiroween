# Design references (design reset, 2 Dec 2026)

Customer: friends playing a guessing game, and the person who wants replies drafted in their own voice. The product must feel like a real social game people open with friends, not a museum piece.

| Reference | Link | What we take |
|---|---|---|
| Gartic Phone | https://garticphone.com/ | One big START, a character, a name field and nothing else. Bold rounded type, saturated purple, a mascot carries the charm. How-to-play is a carousel off to the side, not a wall of text. |
| Wordle (NYT Games) | https://www.nytimes.com/games/wordle/index.html | Splash = icon, name, one sentence ("Get 6 chances to guess a 5-letter word."), one black Play button. The result is a shareable emoji grid. Calm white page, huge confidence. |
| Jackbox Games | https://www.jackboxgames.com/ | Your phone is the controller; big shared screen. Cheeky, warm 3D characters; game nights, not horror. Desktop uses the full width with a hero shot. |
| Kahoot! | https://kahoot.com/ and https://www.designmd.co/d/kahoot-com | Answer tiles are huge coloured blocks with a shape + colour per answer (red/blue/yellow/green), readable from across a room. Montserrat-weight bold type. Instant feedback after a tap. |
| BeReal | https://bereal.com/ and https://vp0.com/blogs/bereal-style-dual-camera-ui-template | Two images of the same moment, one inset in the other. The dual-frame pattern is instantly understood and maps to "you and your twin". Plain white UI so the content is the colour. |
| Dribbble: party app tag | https://dribbble.com/tags/party-app | Phone mockups on a soft coloured field for desktop heroes; sticker-like illustration; one strong display face. Halloween party shots use purple + one hot accent, not brown. |
| Dribbble: quiz game app | https://dribbble.com/tags/quiz-game-app | Progress bar + round counter at the top, question in big type, 2-4 chunky answer cards, avatars of players. |
| Jackbox design principles (Built In) | https://www.builtinchicago.org/articles/jackbox-games-design-party-pack | "Anyone can play in seconds": no rules page, the first round teaches the game. |

## Rules we take into the build

- First screen: name, a headline of 8 words or fewer, one line of 20 words or fewer, one button that starts a round, and the product working (a live round) as the visual.
- The game is the product's face; drafting is the everyday tool behind it, reached after the first round.
- Answers are big, tappable, high-contrast cards. Feedback is instant.
- Spooky is seasoning: a ghost character and the twin reveal, not the background.
- Plain global names (Sam, Alex). No invented personas on the first screen.
- Desktop uses the width: copy on the left, the product (a phone with a live round) on the right.

## Round 2: imagery and reference code

- No CSS-drawn people or characters. All imagery in `design/variants/img/` is generated with FLUX.2-pro on Azure AI Foundry, pre-rendered and compressed: `alex.jpg`, `sam.jpg` (candid party photos of the two friends), `alexdouble.jpg` (a modern spirit photo: Alex and a see-through double at a Halloween party), `ghost.jpg` (a photographed felt toy ghost and its translucent twin, the Party Night mascot).
- Skills Atlas exhibits read: `measure` (real photographs, nothing printed on them, a "picture develops" moment on one photo: we use it for the twin's answer on reveal), `afterimage` (timing taken from a reference, motion that hands over on touch), `clean-room` and `plain` (cut-first copy, every state designed).

## Round 3: our own 3D clay set

Style reference only (not used, not downloaded): the 3D clay Halloween icon look named in DESIGN_RESET.md. We generated our own originals with FLUX.2-pro in that style (soft matte clay, rounded forms, studio light, purple #7023B8 / green #4BB908 / orange #DA4014 on soft neutrals):

- `img/clay-twins.jpg`: two clay ghosts, one white and one translucent lavender copy that winks. The ghost twin: app icon, Party Night mascot, Double Take sticker.
- `img/clay-fooled.jpg`: a masked clay ghost laughing. The "fooled" reveal badge (Daily Duel result, Party Night game screen).
- `img/clay-found.jpg`: a clay magnifying glass with a happy heart. The "found the real one" badge and the game prompt.

The felt toy ghost from round 2 is retired in favour of the clay set.

## Round 4: launch review folded in

- One promise: the horror game ("Can your friends tell you from your twin?"). The reply helper is no longer pitched on the first screen; "Draft a reply" is gone from the hero.
- Every variant now has a third screen, the reveal (`?screen=reveal`): the early scare ("It answered 0.8 seconds before Alex did"), who wrote which answer, the running score, and one primary action, "Send to the group chat", with the room link beside it.
- The twin is option B in the reveal mockups. In the build, rounds use a balanced shuffle per game so the twin never sits in the same slot more than twice in a row.
- No model names, no organ list, no consent wall and no event copy on any customer screen. The analog-occultism skill shapes the reveal: one photographic artifact (the double), a vignette, nothing printed over faces.

## Round 2 (start again): references

| Reference | Link | What we take |
|---|---|---|
| Human or Not (social Turing game) | https://humanornot.so/ | The whole game is a chat. You decide "human or AI" from how someone writes. Two Alexes puts that inside your real group chat. |
| Papers, Please: inspection mode | https://papersplease.fandom.com/wiki/Inspection_mode | Link two facts to find a discrepancy, then stamp. The Inspection is that mechanic for writing habits. |
| Her Story design pillars | https://www.herstorygame.com/design-pillars/ | A strict structural constraint carries the drama. One question, two answers, one tell. |
| Among Us voting and ejection | https://imgflip.com/memegenerator/270652303/Among-Us-voting-screen-template | The group vote and the "was the impostor" beat. Two Alexes ends with "Alex left the chat. For now." |
| iMessage group chat UI | https://www.figma.com/community/file/1519446101653617639/imessage-chat-builder | Native bubbles, typing indicator, system lines. The uncanny bit lives in a familiar surface. |
| Skills Atlas: Signet, Tiny Worlds, First Frame | https://skills-atlas-smoky.vercel.app/ | Visuals drawn in code from the app's own data; public-domain or own material, never a generic render as the hero. |

Material decisions:
- No AI render is the hero. Two Alexes and The Inspection use the round 1 FLUX friend photo only as raw material: cropped to an avatar, mirrored for the twin, printed in grayscale on an ID card.
- Voiceprints are drawn by `design/round2/voiceprint.js`, written through Kiro CLI: a guilloche rosette computed from each message's measurable style (word length, casing, periods, laughs, emoji, stretched letters). The match percentages on the reveal screen are computed by the same module (Alex's answer 96%, the twin's 86%), and the copy says what the numbers say.
