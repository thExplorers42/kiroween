# Romance scam check

This power adds romance-scam awareness to any app where strangers message each other. It packages the on-device red-flag engine from Unmatch (https://kiroween-unmatch.vercel.app/#/check).

## What it gives you
- MCP tool `check_messages`: paste chat text, get a risk level (low, elevated, high) and the flagged categories with the matched phrases, why each matters and what to do.
- MCP tool `list_red_flags`: the ten-category taxonomy (money_request, gift_cards, crypto_investment, off_platform, love_bombing, emergency, overseas_story, no_video, secrecy, mirroring).
- Skill `add-scam-check`: step by step instructions to add a "Check a match" screen to a React app, with the engine running on device.

## Rules the power follows
- Never call a person a scammer, and never call them safe. Describe what the messages contain.
- Analyse on device by default. Any server call must be opt-in and redact contact details first.
- Every statistic shown to users needs a source URL.
