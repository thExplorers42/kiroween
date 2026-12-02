- 12:20 night-watch 'Night Watch copy check' hook (command run manually from apps/night-watch while wiring it) flagged src/copy.ts:4, a doc comment quoting a forbidden phrase; reworded.

## Second Heartbeat: design-guard hook (apps/second-heartbeat/.kiro/hooks/design-guard.json), 2 Dec 2026
- PostFileSave on src/*.(tsx|css|ts). Passed on the redesigned app. A negative test on a scratch copy with a
  CDN-era font import, `shadowBlur` on ink, a raw hex colour in a component and the reduced-motion block removed
  failed with all four messages (exit 1), so the agent gets told what to fix.
