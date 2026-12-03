# Feed It: demo video script (under 3 minutes)

Recorded at phone size (390×844) on the live app with a few example days already loaded (`?debug=1` → Settings → Fill in a few days), so the morning-after jar and the lights-out state are both there from the first frame. No voice-over required; on-screen text carries the beats. No copyrighted music.

| Time | Screen | On-screen text |
|---|---|---|
| 0:00–0:06 | The morning-after reveal: "While you slept. Morsel jarred your Wednesday." The jar's lid sits ajar, two eyes glint inside. | **It eats exactly what you log.** |
| 0:06–0:14 | Tap **Open today**. Lights out: the candle gutters, Morsel's eyes glow, a polaroid on the line is chewed to crumbs. Headline: "You never fed me yesterday's 7:40 PM plate." | **Feed it before midnight.** |
| 0:14–0:24 | Tap **Feed it yesterday's 7:40 PM plate**. Review: spaghetti, salad, a glass of wine, portions, "Sure" confidence. Tap **Feed Morsel**. | A photo food log with a creature that notices. |
| 0:24–0:34 | Each item flies into its mouth. "Ptoo. Morsel spat your photos back out." The lights come back. | Log honestly → it gives them back. |
| 0:34–0:58 | Borrow a plate (no camera needed). Items with grams, kcal, confidence. Tap ×1.5 on one item, open Details on another, feed it. | One photo. Every item editable. Portions in one tap. |
| 0:58–1:12 | The craving row: "Tonight it craves something green". Borrow the apple-and-nuts plate, feed it: "Craving fed", toast "That's the one it craved." | A reason to come back that never asks for less. |
| 1:12–1:30 | **Cellar** tab: four shelves of jars. Sealed with wax, one open, a star where the craving was fed, empty days just empty. | One jar a day. Sealed at midnight. |
| 1:30–1:45 | Borrow a plate, tap **Save photo, log later**. Pill: "Hungry at 8:15 PM". In the evening: "Midnight in 2h 10m". | Snap now, log later. Just not never. |
| 1:45–2:05 | Settings → Hide numbers: every screen switches to words. **Preview the check-in**: Beat, NEDA, findahelpline.com. | Built so it can't become a diet-shaming tool. |
| 2:05–2:45 | Kiro: `.kiro/specs/midnight-feast/requirements.md` (EARS criteria), the property test "eating on a day never changes that day's craving" in `src/lib/feast.test.ts`, then a terminal running `kiro-cli chat --agent morsel-keeper` and the line in `tasks.md` where Kiro flagged lights-out as out of scope. | Specced, steered and tested with Kiro. |
| 2:45–2:58 | Back on the camera, lights on, Morsel with a sly grin. | **Feed It** · kiroween-feed-it.vercel.app |

Shot list notes:
- Load the example days just before recording; the reveal appears once, so re-load (Settings → Erase everything, then Fill in a few days) for a retake.
- Use motion Full; record with Playwright (`skills/product-teaser-video/record_demo.js` pattern) at 2× device scale.
