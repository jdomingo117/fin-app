# Console v2 Phase 7 verification

The implementation under test is `5d49e75`, based on the PR #33 squash merge at `4745360`. Subsequent documentation and fictional captures can share this evidence when the application, tests, and configuration have no changes.

## Implementation checkpoints

| Item | Commit | Evidence |
| --- | --- | --- |
| Baseline and finite checklist | `eb1fe41` | Main and GitHub agree on the PR #33 merge. All five CI shards passed at `241d677`. |
| a. Caller audit | `5e654be` | [Console route and selector map](console-v2-phase-7-audit.md). |
| b. Obsolete CSS | `d6f9df2`, with follow-through in `9647759` | Removed broad hub, modal and toast casing overrides and duplicate shared-button geometry. Retained mappings still used by shared controls and feedback. |
| c. Ledger and account sheets | `9647759` | Singular labels and readable sources in Ledger. Long merchants wrap at 320px and the date stays together. Add account and Connect bank use Console action buttons. |
| d. Accounts axe timing | `c1ae6bb` | The sheet and backdrop reach opacity 1 and the sheet reaches its final transform before axe. Two passes each on Desktop, Phone and WebKit with motion enabled. |
| e. Stale-source recovery | `bca7c7e` | The existing read returns a fresh source for the same period. The table reads that revision once. Browser regressions cover success, another 409, and history preparation required. No Budget command or history-preparation action is sent on retry. |
| f. Throttled refresh | `96e53f2` | Console explains its automatic retry and the server's retry timing when the request remains limited. Unit and browser cases cover the existing one-retry behavior and recovery. |
| Gate follow-through | `5d49e75` | Scoped sentence case to the shared Strategic projections pane. Redaction removes its outputs from the rendered page and accessibility tree, including on reload and cross-tab changes. The form retains its in-progress values. The nested Budget keyboard test waits for the coverage heading to receive focus before activating Back. |

The Desktop run on `96e53f2` was stopped after the nested projections casing and Budget focus test failures. Two viewport cases were interrupted. The focused rerun passed all seven eligible cases, and a further Desktop and WebKit run verified projection redaction after preserving form state. The final browser projects rerun from the corrected revision.

## Final gate

| Check | Status at the start of the gate |
| --- | --- |
| Six TypeScript configurations | Passed on `5d49e75`. |
| Offline suite and sample corpora | 117 files and 942 tests passed on `5d49e75`. The CSV and transfer statement corpora also passed a focused run of 62 tests. |
| Production build | Passed on `5d49e75` with the existing bundle-size advisory. |
| Desktop Chrome, Phone Chrome and WebKit | Running sequentially on the fictional server at `127.0.0.1:5320`. |
| Classic smoke | Included in the Console fixture gate. Budget release and Golden candidate suites cover Classic workflow preservation separately. |
| Isolated Budget release | Pending. |
| Isolated Golden Budget candidate | Pending. |
| Fictional captures, rendered leftovers, axe and overflow | Pending final gate. The 320px application matrix passed during item c. |
| Real-data review | Owner sign-in pending on the guarded local origin `127.0.0.1:5300`. |

The [Classic retirement inventory](console-v2-classic-retirement.md) records the remaining appearance branches, Classic dependencies and removal order. The [decision log](console-v2-phase-7-decisions.tsv) records per-item checks and changes of approach.
