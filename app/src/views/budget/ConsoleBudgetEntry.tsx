import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleRow, ConsoleWarning } from '../../components/console/ConsoleParts'
import { assistanceSteps } from '../../components/budget/BudgetAssistanceSteps'
import { blankSetup } from '../../lib/budgetWorkspace'
import { SavedDraftReview } from './BudgetSetup'
import type { BudgetWorkspace } from './useBudgetWorkspace'

export default function ConsoleBudgetEntry({ workspace }: { workspace: BudgetWorkspace }) {
  const { snapshot, draft, busy, pending, canWrite, setEditing } = workspace.budget
  const { role, savedSetup, assist, setCoverageOpen } = workspace
  if (!snapshot) return null
  return <>
    <SavedDraftReview />
    <ConsoleModule title="A plan that starts with you">
      <p className="console-plan-note">Use the history you have, or start with your own numbers. No bank connection needed.</p>
      <ul className="console-rows" aria-label="Budget setup options">
        <ConsoleRow name="Help me build a budget" meta={assistanceSteps.map(step => step.label).join(' · ')}
          button={{ disabled: !canWrite, onClick: () => assist(savedSetup ?? blankSetup()) }} />
        <ConsoleRow name="Enter my own amounts" button={{ disabled: !canWrite, onClick: () => {
          if (!draft?.draft || window.confirm('Start a new setup? Your saved draft stays unchanged until you explicitly save a replacement.'))
            setEditing(blankSetup())
        } }} />
        {savedSetup && <ConsoleRow name="Continue saved draft" button={{ disabled: !canWrite, onClick: () => setEditing(savedSetup) }} />}
      </ul>
      {role === 'owner' && snapshot.accounts.some(account => account.currency === 'AUD') &&
        <ConsoleButton disabled={busy || !!pending} onClick={event => {
          event.currentTarget.focus({ preventScroll: true })
          setCoverageOpen(true)
        }}>Review account history coverage</ConsoleButton>}
      {!!draft?.draft && !savedSetup && <ConsoleWarning>A partial or older setup is saved safely, but this preview cannot open its format yet. It has not been replaced or activated. You can start a new setup explicitly.</ConsoleWarning>}
      {draft?.stale && <ConsoleWarning>Your account information changed since this draft was saved. Review it before starting your budget.</ConsoleWarning>}
    </ConsoleModule>
  </>
}
