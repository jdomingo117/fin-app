import { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useBudget } from '../../contexts/BudgetContext'
import { today } from '../../lib/budget'
import { budgetPresentation } from '../../lib/budgetPresentation'
import { fromSnapshot, readSavedSetup, type Setup } from '../../lib/budgetWorkspace'
import type { BudgetView } from '../../components/budget/BudgetPageHeader'

/**
 * The Budget page's own state and actions, shared by the Classic and Console
 * pages. Budget facts and writes stay in `BudgetContext`; this holds which view
 * and panels are open, and where focus goes after a save.
 */
export function useBudgetWorkspace(saveResultSelector: string) {
  const budget = useBudget()
  const { role, tenantId, refreshMembership } = useAuth()
  const { snapshot: s, draft, busy } = budget
  const presentation = budgetPresentation(s, budget.readState, { pendingWrite: !!budget.pending })
  const [view, setView] = useState<BudgetView>('overview')
  const [assisting, setAssisting] = useState(false), [assistanceBase, setAssistanceBase] = useState<Setup | null>(null)
  const [assistanceOpen, setAssistanceOpen] = useState(true)
  function assist(base: Setup) { setAssistanceBase(structuredClone(base)); setAssistanceOpen(true); setAssisting(true) }
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [coverageOpen, setCoverageOpen] = useState(false)
  const [setupOpen, setSetupOpen] = useState(true)
  useEffect(() => { if (!budget.editing) setSetupOpen(true) }, [budget.editing])
  const root = useRef<HTMLDivElement>(null), wasBusy = useRef(false), priorDraftVersion = useRef(draft?.draft_version)
  const savedSetup = readSavedSetup(draft?.draft)
  useEffect(() => { void budget.refresh() }, [budget.refresh])
  useEffect(() => {
    if (wasBusy.current && !busy) {
      const draftButton = draft?.draft_version !== priorDraftVersion.current
        ? root.current?.querySelector<HTMLElement>('.budget-review-saved-draft:not(:disabled)') : null
      const heading = root.current?.querySelector<HTMLElement>(saveResultSelector)
      if (draftButton) draftButton.focus()
      else if (heading) {
        heading.tabIndex = -1
        heading.focus()
      }
    }
    if (!busy) priorDraftVersion.current = draft?.draft_version
    wasBusy.current = busy
  }, [busy, draft?.draft_version, saveResultSelector])
  const [now] = useState(() => new Date())
  const outdated = s?.details?.lifecycle ? s.details.lifecycle.state !== 'current'
    : s?.plan && s.period ? today({ now: () => now }, s.plan.timezone) >= s.period.end_date : false
  function editPlan() {
    if (s && window.dispatchEvent(new Event('budget-before-period-navigation', { cancelable: true }))) budget.setEditing(fromSnapshot(s))
  }
  function focusSection(id: string) {
    const target = document.getElementById(id)
    for (let parent = target?.parentElement; parent; parent = parent.parentElement) if (parent instanceof HTMLDetailsElement) parent.open = true
    target?.focus({ preventScroll: true })
    target?.scrollIntoView({ block: 'start', behavior: 'auto' })
  }
  return {
    budget, role, tenantId, refreshMembership, presentation, view, setView,
    assisting, setAssisting, assistanceBase, assistanceOpen, setAssistanceOpen, assist,
    settingsOpen, setSettingsOpen, coverageOpen, setCoverageOpen, setupOpen, setSetupOpen,
    root, savedSetup, outdated, editPlan, focusSection,
  }
}
export type BudgetWorkspace = ReturnType<typeof useBudgetWorkspace>
