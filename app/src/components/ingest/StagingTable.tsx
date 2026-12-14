import { Select } from '../Controls'
import { ConsoleSelect } from '../console/ConsoleControls'
import { ConsolePills } from '../console/ConsolePills'
import { SignedAmount } from '../console/ConsoleParts'
import { useConsoleDayLabel } from '../../hooks/useConsoleDayLabel'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { useView } from '../../router'
import { useMemo, useState } from 'react'
import type { StagedRow } from '../../lib/csv/pipeline'
import { stagingBadgeLabel, stagingFilterOptions, type StagingBadgeKind } from '../../lib/ingestionView'
import { CATEGORY_TAXONOMY, FULL_TAXONOMY, ALL_CATEGORIES, categoryDisplayName, UNCATEGORIZED, type CustomSubcategory } from '../../data'

/**
 * The staging buffer (SRD §6.E).
 *
 * Replaces a read-only five-row preview that showed no category, no merchant
 * and no way to fix anything. Everything that will be written is visible and
 * correctable here, because the moment after commit is the wrong time to
 * discover that a mapping was wrong — there is no bulk re-categorisation UI.
 */

const money = (cents: number | null) =>
  cents === null
    ? '—'
    : `${cents < 0 ? '-' : ''}$${(Math.abs(cents) / 100).toLocaleString('en-AU', {
      minimumFractionDigits: 2, maximumFractionDigits: 2,
    })}`

function Badge({ kind, consoleStyle }: { kind: StagingBadgeKind; consoleStyle?: boolean }) {
  if (consoleStyle) {
    return (
      <span className="console-staging-tag" data-tone={kind}>
        {stagingBadgeLabel(kind)}
      </span>
    )
  }
  const map = {
    'bad-date': { label: 'bad date', cls: 'border-[var(--color-neg)] text-[var(--color-neg)]' },
    'no-amount': { label: 'no amount', cls: 'border-[var(--color-neg)] text-[var(--color-neg)]' },
    duplicate: { label: 'duplicate', cls: 'border-[var(--hair)] text-muted' },
    review: { label: 'review', cls: 'border-[var(--color-warn)] text-[var(--color-warn)]' },
  }[kind]
  return (
    <span className={`rounded border px-1.5 py-0.5 text-[11.5px] font-semibold uppercase tracking-wide ${map.cls}`}>
      {map.label}
    </span>
  )
}

export default function StagingTable({
  rows,
  onChange,
  categorizing,
  customSubcategories,
}: {
  rows: StagedRow[]
  onChange: (rows: StagedRow[]) => void
  categorizing: boolean
  customSubcategories: CustomSubcategory[]
}) {
  const formatDay = useConsoleDayLabel()
  const consoleStyle = useView().theme === 'console'
  const redacted = useRedactBalances() && consoleStyle
  const FieldSelect = consoleStyle ? ConsoleSelect : Select
  const [filter, setFilter] = useState<'all' | 'review' | 'issues'>('all')
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const visible = useMemo(() => {
    if (filter === 'review') return rows.filter((r) => r.needsReview || r.category === UNCATEGORIZED)
    if (filter === 'issues') return rows.filter((r) => r.issues.length > 0)
    return rows
  }, [rows, filter])

  const counts = useMemo(() => ({
    all: rows.length,
    review: rows.filter((r) => r.needsReview || r.category === UNCATEGORIZED).length,
    issues: rows.filter((r) => r.issues.length > 0).length,
  }), [rows])

  const setRow = (id: string, patch: Partial<StagedRow>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)))

  /** Bulk edit is the point of the selection — fixing 40 rows one at a time is not a workflow. */
  const bulkCategory = (category: string) => {
    if (selected.size === 0) return
    onChange(rows.map((r) => (selected.has(r.id)
      ? { ...r, category, subcategory: null, categorySource: 'user' as const, needsReview: false }
      : r)))
    setSelected(new Set())
  }

  const toggle = (id: string) => {
    const next = new Set(selected)
    next.has(id) ? next.delete(id) : next.add(id)
    setSelected(next)
  }

  const allVisibleSelected = visible.length > 0 && visible.every((r) => selected.has(r.id))

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {consoleStyle ? (
          <div className="console-staging-pills">
            <ConsolePills
              label="Filter staged rows"
              options={stagingFilterOptions(counts)}
              value={filter}
              onChange={setFilter}
            />
          </div>
        ) : (
          <div className="flex gap-1.5">
            {(['all', 'review', 'issues'] as const).map((f) => (
              <button
                key={f}
                type="button"
                data-control-kind="chip"
                onClick={() => setFilter(f)}
                aria-pressed={filter === f}
                className={`min-h-11 rounded-[8px] border px-3 py-2 text-[13px] font-medium transition ${
                  filter === f
                    ? 'border-accent bg-[var(--accent-wash)] text-accent-ink'
                    : 'border-[var(--hair)] text-muted hover:bg-black/[0.02]'
                }`}
              >
                {f === 'all' ? 'All' : f === 'review' ? 'Needs review' : 'Issues'} ({counts[f]})
              </button>
            ))}
          </div>
        )}

        {selected.size > 0 && (
          <div className={consoleStyle ? 'flex flex-wrap items-center gap-2' : 'flex items-center gap-2'}>
            <span className={consoleStyle ? 'console-ingestion-help' : 'text-[13px] text-ink2'} aria-live="polite">
              {consoleStyle ? `${selected.size} selected` : `${selected.size} selected →`}
            </span>
            <FieldSelect
              value=""
              onChange={bulkCategory}
              inputClassName="min-h-11"
              ariaLabel="Set category for selected rows"
            >
              <option value="" disabled>Set category…</option>
              {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{categoryDisplayName(c)}</option>)}
            </FieldSelect>
          </div>
        )}
      </div>

      <div className={consoleStyle
        ? 'console-staging-table-wrap max-h-[420px] overflow-auto'
        : 'console-ingestion-review-table max-h-[420px] overflow-auto rounded-[10px] border border-[var(--hair)] bg-[var(--color-surface)]'}
      >
        <table className="w-full border-collapse text-[12.5px]">
          <caption className="sr-only">Transactions staged for import and category review</caption>
          <thead className={consoleStyle ? 'sticky top-0 z-10' : 'sticky top-0 z-10 bg-[var(--color-surface)]'}>
            <tr className={consoleStyle ? 'console-staging-head-row text-left' : 'border-b border-[var(--hair)] text-left'}>
              <th className="w-11 px-0 py-0">
                <label className="grid min-h-11 min-w-11 cursor-pointer place-items-center">
                  <span className="sr-only">Select all visible rows</span>
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={() => setSelected(allVisibleSelected
                      ? new Set()
                      : new Set(visible.map((r) => r.id)))}
                  />
                </label>
              </th>
              <th className={consoleStyle ? 'px-2 py-2.5 font-normal' : 'px-2 py-2 font-medium text-muted'}>Date</th>
              <th className={consoleStyle ? 'px-2 py-2.5 font-normal' : 'px-2 py-2 font-medium text-muted'}>Merchant</th>
              <th className={consoleStyle ? 'px-2 py-2.5 font-normal' : 'px-2 py-2 font-medium text-muted'}>Category</th>
              <th className={consoleStyle ? 'px-2 py-2.5 text-right font-normal' : 'px-2 py-2 text-right font-medium text-muted'}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => {
              const blocked = r.issues.length > 0
              const subcategoryOptions = [
                ...(FULL_TAXONOMY[r.category] ?? []),
                ...customSubcategories
                  .filter((item) => item.category === r.category)
                  .map((item) => item.displayName),
              ]
              const rowClass = consoleStyle
                ? [
                    'console-staging-row',
                    blocked ? 'console-staging-row-blocked' : '',
                    selected.has(r.id) ? 'console-staging-row-selected' : '',
                  ].filter(Boolean).join(' ')
                : `border-b border-[var(--hair-soft)] last:border-0 ${
                    blocked ? 'bg-[var(--color-neg)]/5' : ''
                  } ${selected.has(r.id) ? 'bg-[var(--accent-wash)]' : ''}`
              return (
                <tr key={r.id} className={rowClass}>
                  <td className="px-0 py-0">
                    <label className="grid min-h-11 min-w-11 cursor-pointer place-items-center">
                      <span className="sr-only">Select {r.merchantDisplay}</span>
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        onChange={() => toggle(r.id)}
                      />
                    </label>
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5 tabular-nums">
                    {formatDay(r.date) ?? (consoleStyle
                      ? <span className="console-staging-unparseable">Unparseable</span>
                      : <span className="text-[var(--color-neg)]">unparseable</span>)}
                  </td>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="max-w-[260px] truncate"
                        title={r.originalDescription}
                        data-console-record-label={consoleStyle || undefined}
                      >
                        {r.merchantDisplay}
                      </span>
                      {r.issues.map((i) => <Badge key={i} kind={i} consoleStyle={consoleStyle} />)}
                      {r.occurrence > 0 && !blocked && <Badge kind="duplicate" consoleStyle={consoleStyle} />}
                      {r.needsReview && <Badge kind="review" consoleStyle={consoleStyle} />}
                    </div>
                  </td>
                  <td className="px-2 py-1.5">
                    {categorizing && r.categorySource === null ? (
                      <span className={consoleStyle ? 'console-ingestion-help' : 'text-muted'}>…</span>
                    ) : (
                      <div className="flex items-center gap-1">
                        <FieldSelect
                          value={r.category}
                          onChange={(value) => setRow(r.id, {
                            category: value, subcategory: null,
                            categorySource: 'user', needsReview: false,
                          })}
                          className="min-w-36"
                          ariaLabel={`Category for ${r.merchantDisplay}`}
                        >
                          {ALL_CATEGORIES.map((c) => (
                            <option key={c} value={c}>{categoryDisplayName(c)}</option>
                          ))}
                        </FieldSelect>
                        {subcategoryOptions.length > 0 && (
                          <FieldSelect
                            value={r.subcategory ?? ''}
                            onChange={(value) => setRow(r.id, {
                              subcategory: value || null,
                              categorySource: 'user', needsReview: false,
                            })}
                            className="min-w-36"
                            ariaLabel={`Subcategory for ${r.merchantDisplay}`}
                          >
                            <option value="">—</option>
                            {subcategoryOptions.map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </FieldSelect>
                        )}
                      </div>
                    )}
                  </td>
                  <td className={consoleStyle
                    ? 'whitespace-nowrap px-2 py-1.5 text-right'
                    : `whitespace-nowrap px-2 py-1.5 text-right tabular-nums ${(r.amountCents ?? 0) > 0 ? 'text-pos' : ''}`}
                  >
                    {consoleStyle
                      ? r.amountCents === null
                        ? '—'
                        : <SignedAmount cents={r.amountCents} redacted={redacted} hiddenLabel="Hidden" />
                      : money(r.amountCents)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {counts.issues > 0 && (
        <p className={consoleStyle ? 'console-ingestion-help' : 'text-[13px] text-ink2'}>
          {counts.issues} row{counts.issues === 1 ? '' : 's'} cannot be imported and will be
          skipped. Fix the source file and re-upload if you need them — they are excluded
          rather than guessed at.
        </p>
      )}
    </div>
  )
}

export { CATEGORY_TAXONOMY }
