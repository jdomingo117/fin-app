import { useReport } from '../hooks/useReport'
import { useData } from '../contexts/DataContext'
import { useEffect, useMemo, useState } from 'react'
import { ALL_CATEGORIES, FULL_TAXONOMY, fmtCents, type CustomSubcategory, type Txn } from '../data'
import { KIND_LABELS, TRANSACTION_KINDS, type TransactionKind } from '../lib/classification'
import { supabase } from '../lib/supabaseClient'
import { Button, Select } from './Controls'
import { useView } from '../router'
import { ConsoleDialogButton, ConsoleSelect, consoleButtonClass } from './console/ConsoleControls'
import { SignedAmount } from './console/ConsoleParts'
import { consoleMoney } from './console/ConsoleHub'

type Draft = { amount: string; kind: TransactionKind; category: string; subcategory: string; note: string }
const cents = (value: string) => {
  const match = value.trim().match(/^(-?)(\d+)(?:\.(\d{0,2}))?$/)
  if (!match) return null
  return (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0')))
}
const dollars = (value: number) => (value / 100).toFixed(2)

function defaultDrafts(transaction: Txn): Draft[] {
  if (transaction.allocations?.length) return transaction.allocations.map((a) => ({ amount: dollars(a.amount), kind: a.kind, category: a.category, subcategory: a.subcategory ?? '', note: a.note ?? '' }))
  const first = Math.trunc(transaction.amount / 2)
  return [first, transaction.amount - first].map((amount) => ({ amount: dollars(amount), kind: transaction.kind, category: transaction.cat, subcategory: transaction.subcat ?? '', note: '' }))
}

export default function TransactionSplitEditor({ transaction, customSubcategories, onChanged }: { transaction: Txn; customSubcategories: CustomSubcategory[]; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [drafts, setDrafts] = useState<Draft[]>(() => defaultDrafts(transaction))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [lastEdit, setLastEdit] = useState<string | null>(null)
  const { reportRevision } = useData()
  // Console follows the drawer: Console type, controls and amounts. Classic is unchanged.
  const consoleStyle = useView().theme === 'console'
  const FieldSelect = consoleStyle ? ConsoleSelect : Select
  const Action = consoleStyle ? ConsoleDialogButton : Button
  const fieldLabel = consoleStyle ? 'console-dialog-field' : 'grid gap-1 text-[11px] font-semibold text-ink2'
  const money = (cents: number) => consoleStyle ? consoleMoney(cents) : fmtCents(cents)
  const history = useReport(['split history',transaction.id,reportRevision],async tenant => {
    const { data,error } = await supabase.from('transaction_allocation_edits').select('id,undone_at')
      .eq('tenant_id',tenant).eq('transaction_id',transaction.id).order('created_at',{ascending:false}).limit(1)
    if (error) throw error
    return data[0] && !data[0].undone_at ? data[0].id as string : null
  }, open)
  const latestUndoable = history.data
  useEffect(() => { setDrafts(defaultDrafts(transaction)); setLastEdit(null) }, [transaction.id, transaction.allocations])
  const parsed = drafts.map((draft) => cents(draft.amount))
  const total = parsed.every((amount) => amount != null) ? parsed.reduce((sum, amount) => sum + (amount ?? 0), 0) : null
  const remainder = total == null ? null : transaction.amount - total
  const valid = drafts.length >= 2 && total === transaction.amount && parsed.every((amount) => amount !== 0)
  const options = (category: string) => [...(FULL_TAXONOMY[category] ?? []), ...customSubcategories.filter((item) => item.category === category).map((item) => item.displayName)]
  const update = (index: number, patch: Partial<Draft>) => setDrafts((current) => current.map((item, i) => i === index ? { ...item, ...patch } : item))
  const save = async () => {
    if (!valid) return
    setSaving(true); setError('')
    const { data, error: invokeError } = await supabase.functions.invoke('manage-transaction-split', { body: { action: 'replace', transaction_id: transaction.id, allocations: drafts.map((draft, position) => ({ position, amount: parsed[position], kind: draft.kind, category: draft.category, subcategory: draft.subcategory || null, note: draft.note || null })) } })
    setSaving(false)
    if (invokeError) { setError(invokeError.message || 'Could not save split.'); return }
    setLastEdit(data.edit_id); await onChanged()
  }
  const undo = async () => {
    const editId = lastEdit ?? latestUndoable
    if (!editId) return
    setSaving(true); setError('')
    const { error: invokeError } = await supabase.functions.invoke('manage-transaction-split', { body: { action: 'undo', edit_id: editId } })
    setSaving(false)
    if (invokeError) { setError(invokeError.message || 'Could not undo split.'); return }
    setLastEdit(null);  await onChanged()
  }
  const protectedRow = transaction.pending || (transaction.kind === 'adjustment' && transaction.kindSource === 'system')
  const summary = useMemo(() => transaction.allocations?.map((a) => `${money(a.amount)} ${a.category}${a.subcategory ? ` · ${a.subcategory}` : ''}`).join(' · '), [transaction.allocations, consoleStyle])
  return <section className="mt-7 border-t border-[var(--hair)] pt-5" aria-labelledby="split-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 id="split-title" data-module-title={consoleStyle || undefined} className={consoleStyle ? 'console-module-title' : 'font-display text-[15px] font-bold text-ink'}>Split transaction</h3><p className={consoleStyle ? 'console-dialog-note mt-1' : 'mt-1 text-[12px] text-muted'}>Allocate the exact bank amount across purposes without changing the account ledger.</p></div>
      {!protectedRow && <Action variant="ghost" onClick={() => setOpen((value) => !value)}>{open ? 'Close split editor' : transaction.allocations?.length ? 'Edit split' : 'Split transaction'}</Action>}
    </div>
    {protectedRow && <p className={consoleStyle ? 'console-dialog-note mt-3' : 'mt-3 rounded-lg border border-[var(--hair)] bg-[var(--hair-soft)] p-3 text-[12px] text-ink2'}>Pending and system-adjustment transactions cannot be split.</p>}
    {!open && summary && <p className={consoleStyle ? 'mt-3 text-[14px] leading-relaxed' : 'mt-3 text-[12px] leading-relaxed text-ink2'}>{summary}</p>}
    {open && <div className="mt-4 grid gap-3">
      {drafts.map((draft, index) => <div key={index} className={consoleStyle ? 'console-dialog-group' : 'rounded-xl border border-[var(--hair)] bg-[var(--input-bg)] p-3'}>
        <div className="flex items-center justify-between"><strong className={consoleStyle ? 'text-[14px] font-medium' : 'text-[12px] text-ink'}>Allocation {index + 1}</strong>{drafts.length > 2 && <button type="button" className={consoleStyle ? consoleButtonClass('link') : 'min-h-11 px-2 text-[11px] font-semibold text-neg'} onClick={() => setDrafts((items) => items.filter((_, i) => i !== index))}>Remove</button>}</div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className={fieldLabel}>Amount
            <input aria-label={`Allocation ${index + 1} amount`} value={draft.amount} onChange={(event) => update(index, { amount: event.target.value.replace(/[^0-9.-]/g, '') })} className={consoleStyle ? 'console-control px-3 text-[14px] tabular-nums outline-none' : 'min-h-11 rounded-[10px] border border-[var(--hair)] bg-surface px-3 text-[13px] tabular-nums text-ink outline-none focus:border-accent focus:ring-4 focus:ring-[var(--accent-wash)]'} />
          </label>
          <label className={fieldLabel}>Kind<FieldSelect value={draft.kind} onChange={(value) => update(index, { kind: value as TransactionKind })} ariaLabel={`Allocation ${index + 1} kind`}>{TRANSACTION_KINDS.map((kind) => <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>)}</FieldSelect></label>
          <label className={fieldLabel}>Category<FieldSelect value={draft.category} onChange={(value) => update(index, { category: value, subcategory: '' })} ariaLabel={`Allocation ${index + 1} category`}>{ALL_CATEGORIES.map((cat) => <option key={cat}>{cat}</option>)}</FieldSelect></label>
          <label className={fieldLabel}>Subcategory<FieldSelect value={draft.subcategory} onChange={(value) => update(index, { subcategory: value })} ariaLabel={`Allocation ${index + 1} subcategory`}><option value="">No subcategory</option>{options(draft.category).filter((value) => !(draft.category === 'Transfer' && value === 'Reconciliation')).map((value) => <option key={value}>{value}</option>)}</FieldSelect></label>
        </div>
        <input aria-label={`Allocation ${index + 1} note`} value={draft.note} maxLength={160} onChange={(event) => update(index, { note: event.target.value })} placeholder="Optional note" className={consoleStyle ? 'console-control mt-2 w-full px-3 text-[14px] outline-none' : 'mt-2 min-h-11 w-full rounded-[10px] border border-[var(--hair)] bg-surface px-3 text-[12px] text-ink outline-none focus:border-accent focus:ring-4 focus:ring-[var(--accent-wash)]'} />
      </div>)}
      {drafts.length < 50 && <Action variant="ghost" className={consoleStyle ? 'justify-self-start' : undefined} onClick={() => setDrafts((items) => [...items, { amount: '0.00', kind: transaction.kind, category: transaction.cat, subcategory: transaction.subcat ?? '', note: '' }])}>Add allocation</Action>}
      {consoleStyle ? <p className={remainder === 0 ? 'console-dialog-note' : 'text-[13px] text-warn'} aria-live="polite">
        Allocated {total == null ? '—' : <SignedAmount cents={total} signed={false} colour="neutral" />} of <SignedAmount cents={transaction.amount} signed={false} colour="neutral" />
        {remainder ? <> · <SignedAmount cents={remainder} signed={false} colour="neutral" /> remaining</> : ' · Exact'}
      </p> : <div className={`rounded-lg border p-3 text-[12px] ${remainder === 0 ? 'border-[var(--hair)] text-ink2' : 'border-warn text-warn'}`} aria-live="polite">Allocated {total == null ? '—' : fmtCents(total)} of {fmtCents(transaction.amount)}{remainder ? ` · ${fmtCents(remainder)} remaining` : ' · Exact'}</div>}
      <div className="flex flex-wrap gap-2"><Action onClick={() => void save()} disabled={saving || !valid}>{saving ? 'Saving…' : 'Save split'}</Action>{(lastEdit || latestUndoable) && <Action variant="ghost" onClick={() => void undo()} disabled={saving}>Undo split change</Action>}</div>
      {error && <p role="alert" className={consoleStyle ? 'text-[13px] text-warn' : 'text-[12px] text-neg'}>{error}</p>}
    </div>}
  </section>
}
