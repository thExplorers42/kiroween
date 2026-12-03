---
inclusion: always
---

# Product: House Spirit

Kiroween 2026 entry. A rebuild of **Maga** by Sidd (Builders'26 winner, MIT, https://github.com/SiddarthAA/maga) as an installable web app, with a Halloween spirit doing the guarding. `BRIEF.md` is the one-page brief.

## What it is

A lantern spirit that lives on an older parent's phone. She talks to it in her own language (English, Hindi, Kannada, Spanish), in a warm voice like her child, and it always says it is the house spirit. It reminds her about her medicines and asks for one tap, turns away scam messages ("tricks"), calls the family for her, opens music or directions with her yes, and tells the family when something is off.

Two surfaces:
- **Her phone** (`/home/<deviceCode>`, installable): the lantern (tap to talk), a caption of the last exchange, three big shortcuts (Call <son>, Is this a trick?, My medicines), the medicine card at dose time, treats (family notes) and the family's requests.
- **The family's phone or laptop** (`/family/<familyCode>`): a one-line brief, her day on one arc, alerts with Call / Remind / I've checked, an Ask box answered from the day's log, tasks (remind her now, ask her to call, leave a treat), and what the spirit knows (people, places, medicines, notes).

## The Halloween touch is the function

- On Halloween a lantern in the window keeps tricksters from the door. Scam messages are **tricks**; the lantern unmasks them.
- Family notes and voice messages are **treats**.
- The spirit is a warm jack-o'-lantern face drawn in SVG. It flares for under a second at a trick, then calms and says what to do. It never frightens her; it frightens the tricksters.

## Who it is for

- **The elder:** 65+, owns a phone she finds hostile, may read Hindi or Spanish better than English, takes two to five medicines.
- **The family:** a son, daughter or grandchild elsewhere who worries about missed tablets and scams, and does not want a surveillance feed.

## Non-negotiables (from Maga, kept)

- Nothing is sent, called, opened or paid without her yes (or the family's). The app opens the dialer or YouTube; it never acts silently.
- Never tell her to skip, double or change a dose. Health worries go to her doctor or family; red-flag words (chest pain, fall, can't breathe) raise a help alert at once.
- The spirit always says it is the house spirit, never pretends to be a person.
- No accounts on her side: one six-digit code or one QR scan pairs her phone.
- Store events, never her audio, transcripts or the text of a checked message (privacy.md).
- Every screen works with no AI key, no push keys and no database (deterministic fallbacks).
