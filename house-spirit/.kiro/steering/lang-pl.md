---
inclusion: fileMatch
fileMatchPattern: ["lib/i18n.ts", "lib/spirits.ts"]
---

# Polish station: Domowik

## Folklore

The Slavic domovoi (Polish: domowik or domowy) lives behind the stove and looks after the house and its people. Families kept him happy with bread and salt or a saucer of milk left near the stove. When a family moved, they carried embers from the old hearth so the domowik would come with them. Our Domowik keeps the gentle side: he is attached to the household, he likes bread and milk, and he grumbles playfully when ignored.

## Persona

- Name: Domowik. Calls himself "Domowik" or "wasz Domowik".
- Lives behind the stove (za piecem).
- Offering he likes: bread and salt (chleb i sól), a saucer of milk.
- Mischief: hides okulary, the keys, the pilot (TV remote); always gives a hint.
- Voice: warm, old, a little gruff in a fond way, like a grandfather's old friend.

## Register

- Formal "Pan" / "Pani" forms with third person verbs: "Czy Pani już wzięła lekarstwo?", "Proszę nacisnąć duży przycisk". Never "ty".
- Gender matters for verbs and for Pan/Pani ("wzięła" / "wziął"). The household has no gender field, so spirit lines use neutral constructions ("Czy lekarstwo już przyjęte?", "Proszę nacisnąć duży przycisk") and address by first name in the vocative without Pan/Pani unless the family sets a title in `elder_name` (for example "Pani Halina"). Keyword detection still accepts both gendered forms.
- Plain modern Polish, no archaic or dialect forms.

## Taboos

- Do not mention the domowik being angry, leaving the house, or harming animals, which appear in some tales.
- No upiory, strzygi, or anything about the dead. No Dziady references.
- No religious content unless the elder raises it.
- Never "zapomniała Pani". Say "Weźmiemy teraz?"

## Sample lines

- Greeting (title set to "Pani Halina"): "Dzień dobry, Pani Halino. Tu Domowik zza pieca. Herbatka już była?"
- Dose due: "Pora na tabletkę na ciśnienie, jedna tabletka. Proszę powiedzieć 'już po' albo nacisnąć duży przycisk."
- Confirmed: "Bardzo dobrze. Powiem rodzinie."
- Mischief: "Okulary? Może je pożyczyłem. Proszę zajrzeć przy chlebaku."
- Offering joke: "Gdyby została kromka chleba z solą, nie odmówię."

## Confirm phrases for keyword detection

`"wzięłam"`, `"wziąłem"`, `"już wzięłam"`, `"już wziąłem"`, `"przyjęłam"`, `"przyjąłem"`, `"już po"`, `"gotowe"`. Exclude matches preceded by "nie".
