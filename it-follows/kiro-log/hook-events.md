# Hook events recorded by Kiro CLI

Extracted from Kiro CLI's own session files (`~/.kiro/sessions/*/messages.jsonl`), keeping only `ContextualHookInvoked` events for this project's hooks. Times are UTC on 2 December 2026. The session column is the start of the Kiro session id; match it to the runs in this folder by time.

## Totals

| Hook | Status | Count |
|---|---|---|
| `copy-tone-check` | completed | 1 |
| `follower-tests-on-save` | completed | 1 |
| `privacy-guard-on-save` | completed | 8 |
| `spec-sync-on-requirements-change` | completed | 2 |
| `ui-check-on-save` | completed | 1 |

## Every event

| Time (UTC) | Hook | Action | Status | File | Session |
|---|---|---|---|---|---|
| 2026-12-02T06:37:28 | `follower-tests-on-save` | askAgent | completed | follower-tests.json#hook-0 | sess_44375174 |
| 2026-12-02T06:37:28 | `privacy-guard-on-save` | askAgent | completed | privacy-guard.json#hook-0 | sess_44375174 |
| 2026-12-02T06:37:29 | `privacy-guard-on-save` | askAgent | completed | privacy-guard.json#hook-0 | sess_44375174 |
| 2026-12-02T06:37:29 | `privacy-guard-on-save` | askAgent | completed | privacy-guard.json#hook-0 | sess_44375174 |
| 2026-12-02T06:50:50 | `privacy-guard-on-save` | askAgent | completed | privacy-guard.json#hook-0 | sess_51a6394a |
| 2026-12-02T06:54:08 | `copy-tone-check` | askAgent | completed | copy-lint.json#hook-0 | sess_51a6394a |
| 2026-12-02T06:54:08 | `privacy-guard-on-save` | askAgent | completed | privacy-guard.json#hook-0 | sess_51a6394a |
| 2026-12-02T07:14:46 | `spec-sync-on-requirements-change` | askAgent | completed | spec-sync.json#hook-0 | sess_af781c96 |
| 2026-12-02T07:14:54 | `spec-sync-on-requirements-change` | askAgent | completed | spec-sync.json#hook-0 | sess_af781c96 |
| 2026-12-02T07:16:10 | `privacy-guard-on-save` | askAgent | completed | privacy-guard.json#hook-0 | sess_af781c96 |
| 2026-12-02T07:16:10 | `ui-check-on-save` | runCommand | completed | ui-check.json#hook-0 | sess_af781c96 |
| 2026-12-02T07:16:14 | `privacy-guard-on-save` | askAgent | completed | privacy-guard.json#hook-0 | sess_af781c96 |
| 2026-12-02T07:16:18 | `privacy-guard-on-save` | askAgent | completed | privacy-guard.json#hook-0 | sess_af781c96 |
