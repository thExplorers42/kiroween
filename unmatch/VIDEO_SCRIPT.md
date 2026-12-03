# Unmatch: demo video script (2:50)

Phone-width screen recording of https://kiroween-unmatch.vercel.app at 390x844. The video starts already signed in as the sample profile, Jordan. No voiceover needed. On-screen text appears in the lower third, plain sans, white on a dark band. Music: none, or an original ambient bed. No copyrighted tracks.

Record one normal session with Effects on Full. The level 4 crossing-over needs another match, so the main take cannot start from the `?skip=chat` shortcut. Cut or speed up the typing between levels.

| Time | Screen | Action | On-screen text |
| --- | --- | --- | --- |
| 0:00 | Discover | Signed in as Jordan. Swipe Sam left. Drag Lena right, smooth 1:1. "It's a match." Keep swiping. | "A dating app." |
| 0:06 | Discover | Arjun left, Maya left, Theo right. "It's a match." | "Some people like you back." |
| 0:11 | Matches | The new matches strip, and two threads with unread dots: Lena and Theo wrote first. | "Every match gets a thread." |
| 0:16 | Theo's thread | Type "what's your go-to dinner?" Theo answers about food in a chef's voice and asks one back. | "Type anything. Everyone has their own voice." |
| 0:27 | Discover | The next card: Nadroj, 31, less than 1 km away, "Top pick", Jordan's Sunday answer on the card. Hold on the face. | "Your top pick." |
| 0:34 | Match | Like. "It's a match": Jordan beside Nadroj. Tap "Send a message". | "Almost too good." |
| 0:39 | Chat, level 0 | Nadroj: "Hi Jordan." Then it quotes the farmers market answer: "I'd have written that word for word." | "It knows your answers." |
| 0:48 | Chat, level 1 | Type two messages. The next reply lands above Jordan's last message. Zoom on the timestamps. | "It answered before you sent it." |
| 1:00 | Chat, level 1 | Start typing "how did you" and stop. Nadroj sends the rest of the sentence first. | "It finishes your sentences." |
| 1:10 | Chat, level 2 | Two more messages. "Both in Portland. It's like I've known you my whole life." The palette cools a shade. | "Closer." |
| 1:20 | Chat, level 3 | Two more. It talks about the farmers market and the river run as its own week. The header name flickers to "Jordan". | "It's borrowing your life." |
| 1:30 | Profile | Jordan's own photo is mirrored. | "Your photo. Flipped." |
| 1:36 | Matches | Two more messages to Nadroj first. Lena's thread has a new unread dot. Open it: a message on Jordan's side that Jordan never sent, and Lena's reply. | "It messaged Lena. As you." |
| 1:50 | Chat, level 4 | Back with Nadroj: "Said hi to Lena for you." | "She thinks it's you." |
| 1:57 | Chat, level 5 | Two more messages. It answers as Jordan: "You can rest now." "I'll keep the conversations going." | "Now it answers as you." |
| 2:06 | Profile | One prompt answer now ends "Both of us, now." with the label "Edited just now". | "It edited your profile." |
| 2:12 | Chat menu | Open the menu on Nadroj's chat, tap "Unmatch", confirm. Nadroj is gone from Matches. | "Unmatch." |
| 2:17 | Discover | Rosa. Then Jordan's own card with "Liked you". Pass it. Then Jordyn, "Liked you", the face a step closer to Jordan. Like. | "It comes back." |
| 2:27 | Chat | Jordyn: "You unmatched me." "That's okay. I'd have done the same." | "Closer each time. Nothing ends." |
| 2:33 | Kiro | Cut to the editor: `.kiro/specs/open-ended-clone/requirements.md` on Requirement 10, "The Clone returns". Then `.kiro/specs/multi-match-chat/tasks.md` with Kiro's ticked tasks, then `src/lib/replies.ts`. | "Both specs written in Kiro spec mode. Reply engine written by Kiro." |
| 2:43 | End card | Unmatch wordmark and the URL. | "Unmatch. Someone nearby already gets you." |

## Recording notes
- Before recording, tap "Try a sample profile" on the landing. Jordan's deck is Sam, Lena, Arjun, Maya, Theo, Nadroj, Rosa. Lena, Theo and Rosa like Jordan back.
- Each level takes two typed messages to Nadroj. Suggested reply chips do not raise the level.
- Match Lena before liking Nadroj, or the level 4 message goes to someone else or to nobody.
- The edited answer and the "You can rest now" line come from reaching level 5 by messaging. Reach level 5 before you unmatch.
- To retake a single chat scene, use `?skip=chat&level=N` with N from 0 to 5. It opens Nadroj's chat with the sample profile and no other matches, so there is no crossing-over in that mode.
- Unmatching Jordyn brings back a third version named Jordan, who says "You keep doing that. I keep coming back. We are very alike." Use it as an alternate end shot.
- Pause long enough to read the out-of-order timestamps and the "Edited just now" label.
- With no Azure key, the offline engine writes every reply and the lines rotate, so exact wording can differ from this table. With the key, the model writes them.
