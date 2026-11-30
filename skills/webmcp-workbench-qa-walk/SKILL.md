---
name: WebMCP Workbench QA walk
description: >-
  use this when QA-ing a WebMCP site in Chrome with Nekuda Workbench: call
  registered tools as an agent, then check the UI actually moved
---
# WebMCP Workbench QA walk

Use this when a site exposes WebMCP tools (`document.modelContext`) and Chrome has Nekuda WebMCP Workbench (or equivalent) installed. Drive the product as an agent, then verify the UI.

## Setup (once per machine)
1. `chrome://flags/#enable-webmcp-testing` → Enabled, then relaunch Chrome.
2. Install Nekuda WebMCP Workbench from the Chrome Web Store. Confirm it is On.
3. Open the target site over HTTPS. Confirm `typeof document.modelContext === "object"` and that the Workbench sees registered tools.

## Walk
1. Open the site, then open the Workbench. Record the tool list from Workbench vs any on-page tools widget.
2. Call tools from the Workbench (or `document.modelContext.executeTool`) the way an end-user agent would. Prefer tools over clicking the app UI.
3. After every call, check the page: did the map, list, selection, and URL actually change? A successful JSON return with no UI mutation is a P0.
4. Cover a full planner loop: create/open work, run analysis, inspect, stage, decide, report, map constraints, compare.
5. Hit error paths: empty args, unknown tool names, camelCase vs snake_case, destructive asks.
6. Refresh and navigate. Tools must re-register; Workbench must still see them.

## Report
Numbered issues, each with severity (P0/P1/P2), where, expected vs actual, and why it matters. Attach screenshots of the worst bugs. One sentence on whether WebMCP actually drives product state or is a veneer.
