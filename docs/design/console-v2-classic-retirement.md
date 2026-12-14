# Classic retirement inventory

Classic remains available through Settings. This inventory is input for a separate owner decision. Its proposed sequence preserves existing URLs, read and write boundaries, auth and user data.

## Entrypoints and appearance

| Area | Where Classic is selected or rendered |
| --- | --- |
| Preference and first paint | `app/index.html`, `components/console/appearance.ts`, `App.tsx`, and `router.tsx`. `halcyon-appearance` selects Console or Classic. `halcyon-theme` remembers Classic light or dark. `useRedactBalances.ts` and its first-paint script are application-wide. |
| App chrome | `ShellLayout` in `App.tsx`, `components/Shell.tsx`, and the fallbacks in `Screen`, `Tile` and `ViewDataBoundary`. Inspect sign-in, boot, account recovery and onboarding independently of appearance choice. |
| URL ownership | `App.tsx` renders `Landing` on Classic `/`. Shared URLs are `/dashboard`, `/accounts`, `/income`, `/expenses`, `/budget`, `/ledger`, `/ingestion`, `/transfers` and `/settings`. Classic redirects `/goals` to Income projections and `/bills` to Spending recurring costs. `/auth/callback`, `/auth/reset`, `/onboarding` and `/concept/operation-status` have their own presentation. Preserve their route contracts and direct entry. |
| Classic view bodies | `views/Dashboard.tsx`, `Accounts.tsx`, `Income.tsx`, `Expenses.tsx`, `Budget.tsx`, `LedgerView.tsx`, `Ingestion.tsx`, `TransferReview.tsx`, and `Settings.tsx`. Extract or preserve shared workspaces and top-level lazy route wrappers before deleting Classic bodies. |
| Appearance actions | `views/settings/ConsoleSettings.tsx`, `views/Settings.tsx`, and `components/console/ConsolePreferences.tsx` retain the picker, guard and preference writes. `components/console/appearance.ts` checks the existing unsaved-work guard before switching. |

## Components and dependencies

Paths below are relative to `app/src/`.

| Group | Classic-only or shared presentation to review |
| --- | --- |
| Dashboard and Classic analyzers | `components/Ledger`, `AllocationDonut`, `charts/Area`, `charts/Bar`, `ExpenseFlowCard`, and the Classic analyzers and reports that call them, including `views/dashboard/DashboardActivity`, `DashboardReports`, and `SpendingInsights`. Resolve `StrategicProjections` and `ProjectionChart` callers before deleting chart variants. |
| Recurrence and projections | `RecurringHub`, `RecurringDirectory`, `BillingCalendar` and the Classic projection presentation. Keep recurrence calculations and series management, plus `RecurringSeriesDialog` and `PlanningGoalDialog` until their Console callers have taken over. |
| Accounts and shared UI | `AddAccountModal`, `EditAccountModal`, `ConnectBankModal`, `Controls`, `MilestoneToast`, `Screen`, `Tile`, `ViewDataBoundary` and `hooks/useConsoleDayLabel` have appearance-specific logic. Keep provider workflows and shared operation feedback. |
| Budget | `BudgetAssistance`, `BudgetControls`, `BudgetFrequency`, `BudgetItems`, `BudgetLifecycle`, `BudgetTaskPanel`, `BudgetValue`; `components/budget/{BudgetCoverageReadiness,BudgetEditTable,BudgetHistory,BudgetMonths,BudgetSettings,BudgetWorkflowUI}`; and `views/budget/BudgetSetup`. Classic-only callers also include `BudgetPageHeader`, `BudgetHero`, and the Classic overview panels. Keep cash-flow semantics, drafts, pending commands, recovery and the shared workspace. |
| Ledger dialogs | `BulkCategoryDialog`, `BulkClassificationDialog`, `CategorizationReviewActions`, `CategorizationReviewDialog`, `ClassificationRulesDialog`, `QueueNavigation`, `TransactionCategoryDrawer`, and `TransactionSplitEditor` have shared logic with different presentation. |
| Ingestion and transfers | Classic `OskoLinker` and its parent review view. Shared `CSVUploader`, `InvestmentCSVUploader`, `InvestmentCashLinker`, `UploadHistory`, `ingest/{DropZone,MappingEditor,StagingTable}`, and `transfers/{LinkCard,SuggestedGroupPanel,UnmatchedGroupPanel}` still have active Console paths. |
| CSS | `views/budget.css` holds Classic Budget layout alongside shared rules. `index.css` holds Classic light and dark tokens, glass, micro labels, field labels and shell styling alongside global controls and responsive utilities. Check every auth, onboarding, concept and Console caller before deleting a shared token or selector. |
| Packages | `@xyflow/react` is imported by `ExpenseFlowCard` for the Classic category diagram. Remove the dependency and Vite dedupe rationale after confirming the final caller is gone. Anime.js is used by existing chart components and the chart animation adapter. Verify chart and adapter reachability before removing it or its type package. Framer Motion remains in use by Console. |

## Test and documentation changes

- Port Classic-first flows in `app/scripts/test-budget-*.mjs`, the default and Golden Playwright configs, and Golden fixtures before removing Classic. Preserve workflow assertions, coverage and comparison figures. Review the explicit `halcyon-appearance` seeds and the Console foundation and Settings appearance-preservation cases.
- Review `app/e2e/console-*.spec.ts`, `playwright.console.config.ts`, `.github/workflows/console-browser.yml`, the unit tests for appearance and Classic layouts, and the Budget candidate instructions.
- Update `AGENTS.md`, `INDEX.md`, `CURRENT_STATUS.md`, `Halcyon_DesignSystem.md`, and the Console rollout/spec docs. Preserve the historical rollback tags `console-pre-default-switch` and `console-default-switch`.

## Suggested removal sequence

1. Establish a pre-retirement release reference and approve a rollback route. Port Classic-first tests to Console and prove equivalent workflow coverage before the first removal.
2. Decouple auth recovery, onboarding, concept routes and shared preferences from Classic selection. Preserve each URL and signed-in/out behavior. Define how existing saved preferences map during rollback and after retirement.
3. Remove one route's Classic body at a time. Keep workspaces, dialog actions and financial contracts. Verify deep links, keyboard focus, rendered finance, redaction and RLS through the normal entry points.
4. Remove the appearance picker, remaining unreachable Classic selectors and dead packages only once the callers and tests have moved. Re-run both isolated Budget suites, the full browser gate and the owner review.

The largest risks are losing Classic-only workflow coverage, deleting shared auth or Budget recovery UI, changing route behavior for bookmarks, and dropping CSS still used by a shared component. Compare equivalent report totals and verify a retained build can restore Classic without changing application data.
