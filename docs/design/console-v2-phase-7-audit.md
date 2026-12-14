# Console v2 presentation audit

The Phase 7 audit starts at `4745360`. All signed-in Console destinations use the Console route layer. This table records the shared components and the legacy presentation paths examined for the close-out.

| Surface | Console presentation | Shared or Classic paths to preserve |
| --- | --- | --- |
| Home, Overview and Control Centre | `ConsoleDashboardHome`, `ConsoleOverviewHub`, `FocusRow`, `GlassSurface`, `IconChip` | App routes, account and report reads, preferences, notices and milestone toast |
| Accounts | `ConsoleAccountsHub`, `ConsoleHub`, Console chart and facts, dialog variants | Account form state, provider lifecycle, Classic account list and account dialogs |
| Income and Spending | `ConsoleIncomeHub`, `ConsoleSpendingHub`, Console filters, charts and recurring rows | Report reads, Ledger filter hand-off, recurrence editing, Classic analyzers |
| Goals and Bills | Console hubs, rows, stats and meters | Planning and recurrence reads and shared goal and bill forms |
| Budget | `ConsoleBudget`, Console modules and task sheets | Workspace, draft and receipt state, amount fields, period and read actions, Classic Budget |
| Ledger | `ConsoleLedger`, Console row, view pills, pager and review sheets | Ledger workspace, transaction drawer, bulk classification, suggestion review and rules |
| Ingestion and Transfers | `ConsoleIngestion`, `ConsoleTransfers`, workflow dock, staging and confirmation | CSV staging and checks, upload history, matching actions and Classic layouts |
| Settings | `ConsoleSettings`, modules, pills, selects and switches | Appearance persistence, account-security hooks, callsign and sign-out |
| Entry | Console sign-in, loader and optional start screen | Session and auth guards, recovery, onboarding and Classic Landing |

## Selector dispositions

| Selector or token | Caller evidence | Disposition |
| --- | --- | --- |
| `.console-designed-scroll :is(.micro, .uppercase, .field-label)` | `ConsoleHub` wraps Overview, Accounts, Spending, Income, Goals, Bills and Budget. Uppercase markup in the replaced dashboard reports and Budget blocks belongs to Classic. | Remove and check rendered hub states. |
| `[aria-modal="true"] :is(.uppercase, .micro, .field-label)` | Account history extension and Ledger impact previews share labels that still use `.uppercase`; Classic has the same markup. | Move casing into each shared label's existing presentation choice where needed, then remove the broad rule after checking dialog callers. |
| `[data-console-toast] .micro` | `MilestoneToast` still renders the shared title with `.micro`. | Keep the title's Classic typography and use the Console token for the Console title. |
| `.console-workflow-hub [data-shared-button]` | Ingestion, Transfers and Settings call `ConsoleDialogButton`. Ledger suggestion actions use a purpose-built Console variant. Native shared controls already use the Console token rules. | Remove the workflow-wide geometry fallback after verifying button appearance. Keep explicit Console primary treatment. |
| `.budget-eyebrow` | `BudgetPageHeader`, `BudgetHero`, `BudgetHistory`'s Classic result, and the Classic branch in `BudgetLifecycle`. The only definition is in `budget.css`. | Keep the Classic definition. Earlier phases already removed the Console override. |
| `--color-accent`, `--color-accent-ink`, `--accent-wash` | The shared `MilestoneToast` icon, `.operation-activity`, native controls and classic-token affordances used by shared workflows still read these variables under Console. | Keep the shared token mapping wherever a rendered caller still depends on it. |
| Shared `consoleStyle` props | Budget tasks and history, account and planning dialogs, transaction review, staging and transfers still render in both appearances. | Keep live branches. The Classic retirement inventory records the longer-term deletion boundary. |

The rendered checks cover visible copy, generated content, focus treatments, control contrast, signed colour, shared module titles and date formatting. Axe and the five-width capture gate provide separate evidence.
