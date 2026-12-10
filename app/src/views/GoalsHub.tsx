import { useState } from 'react'
import { Navigate, useOutletContext } from 'react-router-dom'
import { ConsoleButton } from '../components/console/ConsoleControls'
import ConsoleHub, { ConsoleModule, consoleMoney, type ConsoleArt, type ConsoleFigure } from '../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleMeter, ConsoleRow, SignedAmount } from '../components/console/ConsoleParts'
import { useConsolePreferences } from '../components/console/ConsolePreferences'
import type { ConsoleOutlet } from '../components/console/ConsoleViewport'
import { FocusRow } from '../components/console/FocusRow'
import { goalLook } from '../components/console/IconChip'
import { usePlanReports } from '../components/console/PlanReports'
import PlanningGoalDialog from '../components/PlanningGoalDialog'
import ReportStatus from '../components/ReportStatus'
import { useData } from '../contexts/DataContext'
import { fmtCents } from '../data'
import { useRedactBalances } from '../hooks/useRedactBalances'
import { goalTotals, planGoals, type GoalView } from '../lib/consolePlan'
import { noticeState } from '../lib/consoleNotices'
import { fullDayLabel } from '../lib/period'
import type { PlanningGoal } from '../lib/planning'
import { supabase } from '../lib/supabaseClient'
import { useView } from '../router'
import '../components/console/console-plan.css'

const metricText = { cash: 'Cash holdings', net_worth: 'Net worth' } as const
const statusText = { active: 'Active', paused: 'Paused', archived: 'Archived' } as const

/**
 * Console's Goals hub. It shows planning goals and their progress from the
 * session's shared planning read, and edits them only through manage-planning,
 * using the same goal form as Strategic projections.
 */
export default function GoalsHub() {
  const route = useOutletContext<ConsoleOutlet | null>()
  const { accounts, invalidateReports } = useData()
  const { go } = useView()
  const redacted = useRedactBalances()
  const audio = useConsolePreferences()
  const ringGoal = audio?.preferences.overviewGoal ?? null
  const { planning } = usePlanReports({ planning: true })
  const goals = planning.data ? planGoals(planning.data.planningGoals, accounts, ringGoal) : undefined
  // `null` is a new goal. Undefined means the form is closed.
  const [editing, setEditing] = useState<PlanningGoal | null>()
  const [undoEventId, setUndoEventId] = useState<string | null>(null)
  const [undoError, setUndoError] = useState('')
  const [undoing, setUndoing] = useState(false)

  if (!route) return <Navigate to="/income" replace state={noticeState('projections')} />

  const featured = goals?.featured
  const figure: ConsoleFigure = featured?.progress ? { label: `${featured.name} · current value`, cents: featured.progress.valueCents }
    : { label: 'Goals', placeholder: !goals ? planning.error ? 'Unavailable' : 'Loading…'
      : goals.active.length ? 'Progress unavailable' : 'No active goals' }
  const totals = goals ? goalTotals(goals.active, accounts) : undefined
  const strip: ConsoleFigure[] = totals?.active ? [
    { label: 'Active goals', text: String(totals.active) },
    ...totals.measured ? [{ label: 'Total saved', cents: totals.savedCents }, { label: 'Total target', cents: totals.targetCents }] : [],
  ] : []
  const art: ConsoleArt | undefined = featured?.progress ? {
    label: `Progress toward ${featured.name}, ${fmtCents(featured.progress.valueCents)} of ${fmtCents(featured.targetCents)}`,
    percent: featured.progress.percent, caption: featured.name,
  } : undefined

  async function undo() {
    if (!undoEventId) return
    setUndoing(true); setUndoError('')
    const { error } = await supabase.functions.invoke('manage-planning', { body: { action: 'undo', event_id: undoEventId } })
    setUndoing(false)
    if (error) { setUndoError(error.message || 'Couldn’t undo this goal change.'); return }
    setUndoEventId(null)
    invalidateReports()
  }

  function open(goal: PlanningGoal | null) {
    audio?.play('select')
    setUndoError('')
    setEditing(goal)
  }

  return <ConsoleHub id="goals" title="Goals" compactLabel={featured?.progress ? featured.name : 'Goals'} period="Progress from current account balances" onBack={route.back}
    entry={route.entry?.id === 'goals' ? route.entry : undefined} figure={figure} strip={strip} art={art} redacted={redacted}>
    <div className="console-analysis-modules console-plan">
      {planning.data && (planning.error || planning.pending) && <div className="console-plan-status"><ReportStatus report={planning} label="Goals" /></div>}
      {undoEventId && <p className="console-plan-status" role="status">
        Goal saved. <button type="button" className="console-plan-link" disabled={undoing} onClick={undo}>{undoing ? 'Undoing…' : 'Undo'}</button>
      </p>}
      {undoError && <p className="console-plan-status" role="alert">{undoError}</p>}
      {!goals ? <ConsoleModule title="Active goals"><ConsoleEmpty><ReportStatus report={planning} label="Goals" /></ConsoleEmpty></ConsoleModule>
        : <FocusRow label="Goal modules" className="console-module-grid">
          <ConsoleModule title="Active goals" tools={<ConsoleButton data-dialog-focus-fallback onClick={() => open(null)}>New goal</ConsoleButton>}>
            {goals.active.length ? <>
              <GoalList label="Active goals" goals={goals.active} redacted={redacted} onEdit={open} />
              {totals && totals.measured < totals.active && <p className="console-plan-note">
                The totals leave out {totals.active - totals.measured === 1 ? 'one goal' : `${totals.active - totals.measured} goals`} whose progress can’t be measured.
              </p>}
            </>
              : <ConsoleEmpty as="p">{goals.inactive.length ? 'No active goals. Resume a paused goal or set a new one.'
                : 'No goals yet. A goal sets a target for cash or net worth across the accounts you choose.'}</ConsoleEmpty>}
          </ConsoleModule>
          <div className="console-module-companions">
            <ConsoleModule title="Paused and archived" order={1}>
              {goals.inactive.length ? <GoalList label="Paused and archived goals" goals={goals.inactive} redacted={redacted} onEdit={open} />
                : <ConsoleEmpty as="p">None.</ConsoleEmpty>}
            </ConsoleModule>
            <ConsoleModule title="Projections" order={2}>
              <p className="console-plan-note">Scenarios, planned events and the forecast for each goal are in Strategic projections.</p>
              <ConsoleButton onClick={() => go('income', { state: noticeState('projections') })}>Open Strategic projections</ConsoleButton>
            </ConsoleModule>
          </div>
        </FocusRow>}
    </div>
    {editing !== undefined && <div onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); setEditing(undefined) } }}>
      <PlanningGoalDialog goal={editing} accounts={accounts} onClose={() => setEditing(undefined)}
        onChanged={async () => invalidateReports()} onSaved={eventId => { setUndoEventId(eventId); setUndoError('') }} />
    </div>}
  </ConsoleHub>
}

/** A goal as its saved value of the target, its target date and a meter. The row opens the goal's form. */
function GoalList({ label, goals, redacted, onEdit }: { label: string; goals: GoalView[]; redacted: boolean; onEdit: (goal: PlanningGoal) => void }) {
  return <ul className="console-rows console-plan-rows" aria-label={label}>
    {goals.map(goal => {
      const progress = goal.progress
      return <ConsoleRow key={goal.id} lead={{ look: { ...goalLook, muted: goal.status !== 'active' } }} name={<><span className="sr-only">Edit </span>{goal.name}</>} recordLabel
        meta={[metricText[goal.metric], goal.status !== 'active' && statusText[goal.status],
          goal.targetDate ? `By ${fullDayLabel(goal.targetDate)}` : 'No target date'].filter(Boolean).join(' · ')}
        detail={progress && <ConsoleMeter percent={progress.percent} variant="card" redacted={redacted} />}
        trailing={<span className="console-plan-figure">
          {!progress ? <small>Progress unavailable</small>
            : <SignedAmount cents={progress.valueCents} signed={false} colour="neutral" redacted={redacted} hiddenLabel="Hidden" />}
          {!redacted && <small className="tabular-nums">
            of {consoleMoney(goal.targetCents)}{progress ? ` · ${goal.reached ? 'reached' : `${progress.percent}%`}` : ''}
          </small>}
        </span>}
        button={{ onClick: () => onEdit(goal), 'data-plan-goal': goal.id }} />
    })}
  </ul>
}
