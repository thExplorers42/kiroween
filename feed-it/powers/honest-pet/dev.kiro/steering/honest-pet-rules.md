# Honest pet rules

Apply to every state, string, colour, sound and animation of the pet. Generic wording: "the quantity" means whatever the app tracks (money spent, minutes on screen, kcal, hours slept).

## 1. Hunger only from honesty

- Inputs to hunger are limited to:
  - **Unlogged captures:** something the user recorded (photo, receipt, session start) with no log after a grace period (default 45 minutes).
  - **Under-logging:** a log edited more than 40% below the tool's own estimate for the same capture, when that estimate exists and is not tiny.
- Never inputs: totals, counts, time since last log, goals met or missed, anything that improves when the user does less (or more).
- Zero logged quantity and no captures gives hunger 0. Always test this.
- Time of day may make the pet *peckish* (idle animation only). Peckish never bites and never prompts.
- Old offences expire (default window 36 hours). Forgive, do not punish forever.
- Editing a value down is always allowed. The estimate can be wrong. Copy offers the original back without accusation.

## 2. Appearance is balance, not quantity

- Traits come from variety and quality of the log (for example distinct categories, or share of "good" categories), never from the total.
- Traits only add flourishes to a complete, cute base pet. Monotone: adding any entry never lowers a trait.
- Body size and shape never change. No thin, faded, sick, sad or bloated art.
- Appearance resets each local day. Yesterday's look is yesterday's.
- Malformed numbers (negative, NaN, Infinity) count as nothing, so a trait cannot drop.
- Appearance works with numbers hidden.

## 3. Nothing is deleted, everything is recoverable

- Bites are a mask over the user's own item. The blob, record and log are untouched.
- Every bite heals through the honest action: log the capture, restore the estimate.
- Offer a "let it go" action for captures the user decides not to log. It releases them from hunger without deleting.
- The offending item itself is never bitten, so the user can find it and fix it.

## 4. No streak shame

- No streak counters, "you lost your streak", wilting, death or guilt states.
- A missed day leaves the pet as it was: content, a bit sleepy. Coming back is greeted warmly.
- Past days belong to their day and do not carry over.
- No achievements, colours, sounds or animations keyed to doing less or staying under a limit.
- No red "over" states. A target is a soft range, and above it looks the same as inside it.
- No compensation suggestions ("make up for it tomorrow", offsets).

## 5. Care check-in

- If a quantity is persistently very low across recent logged days (Feed It: under 1000 kcal on 3 of the last 4 logged days, today excluded, empty days not counted), show a gentle, dismissable note. Pick thresholds that fit the domain and keep them in one constant.
- The pet stays warm and calm, never alarmed. Dismissal hides the note for 7 days.
- Include real support links in one constant, verified current before each release in a real browser (some sites block curl). Replace dead services.
- For domains where "very low" is not a harm signal (screen time, spending), still ship the mechanism, and choose the check-in subject deliberately: the app's own wellbeing risk (for example heavy use, or restriction), not "doing well".

## 6. Hide numbers

- A setting hides every quantity and estimate app-wide and shows qualitative words instead (Feed It: "just starting", "snacky", "getting there", "well fed", "feasted").
- Words never rank less as better.
- Every number goes through one formatting helper that honours the setting, so a test can prove nothing leaks.

## Review checklist

- Can any code path raise hunger because the user did little? Must be no.
- Does any UI turn red or warn based on a total? Must be no.
- Is the care note reachable, dismissable and calm? Must be yes.
- With hide-numbers on, does any number still render? Must be no.
- Can any input make the pet look thinner, smaller, sicker or sadder? Must be no.
- Are the care links current? Must be yes.
