---
name: add-voice-twin
description: Step-by-step plan to add "drafts in the user's own voice" to an existing web app, following the Doppel architecture and the voice twin rules. Use when someone asks to make an app write replies, posts or messages that sound like the user.
---

# Add a voice twin to an app

Read `dev.kiro/steering/voice-twin-ethics.md` from this power first. Every step below must keep those rules.

## Step 1: consent and storage

Add a consent screen before any ingest, with three statements the user ticks: these are my own words; my twin stays on this device; things the twin writes are labelled when I share them. Store consent with a timestamp. Store samples, the profile and vectors on the device only.

## Step 2: ingest the user's own words

Accept pasted text and chat exports. For exports, list the senders and make the user pick which one is them. Keep only that sender's lines as samples, and keep the line before each one as context.

## Step 3: measure the style

Run the `style-profile` skill on a sample of the user's messages to see which features matter for this user. In the app, compute the same profile in shared code that runs on both client and server, and make it deterministic so it can be tested with a fixture.

## Step 4: retrieval

Embed each sample (Doppel used text-embedding-3-small at 256 dimensions, quantised to int8 on the device). For each draft request, send the 6 to 24 past messages closest to the incoming text. Fall back to word overlap when embeddings are not available.

## Step 5: draft and score

Send a brief (profile summary, retrieved examples, incoming text) to a small chat model. Ask for JSON with several drafts. Score each draft against the profile and show the score next to it. Retry once for drafts that score low.

## Step 6: label and fall back

Show which component made each output. Copy adds a label line. Put per-IP limits and a daily cap in front of every model call. When either trips, or the model fails, return deterministic drafts built from the user's own openers, phrases and closest past replies, and label them as offline.

## Step 7: delete

One control deletes all local data and any hosted copies. Test that nothing is left.
