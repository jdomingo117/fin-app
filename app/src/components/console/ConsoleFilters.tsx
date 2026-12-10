import { useState } from 'react'
import { ConsoleButton } from './ConsoleControls'
import { consoleMoney } from './ConsoleHub'
import { IconChip, accountLook } from './IconChip'
import type { Account } from '../../data'
import { useReport } from '../../hooks/useReport'
import { dateRangeLabel } from '../../lib/period'
import { cashFlow } from '../../lib/reports'
import type { DateRange } from '../../lib/overview'
import { presetRange, spendingPresets, type SpendingRange } from '../../lib/spending'

/** Preset ranges and a checked custom range, for a `ConsoleMenu`. */
export function DateRangeMenu({ range, today, earliest, check, onChange }: {
  range: SpendingRange; today: string; earliest: string
  check: (from: string, to: string, earliest: string, today: string) => string | null
  onChange: (range: SpendingRange) => void
}) {
  const [from, setFrom] = useState(range.from)
  const [to, setTo] = useState(range.to)
  const [error, setError] = useState<string | null>(null)
  const apply = () => {
    const problem = check(from, to, earliest, today)
    setError(problem)
    if (!problem) onChange({ preset: 'custom', from, to })
  }
  return <>
    <ul className="console-menu-options" aria-label="Date ranges">
      {spendingPresets.map(preset => {
        const option = presetRange(preset.id, today)
        return <li key={preset.id}>
          <button type="button" className="console-menu-option" aria-current={range.preset === preset.id}
            onClick={() => onChange(option)}>
            <span>{preset.label}</span>
            <small>{dateRangeLabel(option.from, option.to)}</small>
            <Tick on={range.preset === preset.id} />
          </button>
        </li>
      })}
    </ul>
    <fieldset className="console-menu-custom">
      <legend>Custom range</legend>
      <label>From<input type="date" className="console-control" data-control-variant="console" value={from} min={earliest} max={today}
        onChange={event => { setFrom(event.target.value); setError(null) }} /></label>
      <label>To<input type="date" className="console-control" data-control-variant="console" value={to} min={earliest} max={today}
        onChange={event => { setTo(event.target.value); setError(null) }} /></label>
      {error && <p role="alert">{error}</p>}
      <ConsoleButton onClick={apply} aria-current={range.preset === 'custom' || undefined}>Apply range</ConsoleButton>
    </fieldset>
  </>
}

export type AccountScope = {
  /** The narrower choice beside All accounts, such as "Cash and credit accounts". */
  label: string
  /** The checklist's legend, such as "Include spending from". */
  legend: string
  /** The figure listed beside each account for the range. */
  measure: 'gross_cents' | 'earned_cents'
}

/**
 * All accounts, or a chosen set of `accounts`. `excluded` is null for All
 * accounts. Each account's figure is read only while the checklist is open.
 */
export function AccountScopeMenu({ accounts, scope, excluded, range, redacted, onChange }: {
  accounts: readonly Account[]; scope: AccountScope; excluded: string[] | null; range: DateRange; redacted: boolean
  onChange: (excluded: string[] | null) => void
}) {
  const ids = accounts.map(account => account.id)
  const figures = useReport(['account scope', scope.measure, range.from, range.to, ids], tenant => Promise.all(ids.map(id =>
    cashFlow(tenant, { p_from: range.from, p_to: range.to, p_account_ids: [id], p_bucket: 'month' })
      .then(flow => [id, flow.periods.current[scope.measure]] as const))).then(pairs => new Map(pairs)), excluded !== null && !redacted)
  const included = ids.filter(id => !excluded?.includes(id))
  return <>
    <ul className="console-menu-options" aria-label="Account scope">
      <li><ConsoleButton variant="plain" className="console-menu-option" aria-current={excluded === null} onClick={() => onChange(null)}>
        <span>All accounts</span><Tick on={excluded === null} />
      </ConsoleButton></li>
      <li><ConsoleButton variant="plain" className="console-menu-option" aria-current={excluded !== null}
        onClick={() => { if (excluded === null) onChange([]) }}>
        <span>{scope.label}</span><Tick on={excluded !== null} />
      </ConsoleButton></li>
    </ul>
    {excluded !== null && <fieldset className="console-menu-accounts">
      <legend>{scope.legend}</legend>
      {accounts.map(account => {
        const on = !excluded.includes(account.id)
        const last = on && included.length === 1
        const cents = figures.data?.get(account.id)
        return <label key={account.id} className="console-menu-option" data-disabled={last || undefined}>
          <input type="checkbox" className="console-control" data-control-variant="console" checked={on} disabled={last}
            onChange={() => onChange(on ? [...excluded, account.id] : excluded.filter(id => id !== account.id))} />
          <IconChip look={accountLook(account.type)} />
          <span><span>{account.name}</span><small>{last ? 'At least one account stays selected' : account.type}</small></span>
          <span className="tabular-nums">{redacted ? 'Hidden' : cents === undefined ? '' : consoleMoney(cents, false, true)}</span>
        </label>
      })}
      {excluded.length > 0 && <ConsoleButton variant="link" onClick={() => onChange([])}>Select all {scope.label.toLowerCase()}</ConsoleButton>}
    </fieldset>}
  </>
}

function Tick({ on }: { on: boolean }) {
  return <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
    strokeLinecap="round" strokeLinejoin="round" style={{ opacity: on ? 1 : 0 }}><path d="M5 12.5l4.5 4.5L19 7" /></svg>
}
