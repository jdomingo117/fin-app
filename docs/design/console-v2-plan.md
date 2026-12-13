# Console v2 · prototype design across the remaining pages

Proposed and confirmed 7 December 2026. **Status: confirmed. See [Decisions](#decisions-for-the-owner) for the account scope agreed on 9 December.**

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
- Filters in Console controls: a date menu with This month, Last month, 30, 90 and 180 days and a checked custom range; an accounts menu that defaults to all accounts and can narrow to selected cash and credit accounts, showing each listed account's amount (D13); a removable category chip; Reset.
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

**2B as built (9 December 2026).** The Recurring tab reads the viewport's shared recurrence read and the same account menu as Analytics; the date menu sets only "Paid in this range". The hero becomes Recurring per month, with Due in the next 30 days, Subscriptions and Paid in this range. `lib/recurringView.ts` derives the type (Home is housing, Transport is transport, Lifestyle streaming, software, memberships and gaming are subscriptions, everything else is a bill), projects charges from each series' next expected date so a weekly series appears each week, and splits six months of charges by type. The detector only flags a price step of 12% or more, so the price notice and row badge also read a step from `Series.charges`: the latest run of equal charges differs from at least two equal charges before it. The plan's own ground rule keeps Classic unchanged, so Console does not restyle `RecurringDirectory` or `BillingCalendar`: Next 30 days replaces the calendar, Recurring charges replaces the directory rows, and Not in your totals keeps dormant, untracked (resume through Manage) and possible series, showing six possible series until asked for all. Funding accounts appear in each row's meta instead of a breakdown card. Manage and Undo moved into `useSeriesManager`, shared with Bills. Captures are in `docs/design/captures/console-v2-2b/`.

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

**3, first half, as built (9 December 2026).** `lib/accountView.ts` and its tests hold the account kind (Liquid is cash, Savings savings, Credit Card credit, Debt and Loan debt, Invest invest), 30-day income and spending (spending is the gross outflow, as Spending and the Overview count it), the credit meter, the account order, 3M/6M/12M slices and day groups. `accountFlow` excludes transfers, so the 30-day figures are labelled income and spending, not money in and out; the hero names the net "Income less spending · last 30 days". Every movement, transfers included, belongs to the second half's Money in and out module. The picker lists everyday accounts, then savings, cards, loans and debts, then investments, by name within each, and opens on the first. It reuses `ConsoleMenu` (a popover of buttons with `aria-current`, like Spending's menus) rather than an ARIA listbox; its styles moved into `console-parts.css`, and closing after a choice always focuses the trigger, which WebKit skipped. Cards and loans show "amount owed" in the hero, the facts module and Balance history, negated for display only. Their chart states the change in words ("$1,200 more owed than in Jun") instead of a signed colour, through `ConsoleLineChart`'s `changeLabel`. Card art replaces the orb for every kind except Invest. A Home account card passes its own name and balance boxes as the hand-off origin; the Accounts tile does not hand off, because Home's hero shows cash assets. `e2e/console-accounts.spec.ts` covers the first half; `e2e/fixtures/console-accounts.ts` adds a fictional credit card, a loan and saved numbers through the reply override.

**3, second half, as built (10 December 2026).** Money in and out (`c101435`) pairs six months of `movement_history`'s `observed_in_cents` and `observed_out_cents`, transfers included, for cash and savings only: the cash metric leaves cards, loans and debts at zero, so the module is hidden for them. Savings titles it "Deposits and withdrawals". Where it went (`eba1393`) ranks the 30-day `accountFlow` categories, six named and Other, and Coming up sits at its foot with the active bills funded from this account, left out when there are none. Transactions (`f276c4a`) pages `ledger_page` by whole days with each day's net, All, Income and Spending pills on `p_account_flow` (transfers excluded, as the owner confirmed on 10 December), search and the drawer. The actions (`19bc9fe`) are Edit account, Sync now for provider accounts (through `EditAccountModal`'s `startSync`), Import statement (Ingestion with `state.accountId`), Connect bank and Add account. Investment accounts (`ee8209e`, `44cfd1c`) render `InvestmentModules.tsx`: the value chart on `ConsoleLineChart` with contributions in its values table, the holding as `ConsoleStat`s with Refresh price, activity as `ConsoleRow`s with a pager, and tax-time rows with the AMMA status select. Their reads moved to `useInvestmentActivity` and `useInvestmentTaxRecords`, so the Classic components lost their Console branches. With balances hidden every amount, unit, price, chart line and tax total reads Hidden. The three account dialogs (`eee22d8`) are Console sheets with sentence-case titles and Console controls; Classic renders them as before. The subtraction (`d7a4644`) deleted `Bar`'s `consoleStyle` path (no caller), the Line/Bar chart-switch styles and a Console check in Classic Accounts. `AllocationDonut`, `Area` and `Ledger` keep their `consoleStyle` paths because Console Income still uses them; Phase 4 deletes them. Verification (`a8623ae`, `d40da04`) adds a fictional Debt account and an investment holding to the fixture, tests that every kind fills each module, that Holdings on the Overview and the picker show the same balances, and that a cash account, a card and the investment account pass the leftover audit and axe, and commits the captures.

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

**5 as built (merged 11 December 2026, `175e517`, PR #27).** `goalTotals` in `lib/consolePlan.ts` counts each account once for Total saved, which the owner accepted. Total target sums the measurable active goals. There is no pace estimate (D8), because Strategic projections would need a new per-goal model. Goals and Bills show stat rows over `ConsoleRow`s. Bills' Paid history and Spending's Recurring "Paid in this range" both use `paidCharges`, so the two pages count the same charges. `PlanningGoalDialog` and `RecurringSeriesDialog` render as Console sheets, and Classic renders them as before. `FocusRow` scrolls a module into view only on keyboard focus, because a WebKit click on a scrolled module lost the click. The fixture is `planReplies` in `app/e2e/fixtures/console-plan.ts`. Captures are in `docs/design/captures/console-v2-5/`.

### Phase 6 · Workflow pages (size L, five PRs)

These keep the compact `WorkflowHub` header (D10): they are tools, not dashboards.

- **6A · Ledger, transaction drawer and review dialogs.** Ledger rows become `ConsoleRow`; the view switcher becomes `ConsolePills`; Console search and select; restyled pager. The drawer uses the shared ease, a 300-weight title, a signed amount and Console controls. Restyle BulkCategory, CategorizationReview, ClassificationRules, BulkClassification and TransactionSplitEditor. Delete `LedgerView`'s and the drawer's Console branches.
- **6B · Budget.** A Console-only Budget shell with the shared hero: Spent, Remaining and Daily allowance (remaining divided by days left in the period, D11), a used ring, the existing category cards, attention items as rows, and the forecast as one sentence. Restyle the shared Budget subpanels and `budget.css` for Console: no accent washes, no 700/800 headings, warnings as text with an icon. Classic Budget is untouched. Run the Budget browser suites named in `app/CLAUDE.md` on their own disposable stacks. 6B lands as two PRs, 6B-1 (Overview) and 6B-2 (workflows); see the [6B checklist](#6b-checklist).
- **6C · Ingestion and Transfers.** Console step strip, drop zone and staging table without uppercase badges or accent washes; format the raw `reconciliationDate`; upload history as `ConsoleRow`. Transfers panels and `OskoLinker` restyled; replace the Console-only `window.confirm` with a Console dialog.
- **6D · Settings, Control Centre and Home polish.** Settings cards in Console glass with Console controls; the appearance choice as `ConsolePills`. Control Centre notice cards in glass. Home cards get icon chips for Budget, Goals and Bills.

**Additional verification:** the leftover audit runs clean on Settings, Budget, Ledger, Ingestion, Transfers and Plan with no CSS-level neutralising left for `.uppercase`, `.micro` or the accent remap on those pages.

#### 6A checklist

One commit per item. Each commit passes the six `tsc` configs and `npm test`. Classic Ledger renders as before, and every write stays on the Edge Functions it uses today. The prototype's Spending ledger (`Main.dc.html`, "Transactions ledger") is the reference. It is a table with Date, Merchant, Category, Account and Amount columns, a search field, and no day groups.

- [x] a. **Split the Console Ledger out of `LedgerView`.** Move the Ledger's state, reads and actions into one hook, `useLedgerWorkspace`, and the drawer and dialogs it opens into one `LedgerDialogs` component. `LedgerView` renders the Classic page with every `consoleStyle` choice resolved to its Classic side. `views/ledger/ConsoleLedger.tsx` renders today's Console markup, moved without change. After this item `LedgerView.tsx` has no theme check. The Console Ledger cases in `console-workflows.spec.ts` and the Ledger hand-off in `console-analysis-hubs.spec.ts` pass unchanged.
- [x] b. **Derivations.** `lib/ledgerView.ts` and its tests hold the Console view table (each view's label, filter and count key), the "More views" list, a row model (name, meta, Review, Split and Pending flags, category source), the page label ("Page N of M") and the selection summary text. Amounts stay integer cents and are formatted only through `SignedAmount`.
- [x] c. **Ledger rows as `ConsoleRow`.** Each row has a transaction icon chip, the merchant, a meta line and a signed amount, and opens the drawer. `ConsoleRow` gains a slot outside its button for the selection checkbox, styled for Console. In a container 740px or wider, the row shows Date, Transaction, Account, Category and Amount columns under a header, as the prototype does. In a narrower container, account, date and category move to the meta line. Arrow keys, Home and End still move between rows. With balances hidden, every amount reads Hidden.
- [x] d. **View switcher as `ConsolePills`.** All, Never categorised, Needs attention and All uncategorised are pills that show their counts. `ConsolePills` options gain an optional count. More views opens a `ConsoleMenu` with the other views, and its trigger names the current view when that view is one of them. The "previous filters were cleared" notice is a text line with a Restore link, with no accent wash.
- [x] e. **Console search and select.** Search uses the Console search field with an icon, as Accounts and the prototype do. Account, category and kind use `ConsoleSelect`. The Spending and Income scope notice is a text line with a Clear link, with no accent wash.
- [x] f. **Pager and selection bar.** Previous, Page N of M and Next use `ConsoleButton`, as Accounts does. Select page, Select all matching, Correct categories, Review selected, Edit attributes and Clear all are Console buttons. The selection count and the 500-row limit are plain status text with no uppercase.
- [x] g. **Drawer.** In Console, `TransactionCategoryDrawer` renders on the sheet surface. It slides in with the shared Console ease instead of the spring, and it shows a 300-weight title, a `SignedAmount` that honours redaction, `ConsoleSelect` fields, Console buttons and sentence-case labels. `TransactionSplitEditor` inside it follows the drawer. Every Console caller gets this drawer: Ledger, Spending, Income and Accounts. Classic renders the drawer as before. `protectDraft` keeps its draft-protection behaviour and stops choosing styles.
- [x] h. **`BulkCategoryDialog`.** Console sheet, sentence-case title, Console controls, impact preview amounts through `SignedAmount` with redaction, warnings as text with an icon. Classic unchanged.
- [x] i. **`BulkClassificationDialog`.** The same treatment as h.
- [x] j. **`CategorizationReviewDialog` and `CategorizationReviewActions`.** The same treatment as h, for the preview dialog, the review toolbar and its setup dialog.
- [x] k. **`ClassificationRulesDialog`.** The same treatment as h.
- [x] l. **Subtraction.** Delete the Console CSS that only neutralised old Ledger and drawer markup: the `.console-ledger-detail` overrides for `.uppercase` and `.micro`, the old `[data-console-ledger-row]` column rules, `.console-ledger-views` and any `console-transaction-detail` rule the Console drawer no longer needs. Delete the drawer's `console-ledger-detail` class. Nothing in `LedgerView` or the drawer neutralises Classic markup for Console after this item. `.console-ledger-views` stays, because it lays out the Console pills and the More views menu.
- [x] m. **Gate.** The shared gate evidence, with these additions. `e2e/console-ledger.spec.ts` covers rows, views, search and selects, the pager, selection, redaction, keyboard reach and focus return, and runs every Ledger dialog through the leftover audit and axe on Desktop, Phone and WebKit. The capture spec gains a Ledger route with `top`, `rows` and `detail` regions, and the captures go to `docs/design/captures/console-v2-6a/`. The full Console suite runs on 5320. The real-data look is read only. Ledger's matching count for a Spending hand-off equals the Spending transaction count for the same range and accounts.

#### 6B checklist

**Split.** Budget is too large for one reviewable PR. It has 464 KB of source in 40 files, and five separate surfaces: the Overview tab, My plan, Look back, the Settings panel, and setup with assistance and coverage. 6B therefore lands as two PRs.

- **6B-1 · Budget Overview** (merged as `fbbc9d7`) covers items a to g, the Overview part of h, and the parts of i and j that belong to them. It covers everything the Overview tab shows, so the Overview hides every amount when balances are hidden.
- **6B-2 · Budget workflows** covers the rest of h: My plan and its sheet, Look back, the Settings panel, every `BudgetTaskPanel` task and its form, and setup, the saved draft, assistance and coverage. It also deletes the rest of i, which is the bridge and every Budget neutraliser.

Before 6B, Console Budget showed every amount when balances were hidden, and so did Classic, because `BudgetValue` and inline `fmtCents` text carry no `tabular-nums` blur. 6B-1 fixes this for the Console Overview. In Console, `BudgetValue` reads Hidden. Text formatted inline on My plan, Look back and the task panels stays visible until 6B-2 rebuilds those surfaces.

The shell moves from `WorkflowHub` to `ConsoleHub` in 6B-1. Content that 6B-2 restyles still depends on rules scoped to `.console-workflow-hub`. A wrapper class, `console-budget-workflows`, joins those selectors in 6B-1, so that content looks exactly as it does today. 6B-2 deletes the wrapper and its selectors.

**Reference.** In the prototype (`Main.dc.html`), the opened Budget hub is the generic hub template. It has three stat cards (Spent, Remaining, Daily allowance), an activity list that opens with an alert row ("close to its limit · $X left"), and category cards. Each card shows a name, "$X of $Y", a percentage and a meter. The Home hero adds a used ring and a one-sentence summary ("spent X of your Y budget. At this pace you finish Z under."). Copy the structure, never the figures.

**Rules for every item.** One commit per item. Each commit passes the six `tsc` configs and `npm test`. Classic Budget renders as before. Every write stays on `manage-budget` and the other Edge Functions it uses today. No figure changes meaning. Each Console figure comes from `budgetPresentation` and carries that value's qualification, never a zero for a missing value.

- [x] a. **Split the Console Budget out of `Budget.tsx`.** Move the view-local state and actions into one hook, `useBudgetWorkspace`. The hook holds the view (`overview`, `plan` or `history`), the assistance, settings, coverage and setup panels, `outdated`, `editPlan`, `focusSection` and focus after a save. Move `BudgetEditor`, `SavedDraftReview`, the entry screen and `AccountScope` into `views/budget/BudgetSetup.tsx`, so both pages render them. `Budget.tsx` renders the Classic page with each `theme === 'console'` check resolved to Classic. `views/budget/ConsoleBudget.tsx` renders today's Console markup, moved without change. The existing Budget cases in `console-workflows.spec.ts` and `console-phase-six*.spec.ts` pass unchanged.
- [x] b. **Console shell.** Budget moves from `workflowHubs` to `expandedHubs` and renders `ConsoleHub` with `id="budget"`. The title is Budget. The period line gives the dates and the day count the hero shows today ("8 days left after today"). Content that 6B-2 restyles sits inside `console-budget-workflows`. The Home Budget tile hands off its "Left for everyday spending" figure to the hero. Back returns to the Budget tile. Loading, error, unavailable, no-plan, paused and read-only states keep their current text.
- [x] c. **Hero figures.** `lib/budgetConsole.ts` derives the figures from `budgetPresentation`. The headline is Remaining, labelled "Left for everyday spending", or "Over the everyday plan" when it is negative, as today. The strip shows Spent and Daily allowance. Daily allowance is the remaining amount divided by `remainingDays`, the count of days after today that the hero, the sheet and the forecast already use (D11), rounded down to a whole cent so it never overstates. It is labelled "per day for the rest of the period". On the final day there are no days after today, so it reads "Last day of the period". When the remaining amount is negative, it reads "Over plan". Outside a current period, and when the remaining amount is unavailable, it shows text, never a zero. Unit tests cover a mid-period day, the first day, the final day, the day after the end, a negative remaining amount, a zero remaining amount, rounding and a stale or partial value. The qualification sentence the hero shows today ("Known activity only", "Previously loaded figures" and so on) stays beside the figures.
- [x] d. **Used ring.** `ConsoleHub`'s percent art shows `everydayBudgetUsed`, the function Overview's "Everyday budget used" already uses. The label names the plan ("N% of the $Y everyday plan used"). The ring is drawn only for a current period with both amounts known. With balances hidden, it draws no progress arc and shows no percent.
- [x] e. **Category cards.** One Categories module shows each category limit, then Other everyday spending, or one card for a pool-only plan. Each card shows the name, spent of planned, what is left or over, and a `ConsoleMeter`. Home's Budget cards and these cards share one progress rule, so the two pages show the same percent. Each card keeps today's carried-over figure and its Move an allowance and Review activity & credits actions. The module keeps Category limits, Add a set-aside fund and Plan a transfer. With balances hidden, every amount reads Hidden and no meter has a length.
- [x] f. **Attention as Console rows.** `useBudgetAttention` holds `BudgetAttention`'s state and its `set_attention` and undo actions. Classic markup does not change. In Console, the missing-activity notice, the unplanned-pay prompt, the funding gap and each budget check are `ConsoleRow`s in one "Needs attention" module, with an icon chip, a name, a meta line, an amount where there is one, and the same actions. Warnings are text with an icon, with no accent wash. Snooze, the review form, Show this again, See all and Undo work as today.
- [x] g. **Forecast as one sentence.** `forecastSentence` in `lib/budgetConsole.ts` turns the forecast into one sentence ("At this pace, everyday spending reaches about $X by 30 Nov, $Y under your $Z plan."). It also covers on plan, over, already over, a provisional future plan, and each unavailable reason from `forecastReadProblem` and `forecastReason`. Console drops the comparison bar. "How this estimate works" keeps the method, the three months, the bills by due date and the pending amount. Unit tests cover each status.
- [x] h. **Subpanels, dialogs and controls.** In 6B-1, the header's period picker becomes `ConsoleSelect`, and its previous, next and Current buttons become `ConsoleButton`. Overview, My plan and Look back become `ConsolePills`. Accounts & settings and Refresh become Console buttons. The Income and allocations disclosure and the recorded figures and guide become Console modules with text warnings. Bills and set-asides, goals and bill suggestions become `ConsoleRow`s in Console modules. Their Adjust, Match activity, Save for something, Add a bill, Review and Undo actions open the same task panels as today. In 6B-2, the rest of the subpanels and every task panel follow (see **Split**).
- [x] i. **Subtraction (6B-1 part).** Delete the Console branches and Console CSS that a–h replace. That covers `BudgetHero`'s, `BudgetPageHeader`'s, `BudgetForecast`'s and `BudgetAttention`'s `consoleStyle` paths, `.console-forecast-unavailable`, the `.console-workflow-hub .budget-hero`, `.budget-page-nav`, `.console-budget-attention` and `.budget-everyday-meter` rules, and the Budget `WorkflowStatus`. Classic markup stays byte for byte, checked by a DOM diff of Classic states before and after.
- [x] j. **Gate.** The shared gate evidence, plus the following. `e2e/console-budget.spec.ts` covers the hero, the ring, the cards, attention rows, the forecast sentence, the period controls, redaction, keyboard reach and focus return. It also checks that the hero's Left for everyday spending equals Home's Budget figure, that the ring equals Overview's Everyday budget used, and that each card's percent equals Home's card. The capture spec gains Budget regions, and captures go to `docs/design/captures/console-v2-6b/`. The Budget browser suites from `app/CLAUDE.md` (`npm run test:budget:release` and `npm run test:golden:budget-candidate`) run on their own disposable stacks. The full Console suite runs on 5320. The real-data look is read only.

#### 6B-2 checklist

6B-2 starts from `main` at `fbbc9d7` on `codex/console-v2-budget-workflows`. Record baseline Classic DOM states before changing the workflows. Each item ends green on the six TypeScript checks and `npm test`.

- [x] a. **My plan.** The plan view and its sheet become Console modules and rows. Inline amounts go through one redacting formatter, as `BudgetItemsConsole` does with `useMoney()`.
- [x] b. **Look back.** Review, carry and the month-by-month table become Console parts. Inline amounts redact. Look back's text leaves the Overview's DOM instead of staying there hidden.
- [x] c. **Accounts & settings.** The settings panel renders as a Console sheet, with focus returning to its opener.
- [x] d. **Task panels.** Every `BudgetTaskPanel` task and form (item, match, move, limits, rollover, frequency) uses Console fields and buttons. Amounts in review steps redact. Before changing the frequency panel, check that unsaved inputs survive refreshes, rerenders and preview changes. A repeat of the intermittent failure at `test-budget-m5-interactions.mjs:86` blocks the gate. Diagnose a repeat before changing input logic. Keep the assertion and timeout.
- [x] e. **Setup.** Setup, the saved draft, assistance and coverage become Console steps.
- [x] f. **Notices.** The save banners, lifecycle and frequency notices become Console warnings and rows.
- [x] g. **Subtraction.** Delete the `console-budget-workflows` bridge and its selectors, the theme branches left in the shared setup and editor components, and every Budget neutraliser.
- [x] h. **Gate.** Run the shared gate on the final implementation. Verify redaction on every Budget screen, including open and closed sheets, disclosures, review steps and the accessibility tree. Compare Classic DOM states before and after. Reconcile Overview, My plan and Look back with the saved model. Check draft preservation, save conflict and lost-response recovery, and frequency-preview inputs. Run the full Console fixture suite on Desktop, Phone and WebKit on port 5320. Run `npm run test:budget:release` and `npm run test:golden:budget-candidate` sequentially on their designated disposable targets with the pinned v2 CLI. Capture the five shared widths and hidden balances in `docs/design/captures/console-v2-6b-2/`. Record skips, failures and missing evidence. Review real data read-only after owner sign-in.

#### 6C checklist

6C starts from `main` at `e6a0d4d` on `codex/console-v2-ingestion-transfers`. Ingestion and Transfers keep the compact `WorkflowHub` header under D10. The prototype (`Main.dc.html`) has no dedicated Ingestion or Transfers screens, so both pages assemble existing Console v2 parts (`ConsoleModule`, `ConsoleRow`, `ConsolePills`, `ConsoleSelect`, `ConsoleButton`, `ConsoleDialogButton`, `ConsoleWarning`, `SignedAmount`, `IconChip` and the `.console-dialog` sheet surface). Classic Ingestion, Transfers and `OskoLinker` stay unchanged. Every commit passes the six `tsc` configs and `npm test`. Every write stays on existing Edge Functions (`analyze-csv`, `upsert-profile`, `categorize-merchants`, `upsert-transactions`, `import-investment-activities`, `delete-upload-batch`, `link-transfers`, `decide-transfer`, `decide-investment-cash-link`).

- [x] a. **Workflow architecture, shared reads/actions and Console confirmation dialog.** Extract shared state/actions cleanly so Classic routes keep zero Console branches: `views/ingestion/useIngestionWorkspace.ts`, `components/transfers/useTransferReview.ts`, a small pure `lib/ingestionView.ts` helper (step derivation, upload history metadata, formatted `reconciliationDate` without altering stored ISO dates) with unit tests, and a reusable `components/console/ConsoleConfirmDialog.tsx` sheet using `useDialogFocus`, Escape/backdrop dismissal with zero writes, and a `busy` guard against duplicate confirms. Record baseline Classic DOM states for Ingestion and Transfers before modifying UI markup.
- [x] b. **Console Ingestion shell and step strip.** Split `views/ingestion/ConsoleIngestion.tsx` from `views/Ingestion.tsx` (Classic-only). Retain the compact `WorkflowHub` dock under D10 (`WorkflowStatus`, `WorkflowSkeleton`), rebuild Target account and Statement upload hosts on `ConsoleModule` surfaces, use `ConsoleSelect` for "Import into", and update the 4-step strip (Target account, Upload, Review rows, Import) without uppercase or Classic accent washes. Preserve `state.accountId` preselection from Accounts and account locking during an active import.
- [x] c. **Console statement upload, drop zone and mapping.** Provide Console styling for `DropZone`, `MappingEditor` and the upload/mapping/processing states of `CSVUploader` and `InvestmentCSVUploader` using Console tokens, `ConsoleSelect`, `ConsoleDialogButton` and `ConsoleWarning` (removing Classic `border-accent`, `--accent-wash`, `.micro` and amber text washes in Console). Classic uploaders remain unchanged.
- [x] d. **Staging table, reconciliation details and human-readable `reconciliationDate`.** Restyle `StagingTable`, `CSVUploader` (staging, balance, success) and `InvestmentCSVUploader` (review, reconcile, success) for Console: sentence-case status tags instead of uppercase badges, `ConsolePills` instead of accent-wash filter chips, `ConsoleSelect` and `ConsoleDialogButton`, human-readable `reconciliationDate` via `useConsoleDayLabel()` (preserving stored ISO dates), `SignedAmount` and complete `useRedactBalances()` redaction across staged rows, investment metrics/tables, reconciliation summary and masked decimal inputs (including accessibility tree).
- [x] e. **Upload history as `ConsoleRow`.** Render Console `UploadHistory` as a list of `ConsoleRow`s with an icon chip, file name, formatted timestamp and counts, undone state, `ConsoleButton` Undo action, and `ConsoleWarning` for errors. Honour balance redaction and keep Classic `UploadHistory` unchanged.
- [x] f. **Transfers panels and existing review, matching and management workflows.** Split `views/transfers/ConsoleTransfers.tsx` from `views/TransferReview.tsx` (Classic-only) on `ConsoleModule` surfaces, keeping the compact `WorkflowHub` header under D10 (`WorkflowStatus`, `WorkflowSkeleton`) and the "How decisions work" companion module with `ConsoleButton`. Preserve rescan, suggested groups, groupless cards, unmatched legs, overflow buckets, auto-linked undo, `QueueNavigation` (with `ConsoleButton` in Console) and `InvestmentCashLinker`.
- [x] g. **`OskoLinker` restyling.** Restyle Console `OskoLinker`, `SuggestedGroupPanel`, `UnmatchedGroupPanel`, `LinkCard` and `InvestmentCashLinker` using Console surfaces, `ConsoleRow`/card layouts, `ConsoleButton`/`ConsoleDialogButton`, `ConsoleWarning` (replacing uppercase ambiguous badges and red/amber wash panels), `SignedAmount` with full `useRedactBalances()` redaction across visible text and accessible names, and Console checkbox styling without Classic accent colours. Classic `OskoLinker` and transfer subcomponents remain unchanged.
- [x] h. **Replace Console `window.confirm` with `ConsoleConfirmDialog`.** Replace every Console confirmation prompt in Ingestion and Transfers (`SuggestedGroupPanel` batch confirm/reject, `ConsoleIngestion` leave-import navigation guard and Console `UploadHistory` undo) with `ConsoleConfirmDialog`. Verify Cancel, Escape and backdrop dismissal trigger zero writes and restore focus, and Confirm performs one write with no duplicate submission. Keep Classic `confirm` unchanged.
- [ ] i. **Subtraction.** Delete obsolete Console branches, selectors and neutralising CSS from `Ingestion.tsx`, `TransferReview.tsx`, `OskoLinker.tsx`, `SuggestedGroupPanel.tsx`, `InvestmentCSVUploader.tsx`, `CSVUploader.tsx`, `console-ingestion.css` and `console-transfers.css`. Retain shared generic workflow neutralisers only where unmigrated pages (Settings in 6D) still depend on them.
- [ ] j. **Verification gate.** Run six `tsc` configs, `npm test` (including sample statement corpus), `npm run build`, relevant ingestion/reconciliation/statement/transfer/OskoLinker suites, full Console Playwright on Desktop, Phone and WebKit on port 5320 (`halcyon-console-e2e`), Classic before/after DOM and workflow comparison, axe and rendered leftover audit across Ingestion and Transfers pages, dialogs and task states, keyboard reach, focus restoration and confirmation cancellation checks, complete balance redaction including accessibility tree, cross-page financial reconciliation, captures at 320, 390, 768, 1024 and 1440 plus hidden balances in `docs/design/captures/console-v2-6c/` with zero horizontal overflow, and read-only real-data review after owner sign-in.

### Phase 7 · Close-out (size S)

- Remove the Console CSS that only neutralised old markup (`.uppercase`, `.micro`, `.budget-eyebrow` overrides, the accent-to-white remap) once no Console page renders that markup.
- Full Console Playwright run, full captures, docs.
- Hand the owner a list of `consoleStyle` branches and Classic components that only Classic still uses, as input to the separate Classic removal decision.

## Decisions for the owner

The owner confirmed D1 to D12 on 7 December 2026 and D13 on 9 December 2026.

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
| D13 | Default account scope for Overview and Spending | Both include every account. |

## Risks

- **Observation and Classic.** Classic remains selectable, so shared components keep their Classic paths. Deleting them belongs to Classic removal.
- **Budget size.** Budget is the largest surface (about 70 coloured-text uses across 25 files). 6B may need splitting again at its first checkpoint.
- **Credit cards in movement history.** `observed_in_cents` and `observed_out_cents` are only non-zero for Liquid and Savings under the cash metric. Phase 3 must check credit cards before showing Money in and out for them.
- **Provider accounts.** Sync, Extend history and Disconnect live in `EditAccountModal`. A mid-flow `refreshData()` unmounts modals (see `INDEX.md`). Sync now must reuse that flow.
- **Stale data.** The owner's real data had no settled transactions after 30 September 2026 on 7 December. Empty states must read well, and gates must not mistake them for bugs.

## Latest handoff

- **Date.** 14 December 2026.
- **Phase 6B-2 merged.** [PR #31](https://github.com/jdomingo117/fin-app/pull/31) passed all five CI checks and was squash-merged into `main` as `e6a0d4d` with owner approval. The default-switch observation window ended on 10 December 2026, so the observation log in `docs/design/console-rollout.md` is closed.
- **Phase 6C branch.** `codex/console-v2-ingestion-transfers` starts from `main` at `e6a0d4d`. Completed: plan (`a90096e`), item `a` (`6ed7ecb`), item `b` (`c2cd997`), item `c` (`6701266`), item `d` (`79e319b`), item `e` (`a94845e`), item `f` (`e83b76d`), item `g` (`1066ce7`), item `h` (replaced all Console `window.confirm`/`confirm` calls in Ingestion and Transfers with `ConsoleConfirmDialog`, updated `console-workflows.spec.ts`). Next item: `i` (subtraction of obsolete Console branches and CSS).
- **Phase 6A merged.** [PR #28](https://github.com/jdomingo117/fin-app/pull/28) had been closed without merging. With the owner's approval it was reopened, its CI passed on all five shards at head `0f5d07c`, and it was squash-merged as `9b7907d`. Main's tree then matched `0f5d07c` exactly.
- **Reliability fix merged.** [PR #30](https://github.com/jdomingo117/fin-app/pull/30) was squash-merged as `c5ffa64` with the owner's approval. Budget readers share one in-flight account activity read, and the rate limiter's retry time leaves room for the next request. It also carries the two release-suite fixes first made on this branch, the Classic pin and the two copy assertions.
- **6B-1 merged.** The owner approved [PR #29](https://github.com/jdomingo117/fin-app/pull/29) and it squash-merged as `fbbc9d7621f30a16a08a66617103ddd1493915ff` on 13 December 2026. Its tree matches PR head `c089b3d`, where all five Console CI shards passed. The [main push run](https://github.com/jdomingo117/fin-app/actions/runs/49093751428) also passed. The observation window ended on 10 December.
- **6B-2 summary (merged as `e6a0d4d`).** `codex/console-v2-budget-workflows` landed My plan, Look back, Accounts & settings, all task panels, setup and notices in Console while keeping Classic unchanged. The throttled-refresh wording, Month by month stale-source retry, intermittent frequency-preview watch item and Phase 6D hard-reload redaction proposal remain preserved below and in [CURRENT_STATUS.md](../../CURRENT_STATUS.md).
- **6B-2 gate.** Code and test verification covers `d15d4e7` plus the narrow Console-only sheet audit fix commit (formatting ISO dates in `BudgetFrequency.tsx`, `BudgetAccountPolicy.tsx` and `BudgetRollover.tsx` via `useConsoleDayLabel`, adding `data-console-record-label` on category-limit rows in `BudgetItems.tsx`, and adding leftover and axe audits across all 16 Budget settings, task and setup states in `e2e/console-budget.spec.ts`). Each browser suite ran sequentially.
  - **Types, unit tests and build.** Verified on the final code in `app/`: all six `tsc` configs pass, `npm run build` passes with the existing large-chunk advisory, and `npm test` passes 927 of 927 tests across 114 files including the sample statement corpus.
  - **Console Playwright.** Full local run on Desktop, Phone and WebKit on port 5320 (`VITE_BUDGET_V1_ENABLED=true`) at `d15d4e7`: 404 passed, 31 skipped and 0 failed in 16.1 minutes. After the sheet-audit fixes and new tests, the 6 new sheet and setup audit cases passed across Desktop, Phone and WebKit (16 settings, task and setup states with zero leftover issues and zero axe violations), and full 5-shard Console CI runs on the final PR head. Lost-response receipt recovery (`e2e/console-workflows.spec.ts`) and unavailable/failed Budget states (`e2e/console-owner-fixes.spec.ts`) passed. The 31 skips are existing project exclusions and the capture spec when `CONSOLE_CAPTURE_DIR` is unset.
  - **Budget release suite.** `npm run test:budget:release` with the pinned v2 CLI passed all 598 durable-boundary integration checks on isolated target `halcyon-budget-m2-022d37b620ae4866` at `d15d4e7`, including `test-budget-m5-interactions.mjs:86`, and removed its disposable resources. Reused across the subsequent Console-only date/attribute fixes, which are no-ops in Classic and proven Classic-identical by the re-run 22-state Classic DOM diff. An earlier release run while the checkout was still changing failed at 483 checks in `test-budget-coverage.mjs:85`.
  - **Golden Budget candidate.** `npm run test:golden:budget-candidate` passed 8 of 8 in 21.1 seconds on isolated target `halcyon-golden-isolated-1797159428440` at `d15d4e7` (provider-disabled mode; live AI refresh remains untested by design). Reused across the Console-only audit fix commit.
  - **Captures.** 31 fictional captures across 320, 390, 768, 1024 and 1440, including hidden balances, refreshed in `docs/design/captures/console-v2-6b-2/budget/` after the frequency date-format fix with overflow checks passing.
  - **Classic preservation.** 22 Classic DOM states re-compared between `main` (`fbbc9d7`) and the final code after the sheet-audit fixes: all 22 states match after excluding transient Framer Motion `translateY` pixel offsets on two hidden `.glass` tiles (`opacity: 0; filter: blur(10px)`).
  - **Frequency-preview reliability.** `test-budget-m5-interactions.mjs:86` kept its original assertion and timeout and passed in the 598-check release run. The new Console regression test (`e2e/console-budget.spec.ts`) passed across Desktop, Phone and WebKit, verifying blank and edited values survive refresh, preview changes and a stale source revision. The single earlier 6B-1 intermittent release failure did not recur, but its root cause remains unknown.
  - **Real data.** Read-only check after owner sign-in on `http://127.0.0.1:5300/budget` (the allowlisted local origin in `supabase/functions/_shared/cors.ts`; port 5320 returns HTTP 403 from local Edge Functions). Overview, My plan and Look back reconciled with zero console errors and zero horizontal overflow at 1440px and 390px. The latest saved period is ended and renders no used ring. Look back unmounted on returning to Overview. Accounts & settings opened as a Console sheet, navigated to account history coverage and back with focus restored, and restored focus to its opener on Escape. With balances hidden via Settings (zero network writes), Overview, My plan, Look back (including the loaded Month by month table) and Accounts & settings showed zero personal `$` amounts and zero meters. No real figures are recorded here.
  - **Observed notes and limitations.** Right after sign-in, background sync bumped `source_revision` so Look back's first Month by month read returned HTTP 409 (`budget_stale_source`), and Month by month's **Try again** button retried with the old snapshot revision until page **Refresh** updated `source_revision` (after which Month by month returned HTTP 200). Confirmed from `fbbc9d7:app/src/components/budget/BudgetMonths.tsx` that this stale-source retry behaviour predates 6B-2; retained as an explicit close-out reliability item without implementation changes in 6B-2. On a hard browser reload, client-side balance redaction resets to off while SPA navigation preserves it; recorded below as a proposed application-wide privacy improvement for owner review in Phase 6D.
- **Scope completed in 6B-1.** The Budget Overview is a Console hub.
  - **Hero.** Left for everyday spending, Spent (or Recorded so far when an account is behind) and Daily allowance (D11), with a used ring for the current period. An ended period reads "Left unspent", or "Went over the everyday plan" when spending passed the plan, and its daily allowance reads "Period ended".
  - **Dock.** The view pills and the period controls.
  - **Modules.** Needs attention as rows, a one-sentence spending estimate, categories as rows, About this balance, Income & allocations, What's recorded so far, How your budget works, bills and commitments, bill suggestions, savings goals and pay without a plan.
  - **Hidden balances.** Every Overview amount reads Hidden, and no meter or ring progress renders. This includes the estimate's method, open or closed, in the accessibility tree too.
  - **Unchanged.** Classic Budget, the financial model and the `manage-budget` write paths.
- **6B-1 gate.** Evidence against the tree rebased onto `c5ffa64`. Each browser suite ran alone.
  - **Types, unit tests and build.** All six tsc configs pass, `npm test` passes 927 of 927 (905 before, plus PR #30's tests), and `npm run build` passes with the existing large-chunk advisory.
  - **Console Playwright.** The full run on Desktop, Phone and WebKit gave 380 passed, 31 skipped and 0 failed in 11.9 minutes. The skips are the suite's existing project exclusions, plus the capture spec, which runs only with `CONSOLE_CAPTURE_DIR` set. The captures are unchanged from before the rebase.
  - **Budget release suite.** Two runs on their own disposable stacks, with `SUPABASE_CLI` set to the pinned v2 CLI. The second passed all 598 checks with exit 0 in 5.6 minutes. The first passed 554, went past `test-budget-workspace.mjs:363`, and stopped at `test-budget-m5-interactions.mjs:86`, described below. Neither run stalled on "Loading your saved budget".
  - **Golden Budget candidate.** `npm run test:golden:budget-candidate` passed 8 of 8 on its own isolated stack, against the combined tree.
  - **Captures.** 31 captures at 320, 390, 768, 1024 and 1440, plus balances hidden, are in `docs/design/captures/console-v2-6b/budget/`. The capture spec asserts no horizontal overflow at each width and no amount, ring progress or meter with balances hidden. They show the current-period fixture, which the "Left unspent" change doesn't touch.
  - **Leftover audit, axe, keyboard and focus.** These run inside the Console suite. Settings, Adjust and the category tasks return focus to their opener on Desktop, Phone and WebKit.
  - **Reconciliation.** The ring and Overview's Everyday budget used share one rounding. Category rows and Home's cards show the same percents. Unit tests cover the hero, its labels and the daily allowance boundaries in integer cents.
  - **Classic.** A DOM diff of 17 Classic states on the fictional fixture is byte for byte the same before and after 6B-1. Rerun against the combined tree with the same dump spec, all 17 are still byte for byte the same.
  - **Real data.** A read-only look after the owner signed in. The latest saved budget is a completed period with no ring, which matches Overview's rule for the current period only. The hero, Categories and Look back agree. Home shows its other-period state. With balances hidden nothing leaked, and there was no overflow. No figures are recorded here.
- **Budget release suite history.** The suite was written for Classic Budget. Since Console became the default on 26 November it had been driving Console, and it failed at 508 checks. Pinning every browser context to Classic took it to 511, where two assertions for copy changed on 24 November stopped it. Pointing them at today's copy let it run through all 598 checks. Both fixes are now in main through `c5ffa64`.
- **Refresh stall at `test-budget-workspace.mjs:363` (fixed in main).** After a save conflict and Refresh, Classic sometimes stayed on "Loading your saved budget". Each refresh made two identical account activity reads, so quick saves reached the read limit, and the limiter's retry time was too early to clear it. PR #30 fixes both. Neither release run since the rebase stalled there.
- **Intermittent failure at `test-budget-m5-interactions.mjs:86` (outstanding Budget reliability item, for review in 6B-2).** In one of the two full release runs on the combined tree, the frequency preview's First budget Everyday field read `100.00` after the test cleared it, for the full 5-second wait. The same run kept the 60 typed into the income field, so the preview itself kept its state. The owner accepted it as a verification exception for 6B-1, given no sign of a new regression or a financial-integrity problem. The test and its assertions are unchanged.
  - **Bounded baseline.** Four runs of `test-budget-durable.mjs --lifecycle --workspace`, the smallest set that reaches line 86, alternating `main` (`c5ffa64`) and this branch. Line 86 passed in all four, 2 of 2 on each side. Three runs passed all 460 checks. The branch's second run stopped after every browser check, at the Edge rollback step: right after the harness restarted the Edge functions, a call returned "name resolution failed" instead of the saved receipt. This branch changes nothing under `supabase/`.
  - **What this does and doesn't show.** Four runs didn't reproduce the failure on either side, so they can't show whether it predates 6B-1. 6B-1 doesn't change `BudgetFrequency.tsx`, `BudgetSettings.tsx`, `BudgetContext.tsx` or the release scripts, but Classic Budget's page around them was reorganised in 6B-1 (`Budget.tsx`, `useBudgetWorkspace.ts`). The cause is not established, and it is not shown to be unrelated to 6B-1.
  - **Where it lands.** 6B-2 item d restyles the frequency task panel. Review this failure there, and treat a repeat as a blocker for the 6B-2 gate.
- **Deferred for close-out.**
  - **Phase 6A copy and layout.** "Correct 1 transactions", "1 candidates", "1 rules", "Current · ai" and "Uncategorized" in the review dialogs. The rules dialog is titled "Rules & review policy" but opened by "Manage category rules". Ledger rows at 320 truncate the merchant and can break a date. The matching and selection counts don't blur with balances hidden. The fixture's categories sit outside the taxonomy.
  - **Budget at 320.** The Overview, My plan and Look back pills wrap to two lines. Nothing overflows.
  - **Month by month stale-source retry (close-out reliability item).** Confirmed from `fbbc9d7:app/src/components/budget/BudgetMonths.tsx` to predate 6B-2. `BudgetMonths.tsx` retries `query-budget` (`action: 'months'`) with the cached snapshot's `source_revision` on **Try again**; when `source_revision` changed after load, page **Refresh** is needed first.
  - **Hard-reload balance redaction persistence (proposed for Phase 6D owner review).** Client-side balance redaction currently persists across SPA navigation but resets to off on a hard browser reload. Proposed as an application-wide privacy improvement for owner review during Phase 6D (Settings, Control Centre and Home polish); not implemented in 6B-2.
  - **Generic neutralisers.** The `[aria-modal]` and workflow-hub rule for `.uppercase` and `.micro`, the `[data-shared-button]` styles, the accent-to-white remap and `.console-designed-scroll :is(.micro, .uppercase, .field-label)` still match other pages and stay. `ConsolePills` never wraps, so pages add their own wrap rule.
  - **"At least $25".** The estimate method's fixed rule reads "$25" with balances hidden. It is policy, not the owner's money.
- **Owner decisions recorded.** "Left unspent" for an ended period (13 December). D11 divides by the days after today, and the last day reads "Last day of the period". Home has no Budget total or ring, so the hero reconciles with Overview and Home's category cards. The release suite tests Classic only, and Console Budget's browser coverage is `e2e/console-budget.spec.ts`.
- **Fixture setup.** Port 5320 serves this checkout (`halcyon-console-e2e`, with `VITE_BUDGET_V1_ENABLED=true`). Playwright reuses it locally and doesn't start it, so start it first. Keep the Mac awake with the lid open for the 26-minute full run. The untracked `.agents/skills/provider-coverage-verify/` belongs to the owner.

## Fresh-session resume prompt

Paste this into a new session to continue:

```text
/pstack:poteto-mode
Phase 6C (Console Ingestion and Transfers) is in progress on codex/console-v2-ingestion-transfers from main (e6a0d4d) in /Users/joel/Developer/fin-app. PR #31 (6B-2) merged as e6a0d4d.

1. Read AGENTS.md, app/CLAUDE.md, SYSTEM_INTEGRITY.md, INDEX.md and CURRENT_STATUS.md.
2. Read the 6C checklist, Ground rules, Shared gate evidence and Latest handoff in docs/design/console-v2-plan.md.
3. Continue from the next unchecked item in the 6C checklist.
4. Preserve owner files (app/playwright-report-golden/index.html, .agents/skills/provider-coverage-verify/) and Classic. Never write to the default local database or record real financial details.
```
