# Console v2 · prototype design across the remaining pages

Proposed and confirmed 7 December 2026. **Status: confirmed. The owner accepted every recommendation in [Decisions](#decisions-for-the-owner) on 7 December 2026.**

## Goal

Bring the prototype v2 design language, and the content the prototype designs for each page, to every Console page after the Overview. Reuse the parts and approaches the Overview revamp proved (PR #21). Change no data model unless the owner approves a specific migration.

The prototype is `prototypes/Console-style Finance Home-project/Main.dc.html` (committed on `console-v2-plan` as `92e3ec0`). View it with `python3 -I -m http.server` from that folder and open `Main.dc.html` through localhost. It uses fictional figures and the placeholder name "Strata". Copy its structure and behaviour, never its figures, names or brand.

## Principles and how they apply here

| Principle | What it decides in this plan |
| --- | --- |
| Experience First | Ship fewer, finished features. Every comparison is like for like (same days last period). Drop prototype controls that have no real backend (Freeze card, Transfer, Pay someone, autopay). |
| Laziness Protocol | No chart library, no new dependency. Reuse existing reads. A feature that needs a migration is a decision for the owner, not a default. |
| Subtract Before You Add | Each phase deletes the `consoleStyle` branches and Console CSS that its page no longer uses, in the same phase. |
| Build the Lever | Phase 1 builds the shared Console parts and moves the capture script into the repo, so later phases are assembly plus checks. |
| Migrate Callers Then Delete Legacy APIs | A shared Console part replaces its old equivalent on every Console caller, then the old Console path is deleted. Classic paths stay until Classic removal, which is a separate owner approval. |
| Model the Domain / Foundational Thinking | Each page's derivations live in one pure, unit-tested module (as `lib/overview.ts` does), in integer cents, before any UI. |
| Sequence Verifiable Units | One phase is one branch and one PR. Each commit inside it is green on types and unit tests. Each phase ends at a gate with fixed evidence. |
| Test Behavior, Not Implementation | Tests assert what a person sees: figures, totals that reconcile across pages, keyboard reach, redaction. |
| Prove It Works | Every gate includes fixture captures at five widths and a read-only look at the owner's real data in the browser pane. |

## Ground rules

- Each phase branches from current `main` after the previous phase merges, and merges only with owner approval. Record merges in the [observation log](console-rollout.md#default-switch-observation) while observation runs.
- Read [SYSTEM_INTEGRITY.md](../../SYSTEM_INTEGRITY.md) before any database work. Never reset or write to the default local database. Browser specs use the fictional fixture (`app/e2e/fixtures/console-review.ts`).
- All application-data writes stay on existing Edge Functions. No phase adds a write path unless the owner approves it.
- Money is integer cents, formatted only through `fmtCents()` / `consoleMoney()`. Positive is inflow.
- Classic stays available and unchanged. Console work builds Console-only components.
- Each phase updates `INDEX.md`, adds one line to `AGENTS.md` Recent changes, and updates this file's [Latest handoff](#latest-handoff).
- Investments, Super, Tax time and Reports are prototype-only pages outside `MVP_SCOPE.md`. They are out of scope.

## Shared gate evidence

Every phase gate needs all of the following. A phase lists any additions.

1. From `app/`: the six `tsc` configs in `AGENTS.md`, `npm test`, `npm run build`.
2. Console Playwright on fixture data (`npx playwright test --config playwright.console.config.ts`) for the specs the phase touches, on Desktop, Phone and WebKit, with the dev server on 5320 (`halcyon-console-e2e` in `.claude/launch.json`).
3. The rendered leftover audit (`app/e2e/fixtures/console-leftovers.ts`) passes on every page the phase touches: focus ring, module title token, control variant, signed colour, dates, casing. Plus axe.
4. Captures at 320, 390, 768, 1024 and 1440 into `docs/design/captures/console-v2-<phase>/`, including one capture with balances hidden. No width scrolls sideways.
5. Redaction hides every amount, axis label, bar length and chart line on the page.
6. Keyboard: every control is reachable, `FocusRow` arrows still move between modules, and focus returns to the opener after a dialog closes.
7. A read-only look at the owner's real data on 5320 in the browser pane. Nothing is clicked that writes.
8. Figures that appear on two pages reconcile (for example Spending's month total and Overview's Spent in the month).

## Phases

### Phase 0 · Land the Overview (done 7 December 2026)

PR #21 merged as `97397f6` with owner approval, before observation ended. `console-v2-plan` is rebased onto it. Phase 1 builds on `console-v2-plan`, so its PR also carries the prototype export, this plan and the merge records.

- Merge PR #21 after observation ends on 10 December 2026, with owner approval.
- Rebase `console-v2-plan` onto `main`.
- **Checkpoint:** `main` contains `lib/overview.ts`, `ConsolePills.tsx`, `IconChip.tsx` and `console-overview.css`. Shared gate items 1 and 2 pass on `main`.

### Phase 1 · Shared Console foundation (done 8 December 2026)

Build once what every later phase needs. No page content changes yet, only material and parts.

- **Material.** Move the v2 glass (20px radius, gradient, inset highlight) from `.console-overview [data-console-surface]` to `ConsoleModule` and `GlassSurface`, so every hub gets it. Keep the flat fill for Balanced and Reduced effects tiers.
- **Module title token.** Change `--console-module-title` from 400/19 to 300/20 (D1). The audit compares titles with the token, so both sides move together.
- **Parts, generalised from the Overview:**
  - `ConsoleRow`: icon chip, name and meta, signed amount, optional action. From `console-overview-row`.
  - `ConsoleStat`: label and 200/300 figure.
  - `ConsoleMeter`: one meter replacing `console-overview-meter`, `console-card-meter` and `console-holding-share`.
  - `ConsoleEmpty`: one empty state replacing `console-overview-empty`, `console-plan-empty` and `console-empty`.
  - `SignedAmount`: `consoleMoney` plus `data-sign`.
  - `ConsoleSelect`, `ConsoleSwitch`, `ConsoleButton`/`ConsoleLink`: Console-only controls that carry `--console-control-variant: console`.
  - `ConsoleLineChart` and `ConsoleBarChart`: lift the net-worth chart's monotone line, bars, readout, scrub keys and values table out of `OverviewNetWorth.tsx` so Spending, Income and Accounts reuse them.
  - `IconChip` looks for goal, bill, budget category and every account type.
- **One ease.** Retire `--ease-glide` in Console CSS for `cubic-bezier(.16,.9,.2,1)`.
- **Amber sentences.** Give `text-warn` a Console treatment so warnings read as text with an icon, not coloured sentences.
- **Lever.** Move the capture script from the session scratchpad into `app/e2e/console-capture.spec.ts` (skipped unless `CONSOLE_CAPTURE_DIR` is set), parameterised by route and region.
- Migrate the Overview to the extracted parts and delete the Overview-only copies.

**Checkpoints (one commit each):** parts plus unit tests → Overview migrated with no visual change → material and token → capture spec.

**Verification:** shared gate. Overview captures match PR #21's captures except for the deliberate token change. Before-and-after captures of every hub show only the material change.

### Phase 2 · Spending (`/expenses`) (size L, two PRs)

The prototype's Spending page maps onto today's Expenses hub, which already has Analytics and Recurring tabs. Keep the route and the separate Income, Bills and Ledger pages. Rename the Home tile and hub title to "Spending" (D2).

**2A · Analytics**

- Hero: spent in the range, with strip figures for change against the comparison period, daily average, transaction count (from `Facet.expense_count`) and largest purchase (one PostgREST query, no migration).
- Filters in Console controls: a date menu with This month, Last month, 30, 90 and 180 days and a checked custom range; an accounts menu limited to cash and credit accounts, showing each account's amount; a removable category chip; Reset.
- Comparison: "This month" compares with the same days last month through a second `cashFlow()` read, as Overview does. Other ranges compare with the previous equal span, and the label says so.
- Spending over time: `ConsoleBarChart` by day, or by week past 35 days, with a dashed average line, scrub readout and values table. One series, not stacked by account (D3).
- By category: chip rows with this period's bar, a tick for the comparison period and a signed change. Clicking a category focuses the page on it. This replaces `ExpenseChangesCard` and the React Flow `ExpenseFlowCard` in Console (D4).
- By day of week: average per weekday and one plain sentence. From day buckets, with an extra day-bucket read when the range is over 45 days.
- Transactions: `ConsoleRow` list over `expensePage`, newest first, with search and the drawer. A link hands off to `/ledger` with the same filters for other sorts.
- Delete: Expenses' `consoleStyle` branches and the Console paths of `ExpenseTrendCard`, `ExpenseChangesCard`, `ExpenseFlowCard`, `ExpenseScopeBar` and `TransactionsPanel` that no Console page still uses.
- Pure module `lib/spending.ts`: ranges, comparison windows, weekday averages, category comparison, daily average.

**2A as built (8 December 2026).** One `cash_flow_report` read by day serves the chart and the weekday averages at every range, so there is no extra day-bucket read; weeks are summed from days in `lib/spending.ts`. The comparison is always a second read of the comparison window with the same accounts and category. Opening Spending from the Home tile keeps Home's 30-day range so the hero figure hands over unchanged; a direct visit or the Overview link opens This month. The Ledger hand-off generalises Ledger's income scope to `source: 'spending'` (accounts, dates, category, kind Expense). `ConsoleMenu` is the new Console filter popover. The account menu reads each account's spend only while it is open.

**2B · Recurring**

- Hero strip: per month, due in the next 30 days, subscriptions, paid in the range.
- Price-change notice from `Series.charges` when the latest charge differs from the expected amount, with a button that opens `RecurringSeriesDialog`.
- Next 30 days: a timeline of dots sized by amount and coloured by type, keyboard reachable, from the `planBills` projection.
- Recurring spend by month: six months stacked by type (housing, bills, subscriptions, transport) from `Series.charges`.
- Recurring charges: `ConsoleRow` per series with a change badge, a six-charge sparkline, next date, amount and monthly equivalent, with type pills.
- Keep every existing workflow: review candidates, dormant and untracked series, and manage and undo through `manage-recurring-series`. Restyle `RecurringDirectory` and `BillingCalendar` for Console instead of dropping them.

**Additional verification:** Spending's This month total equals Overview's Spent in the month for the same day. The Bills notice from Control Centre still opens the Recurring tab. Update `console-analysis-hubs`, `console-phase-five`, `console-owner-fixes`, `console-phase-six` and `console-phase-six-b` specs to the new structure.

### Phase 3 · Accounts (size L)

- **Picker:** a glass trigger with the account's chip, name, meta and balance, opening a listbox popover; previous and next buttons; `[` and `]` keys; "Account N of M · synced X ago". Replaces the Classic `Select`.
- **Hero:** stays the selected account's balance (D5), with a 30-day change from `accountFlow`. Pass `entry` so Home's account card hands off into the hero.
- **Card art** with type and masked number (D6). Needs a read of `account_identifiers`, an existing table readable under RLS. No migration.
- **Facts by account kind:** 30-day in and out for cash and savings; amount owed, available credit and a credit-used meter for credit cards. Add `credit_limit` to the `readAccounts` select (no migration). Credit owed is negated at display time only.
- **Balance history:** `ConsoleLineChart` over the 12 monthly closing balances from `movements()`, with 3M, 6M and 12M. No daily history (D7).
- **Money in and out:** six months of paired bars from `movement_history`'s `observed_in_cents` and `observed_out_cents`. Widen the TypeScript type in `reports.ts`; the SQL already returns them. Credit cards show this module only if the figures are non-zero for them; otherwise hide it.
- **Where it went:** category bars from the existing account flow read.
- **Coming up from this account:** bills from `planBills` filtered by funding account. No projected balance.
- **Transactions:** `ConsoleRow` list with All, In and Out pills (`p_account_flow`), existing search, day headers with each day's net, the drawer. No running balance (D7).
- **Actions that exist:** Edit account, Sync now (provider accounts, reusing the `EditAccountModal` flow), Connect bank, Add account, Import statement (preselect the account in Ingestion through router state, a small client change). Dropped: Transfer, Pay someone, Freeze, Move money, Make a payment.
- **Investment accounts** keep the orb and `InvestmentAccountActivity`, restyled. Fix its table leaking amounts under redaction.
- **Account dialogs** (`AddAccountModal`, `EditAccountModal`, `ConnectBankModal`): Console glass, sentence-case titles, Console controls.
- Pure module `lib/accountView.ts`: kind facts, credit meter, range slices, day groups.

**Additional verification:** each account kind (Liquid, Savings, Credit Card, Invest, Debt, Loan) renders without empty modules. Holdings on Overview and the picker show the same balances. Update `console-analysis-hubs` and `console-owner-fixes` account specs.

### Phase 4 · Income (size M)

- Apply Phase 1 and Phase 2 parts: Console controls for filters, `ConsoleLineChart` for the trend, category bars in place of `AllocationDonut`, `ConsoleRow` for income activity.
- Keep Strategic projections and its link from Goals.
- Delete Income's `consoleStyle` branches and its Console-only CSS that nothing else uses.

### Phase 5 · Goals and Bills (size M)

- **Goals:** stat row (active goals, total saved, total target); one row per goal with an icon chip, saved of target as a figure, target date and a meter, replacing the whole-sentence figure. No contribution history (the app measures goals from balances) and no pace estimate unless Strategic projections can supply it cheaply (D8).
- **Bills:** stat row (next due, due in 14 days, paid this month); rows with icon chips and due dates; a Paid history from `Series.charges`. No autopay. No "covered by your balance" line (D9).
- Restyle `PlanningGoalDialog` and `RecurringSeriesDialog` for Console. Writes stay on `manage-planning` and `manage-recurring-series`.
- Update `console-phase-six-c` specs (`data-plan-goal`, `data-plan-bill`).

### Phase 6 · Workflow pages (size L, four PRs)

These keep the compact `WorkflowHub` header (D10): they are tools, not dashboards.

- **6A · Ledger, transaction drawer and review dialogs.** Ledger rows become `ConsoleRow`; the view switcher becomes `ConsolePills`; Console search and select; restyled pager. The drawer uses the shared ease, a 300-weight title, a signed amount and Console controls. Restyle BulkCategory, CategorizationReview, ClassificationRules, BulkClassification and TransactionSplitEditor. Delete `LedgerView`'s and the drawer's Console branches.
- **6B · Budget.** A Console-only Budget shell with the shared hero: Spent, Remaining and Daily allowance (remaining divided by days left in the period, D11), a used ring, the existing category cards, attention items as rows, and the forecast as one sentence. Restyle the shared Budget subpanels and `budget.css` for Console: no accent washes, no 700/800 headings, warnings as text with an icon. Classic Budget is untouched. Run the Budget browser suites named in `app/CLAUDE.md` on their own disposable stacks.
- **6C · Ingestion and Transfers.** Console step strip, drop zone and staging table without uppercase badges or accent washes; format the raw `reconciliationDate`; upload history as `ConsoleRow`. Transfers panels and `OskoLinker` restyled; replace the Console-only `window.confirm` with a Console dialog.
- **6D · Settings, Control Centre and Home polish.** Settings cards in Console glass with Console controls; the appearance choice as `ConsolePills`. Control Centre notice cards in glass. Home cards get icon chips for Budget, Goals and Bills.

**Additional verification:** the leftover audit runs clean on Settings, Budget, Ledger, Ingestion, Transfers and Plan with no CSS-level neutralising left for `.uppercase`, `.micro` or the accent remap on those pages.

### Phase 7 · Close-out (size S)

- Remove the Console CSS that only neutralised old markup (`.uppercase`, `.micro`, `.budget-eyebrow` overrides, the accent-to-white remap) once no Console page renders that markup.
- Full Console Playwright run, full captures, docs.
- Hand the owner a list of `consoleStyle` branches and Classic components that only Classic still uses, as input to the separate Classic removal decision.

## Decisions for the owner

The owner confirmed every recommendation below on 7 December 2026. Each answer is now the decision.

| # | Decision | Answer |
| --- | --- | --- |
| D1 | Module title weight 300/20 everywhere instead of 400/19 | Yes. It matches the prototype and the Overview. |
| D2 | Rename the Expenses tile and hub title to "Spending" (route stays `/expenses`) | Yes. The tile already says "Spending and recurring costs". |
| D3 | Prototype features that need new database work: top 8 merchants, "include rent" switch, spending stacked by account | Leave them out now. Offer them later as one migration batch if wanted. |
| D4 | Replace the React Flow category diagram with category bars in Console | Yes. Bars with a comparison tick read faster. Classic keeps its diagram. |
| D5 | Accounts hero shows the selected account, not a total of all accounts | Selected account. Overview already shows the totals. |
| D6 | Card art with a masked account number on Accounts (one extra read, no migration) | Yes. The extra read is accepted. |
| D7 | Daily balance history and "balance after" on each transaction (both need a new RPC and migration) | Leave out. Monthly history and transactions without running balances. |
| D8 | Goal pace estimate ("covered by early June") | Only if Strategic projections can supply it without a new model. Otherwise leave out. |
| D9 | Bills "covered by your everyday balance" line | Leave out. It can mislead when other bills draw on the same account. |
| D10 | Budget, Ledger, Ingestion, Transfers and Settings keep the compact workflow header | Yes. Budget is the exception and gets the hero (6B). |
| D11 | Budget daily allowance = remaining divided by days left in the period | Yes, labelled "per day for the rest of the period". |
| D12 | Phase order 1 → 2 → 3 → 4 → 5 → 6 → 7, one PR per phase (two for Spending, four for workflow pages) | Yes. |

## Risks

- **Observation and Classic.** Classic remains selectable, so shared components keep their Classic paths. Deleting them belongs to Classic removal.
- **Budget size.** Budget is the largest surface (about 70 coloured-text uses across 25 files). 6B may need splitting again at its first checkpoint.
- **Credit cards in movement history.** `observed_in_cents` and `observed_out_cents` are only non-zero for Liquid and Savings under the cash metric. Phase 3 must check credit cards before showing Money in and out for them.
- **Provider accounts.** Sync, Extend history and Disconnect live in `EditAccountModal`. A mid-flow `refreshData()` unmounts modals (see `INDEX.md`). Sync now must reuse that flow.
- **Stale data.** The owner's real data had no settled transactions after 30 September 2026 on 7 December. Empty states must read well, and gates must not mistake them for bugs.

## Latest handoff

- **Date.** 9 December 2026.
- **Branch.** `codex/console-v2-spending-analytics`. Local and remote `main` both point to `f11b358`, the Phase 1 merge. GitHub shows PR #21 merged, and `main` contains `app/src/lib/overview.ts`. Phase 2a is local with no PR.
- **Last green commit.** `090a215` passed all six type checks, 807 unit tests and the production build. The Phase 2a implementation ends at `846965c`.
- **State.** Phase 2a Analytics is implemented. Reconciliation across account types, the read-only real-data review (gate item 7) and the owner-approved merge are pending. Phase 2b Recurring starts from `main` after that merge.
- **Fixture recheck on 9 December.** All 22 selected checks passed on port 5320 across Desktop, Phone and WebKit. The run covered Spending filters, focus return, axe and the rendered audit, redaction, Ledger hand-off, the Bills notice and both prior failures. The Playwright browsers needed to launch outside the shell sandbox. The fixture intercepted database requests.
- **Full fixture suite on 8 December.** Desktop, Phone and WebKit had 229 passes, 31 skips and two failures. Ambient pause and Quiet alerts both passed when retried individually. CI awaits a PR.
- **Captures.** The committed Spending captures are in `docs/design/captures/console-v2-2a/expenses/`. The recheck passed at all five widths, including redaction and horizontal overflow. In the This month capture, the fixture's fixed report total includes a 31 October expense that the chart drops. This accounts for the different daily averages in the hero and chart.
- **Reconciliation.** Overview's spending reads include every account. Spending limits its reads to Liquid, Savings and Credit Card accounts. The fixture's expenses all come from one Liquid account, so the passing This month comparison does not cover expenses outside Spending's scope.
- **Next step.** Agree on the account scope for the two figures and verify the comparison with an expense outside the cash and credit accounts. Review the Phase 2a captures and complete the real-data check with the owner signed in. Keep the branch local until the owner requests a push or PR. Branch Phase 2b from current `main` once Phase 2a merges with owner approval.
- **Open questions.** Should Overview's spending figure use the same cash and credit accounts as Spending, or should both defaults include every account? May Phase 2a be pushed and opened as a draft PR once its gate is complete? All Phase 2b design decisions are confirmed. The separate Home tile question remains open. It currently keeps the Home preview's last-30-days range. A direct Spending visit defaults to This month.
- **Owner decisions:** D1 to D12 are confirmed. The Overview keeps its hero and compares the same days last month. Allocation groups are Everyday, Savings and Investments.
- **Fixture setup:** Set `VITE_SUPABASE_URL=http://127.0.0.1:54321`, `VITE_SUPABASE_ANON_KEY=fictional-console-ci-key` and `VITE_BUDGET_V1_ENABLED=true` for the Vite fixture server. The owner's dev server runs on 5300. The untracked `.agents/skills/provider-coverage-verify/` belongs to the owner.

## Fresh-session resume prompt

Paste this into a new session to continue:

```text
/pstack:poteto-mode
Continue the Console v2 rollout in /Users/joel/Developer/fin-app.

1. Read AGENTS.md, app/CLAUDE.md, CURRENT_STATUS.md and SYSTEM_INTEGRITY.md.
2. Read docs/design/console-v2-plan.md in full, especially "Latest handoff" and "Decisions for the owner". Check out the branch it names (git switch console-v2-plan, or the phase branch listed there).
3. Check the real state before acting: git log --oneline -10, gh pr view 21 --json state,mergedAt, and whether main contains app/src/lib/overview.ts.
4. Do only the next unchecked phase in the plan. Do not start a phase whose decisions are unanswered; ask me instead.
5. Follow the plan's ground rules and shared gate evidence. Never write to the default local database. Browser checks use the fixture on port 5320.
6. When you stop, for any reason, update the plan's "Latest handoff" section (date, branch, last green commit, next step, open questions) and commit it before ending.
```
