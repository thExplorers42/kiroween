# Feed It: demo video script (under 3 minutes)

Recorded at phone size (390×844) on the live app, starting with the sample day already loaded. No voice-over required; on-screen text carries the beats. No copyrighted music.

| Time | Screen | On-screen text |
|---|---|---|
| 0:00–0:05 | Today. Morsel shivering, drool, eyes on the missed-dinner card. | **It eats exactly what you log.** |
| 0:05–0:12 | Tap Larder: two thumbnails chewed, one eaten to crumbs. Badge "4". | **Lie to it, and it gets hungry.** |
| 0:12–0:20 | Back on Today, tap **Log it** on the spaghetti. Review screen: spaghetti, salad and a glass of wine, portions, "Sure" confidence. | A photo food log with a pet that notices. |
| 0:20–0:30 | Tap **Feed Morsel**. Plate drops in, each item flies into its mouth. Toast: "Morsel spat your photos back out." | Log honestly → the bites heal. |
| 0:30–0:40 | Larder again: thumbnails whole. | Nothing is ever deleted. |
| 0:40–1:05 | Tap **Feed** → sample "Spaghetti bolognese". Items appear with portion, grams, kcal, confidence. Tap ×1.5 on the spaghetti. Open Details on the salad. | One photo. Every item editable. Portions in one tap. |
| 1:05–1:20 | Rename "Mixed green salad" → "Side salad, no dressing", change kcal, feed. Feed the same sample again: the item now shows **Remembered**. | Your corrections are remembered next time. |
| 1:20–1:40 | Feed a sample, drop the spaghetti to a third. Hint appears: "Morsel saw more on that plate than this." Tap **Use Morsel's estimate**. | It doesn't mind small plates. It minds hidden ones. |
| 1:40–1:55 | Today: Morsel now has sprouts and a glossy coat; balance meters; "Morsel would enjoy something with fibre". | Its looks follow balance, never calories. |
| 1:55–2:15 | Settings → Hide numbers. Today, Review and History switch to words. Then **Preview the check-in**: Beat, NEDA, findahelpline.com. | Built so it can't become a diet-shaming tool. |
| 2:15–2:45 | Kiro: `.kiro/steering/creature-rules.md` on screen, then `.kiro/specs/morsel-honesty-hunger/requirements.md` (EARS criteria), then the `honesty-tests` hook JSON and a terminal running `kiro-cli chat --agent morsel-keeper`. | Specced, steered and tested with Kiro. |
| 2:45–2:58 | Back to Morsel, content, blinking. | **Feed It** · kiroween-feed-it.vercel.app |

Shot list notes:
- Start logged in = the sample day is loaded (Settings → Load a sample day) before recording.
- Use reduced motion OFF; record with Playwright (`skills/product-teaser-video/record_demo.js` pattern) at 2× device scale.
