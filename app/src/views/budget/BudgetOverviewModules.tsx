import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleWarning } from '../../components/console/ConsoleParts'
import BudgetValue from '../../components/BudgetValue'
import { EverydayMeaning } from '../../components/budget/BudgetHero'
import { addDays } from '../../lib/budget'
import { budgetDate, heroQualification, heroQualified } from '../../lib/budgetConsole'
import type { BudgetPresentation } from '../../lib/budgetPresentation'
import type { Snapshot } from '../../lib/budgetWorkspace'
import { AccountScope } from './BudgetSetup'

/** What the everyday balance means, how far to rely on it and how it is worked out. */
export function BudgetBasis({ presentation: p, transition, behindAccounts, onFigures }: { presentation: BudgetPresentation; transition: boolean; behindAccounts: number; onFigures: () => void }) {
  const period = p.period
  const { planned, spent, remaining, carry, rightsMoved } = p.everyday
  const qualification = heroQualification(p, behindAccounts)
  return <ConsoleModule title="About this balance">
    <EverydayMeaning presentation={p} />
    {heroQualified(p) ? <ConsoleWarning>{qualification}</ConsoleWarning> : <p className="console-plan-note">{qualification}</p>}
    {period && <p className="console-plan-note">{[period.frequency === 'monthly' ? 'Monthly' : 'Every two weeks', transition && 'Transition budget',
      `${budgetDate(period.start)} – ${budgetDate(addDays(period.endExclusive, -1))}`, period.timezone,
      p.phase === 'past' ? 'Completed period' : p.phase === 'future' ? 'Future plan' : p.phase === 'current' ? 'In progress' : 'Saved budget'].filter(Boolean).join(' · ')}</p>}
    <div className="console-budget-actions">
      <ConsoleButton onClick={onFigures}>About these figures</ConsoleButton>
    </div>
    <h3 className="console-budget-subtitle">How it’s worked out</h3>
    <p className="console-plan-note">Your everyday amount, plus anything carried over or moved in, minus what you’ve spent on everyday things. Bills and savings goals are counted separately, and refunds reduce spending.</p>
    <dl className="console-budget-totals">
      <div><dt>Planned for everyday</dt><dd><BudgetValue value={planned} /></dd></div>
      {(carry.availability !== 'known' || carry.cents !== 0) && <div><dt>Carried over from last budget</dt><dd><BudgetValue value={carry} /></dd></div>}
      {(rightsMoved.availability !== 'known' || rightsMoved.cents !== 0) && <div><dt>Moved in from a set-aside</dt><dd><BudgetValue name="everyday-rights" value={rightsMoved} /></dd></div>}
      <div><dt>Spent so far</dt><dd><BudgetValue value={spent} /></dd></div>
      <div><dt>Left</dt><dd><BudgetValue value={remaining} /></dd></div>
    </dl>
  </ConsoleModule>
}

/** Expected income, what has arrived and what still needs a job. */
export function BudgetIncome({ presentation: p, canEdit, onEdit }: { presentation: BudgetPresentation; canEdit: boolean; onEdit: () => void }) {
  const { unallocated, futureUnallocated, expected, received, cashOnce } = p.income
  const gap = unallocated.availability === 'known' && unallocated.cents < 0
  const futureGap = futureUnallocated.availability === 'known' && futureUnallocated.cents < 0
  return <ConsoleModule title="Income & allocations" tools={<ConsoleButton disabled={!canEdit} onClick={onEdit}>Change my plan</ConsoleButton>}>
    <dl className="console-budget-totals">
      <div><dt>Expected this budget</dt><dd><BudgetValue name="hero-expected" value={expected} /></dd></div>
      <div><dt>Received so far</dt><dd><BudgetValue name="hero-received" value={received} /></dd></div>
      {cashOnce.availability === 'known' && cashOnce.cents !== 0 && <div><dt>Existing cash planned once</dt><dd><BudgetValue name="hero-cash" value={cashOnce} /></dd></div>}
      <div><dt>{gap ? 'Funding gap' : 'Still to plan'}</dt><dd><BudgetValue name="hero-unallocated" value={unallocated} /></dd></div>
    </dl>
    {gap ? <ConsoleWarning>Your allocations exceed expected resources by this amount. Review your plan to address the gap.</ConsoleWarning>
      : <p className="console-plan-note">Expected resources without an allocation yet. This is separate from everyday remaining; some income may not have arrived.</p>}
    {futureGap && <ConsoleWarning>Continuing plan gap: <BudgetValue name="hero-future-gap" value={futureUnallocated} />. This is separate from this period’s plan.</ConsoleWarning>}
  </ConsoleModule>
}

/** The recorded totals behind the balance, and the accounts they come from. */
export function BudgetRecorded({ presentation: p, snapshot: s }: { presentation: BudgetPresentation; snapshot: Snapshot }) {
  return <ConsoleModule title="What’s recorded so far">
    <div id="budget-figures" role="region" aria-label="Recorded Budget figures" tabIndex={-1}>
      <p className="console-plan-note">{p.phase === 'future' ? 'Future plan · recorded figures unavailable' : p.coverage === 'complete' ? 'Complete selected-account history' : 'Partial or no account history'}</p>
      <dl className="console-budget-totals">
        <div><dt>Income received</dt><dd><BudgetValue name="received" value={p.income.received} /></dd></div>
        <div><dt>Spending before credits</dt><dd><BudgetValue name="gross-spending" value={p.actuals.gross} /></dd></div>
        <div><dt>Refunds & reimbursements</dt><dd><BudgetValue name="credits" value={p.actuals.credits} /></dd></div>
        <div><dt>Net spending</dt><dd><BudgetValue name="net-spending" value={p.actuals.net} /></dd></div>
        <div><dt>Pending net movement</dt><dd><BudgetValue name="pending" value={p.actuals.pending} /></dd></div>
      </dl>
      {p.phase === 'future' ? <ConsoleWarning>Future plan · received income and recorded activity are unavailable for these dates.</ConsoleWarning>
        : p.coverage === 'none' ? <p className="console-plan-note">You’re planning manually, without account activity.</p>
        : !s.scope_valid && <ConsoleWarning>A selected account is no longer available or supported. Recorded totals are unavailable.</ConsoleWarning>}
      {!s.coverage_complete && <ConsoleWarning>This may not include all activity. A zero here does not prove there was no spending.</ConsoleWarning>}
      <p className="console-plan-note">Pending activity is separate. Transfers, investments and balance adjustments are not counted as spending.</p>
    </div>
    <h3 className="console-budget-subtitle">Accounts included</h3>
    <AccountScope />
    <p className="console-plan-note">Only activity from these accounts and saved dates is counted. Use Accounts & settings to review the dated scope.</p>
  </ConsoleModule>
}

/** The three steps of a budget, for someone new to it. */
export function BudgetGuide() {
  return <ConsoleModule title="How your budget works">
    <div id="budget-guide" role="region" aria-label="How your budget works" tabIndex={-1}>
      <ol className="console-budget-steps">
        <li>Estimate income for this period.</li>
        <li>Give it jobs: everyday spending, bills or setting money aside.</li>
        <li>Match activity below to keep bills, goals and everyday spending separate.</li>
      </ol>
      <p className="console-plan-note">Allowances do not move money. Recorded spending, planned reserves and confirmed funding are different parts of the picture.</p>
    </div>
  </ConsoleModule>
}
