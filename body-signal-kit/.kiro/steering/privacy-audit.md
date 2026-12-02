---
inclusion: manual
---

# Privacy audit

Run this with `/privacy-audit` or `#privacy-audit` before every deploy. Kiro IDE 1.x cannot create new manual hooks, so this on-demand check lives in a manual steering file. The `privacy-guard` hook runs the quick version of step 1 on every save.

The claim to prove: no audio, video, camera frame, pulse reading or event leaves the device.

## Steps

1. Search the source for network APIs and report every hit with file and line:

   ```sh
   grep -rnE "\bfetch\s*\(|XMLHttpRequest|sendBeacon|new\s+WebSocket|EventSource\s*\(|RTCPeerConnection|importScripts\s*\(|import\s*\(\s*['\"]https?:" engine/src apps/*/src examples
   ```

   Expected result: no output. Any hit is a failure unless it is in a comment that says why it is safe.

2. Search HTML and CSS for remote resources:

   ```sh
   grep -rnE "(src|href)=\"https?://|url\(\s*['\"]?https?://|@import\s+['\"]?https?://" apps/*/index.html apps/*/src apps/*/public
   ```

   Expected: no output. Fonts and icons are self-hosted.

3. Check that `apps/*/vercel.json` sets the Content-Security-Policy from `tech.md` with `connect-src 'self'` and the right `Permissions-Policy`.

4. Check `package.json` files in `engine/` and `apps/*` for analytics or telemetry packages (`@vercel/analytics`, `posthog`, `sentry`, `mixpanel`, `gtag`). Expected: none.

5. Check that stored data stays local: `openLocalStore` uses IndexedDB only, and every "Delete everything" button calls `store.clear()` and then reloads the list.

6. With the `playwright` MCP server, open each production URL with `?demo=1`, run the demo to the end, and list network requests after the first load. Expected: only same-origin static assets on first load, none after.

## Report

Write a short table: check, result, evidence (command output or request list). If any check fails, stop the deploy and fix it first.
