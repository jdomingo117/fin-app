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

| Check | Status on `5d49e75` |
| --- | --- |
| Six TypeScript configurations | Passed on `5d49e75`. |
| Offline suite and sample corpora | 117 files and 942 tests passed on `5d49e75`. The CSV and transfer statement corpora also passed a focused run of 62 tests. |
| Production build | Passed on `5d49e75` with the existing bundle-size advisory. |
| Desktop Chrome | 178 passed, 8 expected skips, no failures or retries on `5d49e75`. |
| Phone Chrome | 154 passed, 16 expected skips, no failures or retries on `5d49e75`. |
| WebKit | 113 passed, 7 expected skips, no failures or retries on `5d49e75`. |
| Classic smoke | Included in the Console fixture gate. Budget release and Golden candidate suites cover Classic workflow preservation separately. |
| Isolated Budget release | Passed all 598 durable-boundary integration checks on disposable project `halcyon-budget-m2-3dd017a997fd4d2e` (API `127.0.0.1:57521`, DB `127.0.0.1:57522`). The unchanged frequency-preview assertion at `app/scripts/test-budget-m5-interactions.mjs:86` passed. Disposable containers and volumes were removed cleanly. The personal `fin-app` stack and older Docker volumes stayed untouched. |
| Isolated Golden Budget candidate | Passed 8 of 8 in 20.1 seconds on disposable project `halcyon-golden-isolated-1797219498187` (API `127.0.0.1:55421`, DB `127.0.0.1:55422`) with provider disabled (`HALCYON_GOLDEN_PROVIDER_MODE=disabled`, no provider credential copied, live AI refresh untested by design). The Playwright HTML report was redirected to scratch through `HALCYON_REVIEW_REPORT_DIR`, preserving `app/playwright-report-golden/index.html` unchanged. Disposable containers, volumes and networks were removed cleanly. |
| Fictional captures, rendered leftovers, axe and overflow | All 14 capture cases passed. Verified 239 fictional JPEGs at 320, 390, 768, 1024 and 1440, with 27 hidden-balance images and no horizontal overflow. See [Phase 7 captures](captures/console-v2-7/). |
| Real-data review | Completed read-only on `http://127.0.0.1:5300` behind the read-only Vite proxy guard at viewport `683x818` across all 12 Console routes. Zero JavaScript console or page errors, zero horizontal overflow and zero mutating backend writes. See the real-data notes below. |

The Console suite passed 445 cases with 31 expected exclusions across Chrome Desktop, Chrome Phone, and WebKit. Exclusions cover input mode, fixed viewport and browser-specific cases, and capture or walkthrough specs that run separately.

The [Classic retirement inventory](console-v2-classic-retirement.md) records the remaining appearance branches, Classic dependencies and removal order. The [decision log](console-v2-phase-7-decisions.tsv) records per-item checks and changes of approach.

## Real-data review notes

The read-only inspection ran after owner sign-in at `http://127.0.0.1:5300` across `/dashboard`, `/dashboard?hub=overview`, `/expenses`, `/accounts`, `/income`, `/goals`, `/bills`, `/ledger`, `/budget`, `/ingestion`, `/transfers` and `/settings`. The read-only proxy audit endpoint (`/__phase7_review`) confirmed every non-read-only background request (`record-user-session`, `sync-investment-prices` and `manage-budget`) was blocked with HTTP 403 and no user financial or account-security mutation occurred.

- **Reconciliation.** Overview Spending matched Spending This month (zero settled outflows in the current month). All 9 of 9 Overview Holdings account balances matched the Accounts picker. Budget Overview, My plan and Look back reconciled on Expected income, Planned for everyday, Net spending and exact-cent detail cards, while the Overview hero showed whole-dollar rounding as designed. Transfers pending count matched Control Centre (zero transfer notices).
- **Presentation and focus.** Home rendered populated Goals and Bills `IconChip` cards alongside the cold Budget preview. Control Centre rendered 3 glass notice cards (`data-console-surface="hub"`) and returned focus on Escape. Settings rendered 8 Console glass cards with zero `.glass` tiles and `ConsolePills` Appearance. Strategic projections rendered 15 sentence-case labels with zero uppercase leftovers. Accounts Edit sheet, Ledger transaction drawer and Budget Accounts & settings sheet rendered as Console sheets and returned focus on Escape without writing.
- **Balance redaction and Strategic projections privacy.** Enabling Redact balances in Settings and hard-reloading `/dashboard` persisted the preference (`redacted` class kept on `<html>`) with zero `$` leaks in visible text or ARIA labels across `/dashboard`, `/income`, `/budget` and `/ledger`. In `/income`, Strategic projections removed its forecast table and chart outputs from both the rendered page and the accessibility tree while redaction was active. Restoring Redact balances to off returned normal display immediately.
- **Limitations.** The review ran in the built-in browser pane at `683x818` (narrower phone and wider desktop viewports are verified by the 5-width fictional capture gate). The latest saved Budget period is a completed period showing `Period ended` for Daily allowance, and the current month held zero settled outflows. Stale-source 409 retries and rate-limited refresh notices were not manufactured against the personal database and rely on the isolated automated unit and browser tests at `5d49e75`.

## Close-out disposition

- **Implementation revision.** `5d49e75` passed the complete local verification gate (all six TypeScript checks, 942 unit/corpus tests, build, 445 Console Playwright passes, 239 five-width captures, 598 Budget release checks, 8 Golden candidate checks, and the 12-route read-only real-data review). PR #34 CI follow-up `2963682` fixes two CI-surfaced race conditions without changing financial semantics, Classic markup, or test assertions: settling the actual account dialog backdrop sibling and Web Animations (`getAnimations()`) instead of asserting `transform: none` on a Framer Motion spring, and guarding `BudgetSettings`'s deferred `requestAnimationFrame` focus jump so it never steals focus from an interactive control already focused inside the settings form. `2963682` passed all six TypeScript checks, 942 unit tests, production build, and 9 targeted Desktop, Phone, and WebKit regressions before the CI rerun. Commits `e83a632`, `05db5ef`, `ad57082`, and the post-`2963682` record update contain documentation and fictional captures only.
- **Resolved deferred items.** Throttled Budget refresh wording (`96e53f2`), stale Month by month source recovery (`bca7c7e`), Accounts axe entrance timing (`c1ae6bb`), Ledger narrow-width wrapping and singular review labels (`9647759`), obsolete Console casing overrides (`d6f9df2`) and Strategic projections redaction (`5d49e75`) are resolved and verified.
- **Remaining monitored or separate-approval items.** The historical intermittent frequency-preview failure at `app/scripts/test-budget-m5-interactions.mjs:86` did not recur in Phase 7 and remains monitored with unknown root cause. Live AI categorization refresh remains untested in provider-disabled Golden candidate mode by design. Classic retirement requires separate owner approval using the [Classic retirement inventory](console-v2-classic-retirement.md).
- **Owner-owned workspace paths preserved.** `app/playwright-report-golden/index.html` and `.agents/skills/provider-coverage-verify/` remain unmodified and unstaged. Nothing has been pushed, opened as a PR or merged.
