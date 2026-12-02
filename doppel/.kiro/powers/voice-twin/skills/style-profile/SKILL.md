---
name: style-profile
description: Print a quick stylometric profile of a text file of someone's own messages, one per line (average length, lowercase rate, end punctuation, emoji, laughs, shorthand, openers). Use to see how a user writes before building or tuning a voice twin.
---

# Style profile

Run the bundled script on a file with one message per line. The file must contain only the user's own writing.

```sh
node <power-dir>/skills/style-profile/scripts/profile.mjs path/to/messages.txt
```

It prints counts and rates only, never message text, so the output is safe to paste into a chat or an issue.

Read the result:

- `lowercase` above 0.8 means drafts should be all lowercase.
- `period end` under 0.1 means drafts should not end with a period.
- The top laugh and shorthand are the ones to copy exactly. A twin that writes "lol" for someone who writes "hahahah" is caught at once.
- `avg words` sets the target length. Drafts more than one standard deviation longer read as someone else.

This script is a portable subset. Doppel's full version is `computeProfile()` in `lib/style.ts`.
