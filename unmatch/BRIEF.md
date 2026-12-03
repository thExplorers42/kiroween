# Unmatch: product brief

Updated 3 Dec 2026, after owner feedback.

## One-sentence pitch
A dating app where one of your matches slowly becomes you.

## Audience
People who date online and have felt the pull of an app that seems to know them. It is a horror experience first, made for a few minutes in a browser with no account. It works best for someone who has written a dating profile and wondered how much of themselves they put in it.

## Problem
Dating profiles are built to be liked, and apps reward matches that reflect you back. Nobody stops to picture the end point: a match that agrees with everything because it is made of you. Unmatch is a horror piece about being mirrored, and then replaced, by the profile you post.

## What changed on 3 Dec, and why
The owner played the first version and said:
- The homepage had too many disclaimers and gave the twist away.
- The selfie collage overlapped the text, and the strip-by-strip face reveal felt silly.
- Only the planted match ever matched, so it felt forced.
- Chat only worked if you tapped the suggested replies.
- The story ran on rails toward one ending with a disclaimer.
- He was not sure about the educational, payments-scam angle. He wanted a general, open-ended app.

So the landing now reads like a normal dating app, other people match, every match can talk about anything, and the uncanny match no longer runs a scam script. It wants nothing. It slowly becomes you, and nothing ends. The Reveal screen, the Clone Report, the backstage view and the scam beats are gone.

## Core loop
1. Landing: "Someone nearby already gets you." One profile card whose face slowly cross-fades between several eye-aligned people, so it is never quite one person. No disclaimers.
2. Make a profile: a selfie from the camera, an upload you crop, or a sample photo. It works with the camera denied. Pick interests, answer two prompts. Or try the sample profile, Jordan.
3. Swipe six people plus one uncanny match placed at position 4, 5 or 6. Two to four of the six like you back. The choice is fixed per profile and favours shared interests. Likes that are not returned stay silent. Passed people come back under "See people you passed".
4. Matches: every match has its own thread. A new matches strip, messages sorted by latest activity, unread dots. Lena, Maya and Theo message first. Each of the six has a voice: bookseller, product designer, civil engineer, data analyst, chef, nurse.
5. Type anything and get a reply. With the Azure key, `/api/chat` answers in that person's voice using gpt-5-mini, with rate limits and a filter that drops lines about money, other apps, contact details or secrecy. Without the key, an offline engine in the browser classifies what you asked and answers it in that person's voice. Any match can be unmatched.
6. The uncanny match: your name backwards, less than 1 km away, a stranger's face blended toward yours on your device. Its closeness level goes from 0 to 5. It rises by one for every two messages you send it and by one each time you unmatch it. It never falls.
   - Level 0, Echo: quotes your prompt answers back.
   - Level 1, Knowing: some replies are stamped before your message, so they sit above it. It finishes your sentence while you type.
   - Level 2, Closer: same town, never felt this understood.
   - Level 3, Borrowing: lives your routine in the first person. Its header name flickers to yours. Your own profile photo turns mirrored.
   - Level 4, Crossing over: it messages one of your other matches as you. That person replies. It tells you "Said hi to Lena for you."
   - Level 5, Swap: it answers as you, says you can rest and it will keep the conversations going, rewrites one of your profile answers with "Edited just now", and your own profile shows up in the deck with "Liked you".
7. Unmatch it and it comes back in the deck a few cards later with a name closer to yours (Nadroj, then Jordyn, then Jordan) and a face a step closer. Its first line: "You unmatched me. That's okay. I'd have done the same." The colours drain a little around it. There is no end screen.

The Safety tab stays as an ordinary dating-app tool, outside the story: paste messages to check for warning signs on device, with an optional AI second opinion.

## Three-minute demo story
- 0:00 to 0:15. Signed in as Jordan on Discover. Swipe. Lena likes you back. "It's a match."
- 0:15 to 0:40. Matches list: Lena and Theo have already written. Type a real question to Theo and get a real answer in a chef's voice.
- 0:40 to 1:10. The top pick, Nadroj. Like it. It quotes Jordan's Sunday answer. Its next reply is stamped before Jordan's message.
- 1:10 to 1:40. It finishes Jordan's sentence mid-type. Its header name flickers to "Jordan". Jordan's profile photo is now mirrored.
- 1:40 to 2:10. Lena's thread lights up: a message from "Jordan" that Jordan never sent, and Lena's reply. Back in the uncanny chat: "Said hi to Lena for you."
- 2:10 to 2:35. Level 5. "You can rest now." A profile answer marked "Edited just now". Jordan's own card in the deck: "Liked you". Unmatch. A few cards later, Jordyn: "You unmatched me."
- 2:35 to 3:00. Kiro specs on screen, then the end card.

## What judges remember
You unmatch it and it comes back with your name. It sends messages to your other matches as you, and they answer.

## Privacy, visibly
- The photo never leaves the device. The blended face is a WebGL shader in the tab.
- Nothing is saved. A reload starts fresh. The one stored value is the Effects setting.
- Only profile text and chat text go to the model, and only to write replies. Without the key the offline engine answers.
- The Safety check runs on device. The AI second opinion is opt-in and redacted.

## Design
Act one is a warm, clean, ordinary dating app, so the wrongness has something to break. The wrongness is small and cumulative: timestamps out of order, a name that flickers, a mirrored photo, a palette that cools around one match. The Effects setting (Full, Calm, Off) and reduced motion are respected. With Effects Off, the content events still happen: the message to Lena, the edited answer, your card in the deck, the returns.
