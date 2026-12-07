# Console v2 Phase 1 captures

These captures use the fictional Console fixture, the Full effects tier, and a 900px viewport height. Each route has top-of-page captures at 320, 390, 768, 1024 and 1440px and a 1440px capture with the **Redact balances** preference on. Overview also has Spending, Activity and holdings, line scrub, six-month bars with the Savings group highlighted, and a redacted phone view.

| Route | Before at 1440px | After at 1440px |
| --- | --- | --- |
| Home | [Before](before/home/1440-top.jpg) | [After](after/home/1440-top.jpg) |
| Overview | [Before](before/overview/1440-top.jpg) | [After](after/overview/1440-top.jpg) |
| Accounts | [Before](before/accounts/1440-top.jpg) | [After](after/accounts/1440-top.jpg) |
| Income | [Before](before/income/1440-top.jpg) | [After](after/income/1440-top.jpg) |
| Expenses | [Before](before/expenses/1440-top.jpg) | [After](after/expenses/1440-top.jpg) |
| Budget | [Before](before/budget/1440-top.jpg) | [After](after/budget/1440-top.jpg) |
| Goals | [Before](before/goals/1440-top.jpg) | [After](after/goals/1440-top.jpg) |
| Bills | [Before](before/bills/1440-top.jpg) | [After](after/bills/1440-top.jpg) |
| Ledger | [Before](before/ledger/1440-top.jpg) | [After](after/ledger/1440-top.jpg) |
| Ingestion | [Before](before/ingestion/1440-top.jpg) | [After](after/ingestion/1440-top.jpg) |
| Transfers | [Before](before/transfers/1440-top.jpg) | [After](after/transfers/1440-top.jpg) |
| Settings | [Before](before/settings/1440-top.jpg) | [After](after/settings/1440-top.jpg) |

The before captures use the Phase 0 checkout at `4642945`. PR #21's original images are in [Overview revamp captures](../console-overview-revamp/). Scene motion and scroll position can change pixels between captures. Compare the Overview composition, figures and chart geometry with the PR #21 set. The 300-weight, 20px module title is the intentional Overview typography change. The Overview redaction views hide the amounts and chart geometry. The Income and Expenses redaction views document legacy lines and blurred amounts on both sides.

## Regenerate captures

Start Vite over the fictional fixture URL from `app/`.

```sh
VITE_SUPABASE_URL=http://127.0.0.1:54321 \
  VITE_SUPABASE_ANON_KEY=fictional-console-ci-key \
  VITE_BUDGET_V1_ENABLED=true \
  npm run dev -- --host 127.0.0.1 --port 5320 --strictPort
```

In a separate terminal, run from `app/`.

```sh
CONSOLE_CAPTURE_DIR=../docs/design/captures/console-v2-phase-1/after \
  CONSOLE_CAPTURE_ROUTE=home,overview,accounts,income,expenses,budget,goals,bills,ledger,ingestion,transfers,settings \
  npx playwright test console-capture.spec.ts --config playwright.console.config.ts --project=Desktop
```

The spec defaults to Overview. To limit the viewport capture to one Overview region, set `CONSOLE_CAPTURE_REGION` to `top`, `spending` or `activity-holdings`. With `CONSOLE_CAPTURE_DIR` unset, the spec is skipped.
