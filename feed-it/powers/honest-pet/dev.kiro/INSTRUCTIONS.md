# Honest Pet

Adds a companion creature to a habit or tracking app (spending, screen time, calories, sleep, study hours) that rewards **honest logging**, never doing less. Extracted from Feed It, where the creature is Morsel.

## What it covers

- The five rules a pet must keep so it cannot push people toward restriction or shame.
- A pure-function architecture: offences, then level, then bites.
- A TypeScript reference (`computeHunger`) and the property tests every implementation needs.

## Where to start

- Ask to add an honesty pet and the `add-honesty-pet` skill walks through the build.
- Read `steering/honest-pet-rules.md` before designing any pet state, copy or art. If a request conflicts with it, follow the rules and say why.

## The short version

1. Hunger comes only from honesty signals: a thing recorded but not logged after a grace period, or a log edited far below the tool's own estimate. The tracked quantity itself (money, minutes, kcal) is never an input.
2. Appearance comes from balance and variety, only adds, and never changes the pet's body.
3. Nothing is deleted. Bites are a visual mask and the honest action heals them.
4. No streak counters, no lost-streak messages, no wilting or death.
5. A gentle, dismissable care check-in with helplines, and a mode that hides every number.
