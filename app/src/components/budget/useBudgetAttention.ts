import { useEffect, useRef, useState } from 'react'
import { useBudget } from '../../contexts/BudgetContext'
import { fromSnapshot } from '../../lib/budgetWorkspace'
import { attentionToken, defaultAttentionDate, validAttentionDate, type AttentionIssue } from '../../lib/budgetAttention'

/** Where `inspect` takes a check that has no row of its own, and where focus lands when its row is gone. */
export type AttentionTargets = {
  /** The everyday balance, for an overspend that names no category. */
  everyday: string
  /** The allowance tools, for any other check. */
  tools: string
  /** The element in the module that takes focus after a save. */
  fallback: string
}

/** Kinds whose gap is a forecast or a pending amount, not a shortfall that stays after review. */
const projected = ['projected_overspend', 'fixed_projected_overspend', 'pending_overage']

/**
 * Budget checks: which ones show, the review choice in progress, and the
 * `set_attention` and undo actions. Classic and Console render the same state.
 */
export function useBudgetAttention<T extends HTMLElement>(targets: AttentionTargets) {
  const b = useBudget(), s = b.snapshot!, a = s.details?.attention, root = useRef<T>(null)
  const [selected, setSelected] = useState<string | null>(null), [choice, setChoice] = useState<'acknowledged' | 'snoozed'>('acknowledged')
  const [date, setDate] = useState(''), [accepted, setAccepted] = useState(false), [token, setToken] = useState('')
  const [all, setAll] = useState(false), heading = useRef<HTMLHeadingElement>(null), lastKey = useRef<string | null>(null)
  useEffect(() => { setSelected(null); setAccepted(false); setAll(false) }, [s.period?.id])
  useEffect(() => { setAccepted(false) }, [s.source_revision, s.plan?.version, a?.version])
  useEffect(() => {
    if (!selected) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [selected])
  useEffect(() => {
    if (!selected) return
    const leave = (e: Event) => {
      if (!window.confirm('Leave this unsaved review choice? Your budget and saved reminders stay unchanged.')) e.preventDefault()
      else { setSelected(null); setAccepted(false) }
    }
    window.addEventListener('budget-before-period-navigation', leave)
    return () => window.removeEventListener('budget-before-period-navigation', leave)
  }, [selected])
  useEffect(() => { if (selected) heading.current?.focus() }, [selected])
  if (!a || !s.plan || !s.period) return null
  const plan = s.plan, period = s.period, attention = a
  const issue = a.items.find(i => i.key === selected)
  const currentToken = issue ? attentionToken(issue, s.source_revision, plan.version, a.version) : ''
  const stale = !!selected && (!issue || token !== currentToken), editable = b.canWrite && a.editable
  const active = a.items.filter(i => i.state === 'active'), shown = all ? a.items : active.slice(0, 1)
  const money = a.items.filter(i => i.state !== 'active' && i.gap_cents !== null && !projected.includes(i.kind))
  const quickDate = defaultAttentionDate(a.as_of, period.end_date)
  const canSnooze = validAttentionDate(quickDate, a.as_of, period.end_date)
  const fallback = () => root.current?.querySelector<HTMLElement>(targets.fallback)
  const setAttention = (i: AttentionIssue, state: AttentionIssue['state'], until: string | null) => b.run({ action: 'set_attention', plan_id: plan.id,
    period_id: period.id, expected_plan: plan.version, expected_attention: attention.version, issue_key: i.key, issue_hash: i.issue_hash, state, until })

  function focusBack() {
    requestAnimationFrame(() => {
      const buttons = root.current?.querySelectorAll<HTMLButtonElement>('button[data-issue]')
      const target = Array.from(buttons ?? []).find(el => el.dataset.issue === lastKey.current)
      ;(target ?? fallback())?.focus()
    })
  }
  function open(i: AttentionIssue) {
    if (selected && !window.confirm('Leave the unsaved review choice? Your saved budget and earlier review preferences will stay unchanged.')) return
    lastKey.current = i.key; setSelected(i.key); setToken(attentionToken(i, s.source_revision, plan.version, attention.version))
    setAccepted(false); setChoice('acknowledged'); setDate(defaultAttentionDate(attention.as_of, period.end_date))
  }
  async function snooze(i: AttentionIssue) {
    if (!editable || !canSnooze || selected) return
    const result = await setAttention(i, 'snoozed', quickDate)
    if (result) requestAnimationFrame(() => fallback()?.focus())
  }
  function close() { setSelected(null); setAccepted(false); focusBack() }
  function inspect(i: AttentionIssue) {
    const category = i.key.startsWith('category:') ? document.querySelector<HTMLElement>(`[data-budget-category="${CSS.escape(i.key.slice(9))}"]`) : null
    const line = i.line_id ? document.querySelector<HTMLElement>(`[data-budget-line="${CSS.escape(i.line_id)}"]`) : null
    const el = category ?? line ?? document.querySelector<HTMLElement>(i.kind === 'overspend' || i.kind === 'projected_overspend' ? targets.everyday : targets.tools)
    if (el instanceof HTMLDetailsElement) el.open = true
    if (el) {
      const detail = category?.querySelector('details')
      if (detail) detail.open = true
      for (let parent = el.parentElement; parent; parent = parent.parentElement) if (parent instanceof HTMLDetailsElement) parent.open = true
      el.tabIndex = -1; el.focus(); el.scrollIntoView({ block: 'start', behavior: 'auto' })
    }
  }
  function showAgain(i: AttentionIssue) {
    if (window.confirm('Show this check again now? Your budget amounts stay unchanged.')) void setAttention(i, 'active', null)
  }
  function adjustPlan() {
    if (!selected || window.confirm('Leave this unsaved review choice and adjust the plan? No review preference has been saved.')) b.setEditing(fromSnapshot(s))
  }
  async function save() {
    if (!issue || stale || !accepted) return
    const result = await setAttention(issue, choice, choice === 'snoozed' ? date : null)
    if (result) close()
  }
  function leave() {
    if (window.confirm('Leave this unsaved review choice? Budget amounts and saved reminder preferences will stay unchanged.')) close()
  }
  const undo = () => { void b.run({ action: 'undo', operation_id: attention.undo_operation_id }) }
  const refreshToken = () => { setToken(currentToken); setAccepted(false) }
  return {
    b, s, a, plan, period, root, heading, issue, stale, editable, active, shown, money, quickDate, canSnooze, all, setAll,
    selected, choice, setChoice, date, setDate, accepted, setAccepted,
    open, snooze, inspect, showAgain, adjustPlan, save, leave, undo, refreshToken,
  }
}
export type BudgetAttentionModel = NonNullable<ReturnType<typeof useBudgetAttention>>
