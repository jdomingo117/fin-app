import { useBudget } from '../../contexts/BudgetContext'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleEmpty, ConsoleWarning } from '../../components/console/ConsoleParts'
import { ForecastMethod } from '../../components/budget/BudgetForecast'
import { fmtCents } from '../../data'
import { forecastReadProblem } from '../../lib/budgetForecast'
import { forecastSentence } from '../../lib/budgetConsole'

/** The everyday spending estimate in one sentence, with how it is made. */
export default function BudgetEstimate({ redacted }: { redacted: boolean }) {
  const b = useBudget(), s = b.snapshot, f = s?.details?.forecast
  if (!s?.period) return null
  const problem = forecastReadProblem(s, b.readState, !!b.pending)
  const line = forecastSentence(f, problem, { endExclusive: s.period.end_date, ready: b.readState === 'ready' && !b.pending,
    money: redacted ? undefined : fmtCents })
  const money = (cents: number | null) => redacted ? 'Hidden' : cents === null ? 'Unavailable' : fmtCents(cents)
  const pending = f?.flexible.pending_expense_cents ?? null
  return <ConsoleModule title="Spending estimate">
    {line.kind === 'unavailable' ? <>
      <ConsoleEmpty as="p">{line.text}</ConsoleEmpty>
      {line.refresh && !b.pending && !b.loading && <ConsoleButton onClick={() => void b.refresh()}>Refresh budget</ConsoleButton>}
    </> : line.tone === 'warn' ? <ConsoleWarning className="console-budget-estimate">{line.text}</ConsoleWarning>
      : <p className="console-budget-estimate">{line.text}</p>}
    {!problem && f && <>
      {f.phase === 'future' && <p className="console-plan-note">Future plan · provisional, with no observed activity for these dates.</p>}
      {pending !== null && pending > 0 && <p className="console-plan-note">{money(pending)} pending · separate from recorded spending and this estimate.
        {f.flexible.pending_overage && <> Charges may exceed the allowance if they settle.</>}</p>}
      <ForecastMethod forecast={f} money={money} />
    </>}
  </ConsoleModule>
}
