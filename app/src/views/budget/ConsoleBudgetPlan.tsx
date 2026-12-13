import { useId, useState } from 'react'
import BudgetValue from '../../components/BudgetValue'
import { useBudgetSheetColumn } from '../../components/budget/useBudgetSheetColumn'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleMeter, ConsoleRow, ConsoleWarning } from '../../components/console/ConsoleParts'
import { ConsolePills } from '../../components/console/ConsolePills'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { budgetValueQualification, type BudgetPresentation, type BudgetValue as Value } from '../../lib/budgetPresentation'
import { budgetSheet, budgetSplit, evenPace } from '../../lib/budgetSheet'
import { useMoney } from '../../components/budget/useBudgetMoney'

const columns = [
  { value: 'planned', label: 'Planned' },
  { value: 'spent', label: 'Spent' },
  { value: 'third', label: 'Left' },
] as const

function negative(value: Value) {
  return value.availability === 'known' && value.cents < 0
}

function hasCash(value: Value) {
  return value.availability !== 'known' || value.cents !== 0
}

function qualifications(...values: (Value | null)[]) {
  const notes = new Set(values.flatMap(value => value ? budgetValueQualification(value).split('; ').filter(Boolean) : []))
  return notes.size ? [`About these figures: ${[...notes].join('; ')}.`] : []
}

function Split({ presentation: p }: { presentation: BudgetPresentation }) {
  const money = useMoney()
  const redacted = useRedactBalances()
  const split = budgetSplit(p)
  const { expected, cashOnce, unallocated } = p.income
  const allocated = p.sheet.allocated
  if (!split || expected.availability !== 'known' || cashOnce.availability !== 'known'
    || unallocated.availability !== 'known' || allocated.availability !== 'known')
    return <ConsoleEmpty as="p">The money split isn’t available until every planned total can be read. The amounts below show what is known.</ConsoleEmpty>
  const income = `${money(expected.cents)} income${cashOnce.cents > 0 ? ` + ${money(cashOnce.cents)} existing cash` : ''}`
  const result = split.over ? `${money(-unallocated.cents)} more than you expect` : `${money(unallocated.cents)} still to plan`
  return <>
    <p className="console-plan-note">{income}, minus {money(allocated.cents)} planned, leaves {result}.</p>
    <ul className="console-rows" aria-label="Where your money goes">
      {split.segments.map(segment => <ConsoleRow key={segment.key} name={segment.label}
        trailing={<span className="console-row-amount">{money(segment.cents)}</span>}
        detail={<ConsoleMeter variant="share" percent={segment.percent} redacted={redacted} />} />)}
    </ul>
    {split.over && <ConsoleWarning>Your plan uses more than the money you expect. Adjust an amount to close the gap.</ConsoleWarning>}
  </>
}

type PlanProps = { presentation: BudgetPresentation; canEdit: boolean; onEdit: () => void; onActivity: () => void }

export default function ConsoleBudgetPlan({ presentation: p, canEdit, onEdit, onActivity }: PlanProps) {
  const money = useMoney()
  const redacted = useRedactBalances()
  const [column, chooseColumn] = useBudgetSheetColumn()
  const [selected, setSelected] = useState<string | null>(null)
  const explanationId = useId()
  const groups = budgetSheet(p, money)
  const pace = evenPace(p)
  const { expected, cashOnce, unallocated, futureUnallocated } = p.income
  const allocated = p.sheet.allocated
  const result = negative(unallocated) ? 'Funding gap' : 'Still to plan'
  const showCash = hasCash(cashOnce)
  const amount = (value: Value) => value.availability === 'known' ? money(value.cents) : 'unavailable'
  const summary = [
    { id: 'income', name: 'Expected income', value: expected, lines: ['Your estimate of take-home pay for this budget. It isn’t income already received.', ...qualifications(expected)] },
    ...(showCash ? [{ id: 'cash-once', name: 'Existing cash to use once', value: cashOnce,
      lines: ['A one-off top-up from money you already have. It isn’t repeated in future budgets.', ...qualifications(cashOnce)] }] : []),
    { id: 'allocated', name: 'Total planned', value: allocated, lines: [`Every planned amount in this budget, added up by the server. ${amount(allocated)}.`, ...qualifications(allocated)] },
    { id: 'unallocated', name: result, value: unallocated, lines: [
      `${result} ${amount(unallocated)} = expected income ${amount(expected)}${showCash ? ` + existing cash ${amount(cashOnce)}` : ''} − total planned ${amount(allocated)}.`,
      negative(unallocated) ? 'Your plan uses more than you expect to have. Lower an amount, or check your income.' : 'Money with no job yet. You can give it to a bill, a goal, or keep it as a buffer.',
      ...qualifications(unallocated, expected, allocated),
    ] },
  ]
  const rows = groups.map(group => ({
    ...group,
    entries: [
      ...group.rows.map(row => ({
        ...row,
        id: `row:${row.id}`,
        explain: row.pace && row.meter && pace && !redacted
          ? [...row.explain, `Today is day ${pace.day} of ${pace.days}. The tick shows where spending at an even pace would be.`]
          : row.explain,
      })),
      ...(group.total ? [{
        ...group.total,
        id: `total:${group.key}`,
        name: `Total ${group.title.toLowerCase()}`,
        lineId: null, note: null, meter: null, pace: false, child: false,
        over: group.key === 'fixed' && negative(group.total.third),
        explain: [`Totals for this group as saved by the server. Planned ${amount(group.total.planned)}${group.total.spent ? `, ${group.spentLabel.toLowerCase()} ${amount(group.total.spent)}` : ''}, ${group.thirdLabel.toLowerCase()} ${amount(group.total.third)}.`,
          ...qualifications(group.total.planned, group.total.spent, group.total.third)],
      }] : []),
    ],
  }))
  const explanations = [
    ...summary.map(fact => ({ id: fact.id, name: fact.name, lines: fact.lines })),
    ...rows.flatMap(group => group.entries.map(row => ({ id: row.id, name: row.name, lines: row.explain }))),
  ]
  const explanation = explanations.find(entry => entry.id === selected)
  const rowButton = (id: string) => ({
    'aria-pressed': selected === id,
    'aria-controls': explanationId,
    onClick: () => setSelected(previous => previous === id ? null : id),
  })
  return <>
    <ConsoleModule title="Your allowances" tools={<ConsoleButton disabled={!canEdit} onClick={onEdit}>Adjust plan</ConsoleButton>}>
      {p.phase === 'past' && <p className="console-plan-note">Selected past budget. Its amounts are read-only.</p>}
      {p.phase === 'future' && <p className="console-plan-note">Selected future budget. Spending isn’t recorded yet.</p>}
      {expected.freshness === 'stale' && <ConsoleWarning role="status">Previously loaded plan. These figures may be out of date.</ConsoleWarning>}
      {p.plan.lines.length ? <>
        <Split presentation={p} />
        <ul className="console-rows" aria-label="Saved plan totals">
          {summary.map(fact => <ConsoleRow key={fact.id} name={fact.name} button={rowButton(fact.id)}
            trailing={<span className="console-row-amount"><BudgetValue name={`plan-${fact.id}`} value={fact.value} /></span>} />)}
        </ul>
        <div className="console-budget-actions">
          <ConsoleButton onClick={onActivity}>View allowance activity</ConsoleButton>
        </div>
      </> : <ConsoleEmpty as="p">Saved allocations are unavailable. Refresh before reviewing this plan.</ConsoleEmpty>}
      <p className="console-plan-note">Planned amounts are allocations, not payments or a bank balance. Existing reserves and carried amounts are separate from new allocations, and adjusting this plan doesn’t move bank money.</p>
      <div className="console-budget-explanation" id={explanationId} role="status">
        {explanation ? <><h3 className="console-budget-subtitle">{explanation.name}</h3>{explanation.lines.map(line => <p className="console-plan-note" key={line}>{line}</p>)}</>
          : <p className="console-plan-note">Choose an item to see how its numbers are worked out.</p>}
      </div>
      {!!rows.length && <div className="console-budget-plan-columns"><ConsolePills label="Column to show"
        options={columns} value={column} onChange={chooseColumn} /></div>}
      {rows.map(group => <ul key={group.key} className="console-rows console-budget-sheet-rows" data-column={column} aria-label={group.title}>
        <li className="console-budget-subtitle console-budget-sheet-heading">{group.title}</li>
        {group.entries.map(row => <ConsoleRow key={row.id} name={row.name} meta={row.note}
          button={{ ...rowButton(row.id), 'data-plan-line': row.lineId ?? undefined, 'data-plan-child': row.child || undefined }}
          detail={row.meter && <ConsoleMeter percent={row.meter.value / row.meter.max * 100}
            comparison={row.pace ? pace?.percent : undefined} variant={row.pace && pace ? 'comparison' : 'progress'} redacted={redacted} />}
          trailing={<span className="console-budget-sheet-values">
            {([
              ['planned', 'Planned', row.planned],
              ['spent', group.spentLabel, row.spent],
              ['third', group.thirdLabel, row.third],
            ] as const).map(([key, label, value]) => <span key={key} data-sheet-column={key}>
              <small>{label}</small>
              <span data-sign={key === 'third' && row.over && !redacted ? 'negative' : undefined}>
                {value ? <BudgetValue value={value} name={key === 'planned' && row.lineId ? `plan-line-${row.lineId}` : undefined} />
                  : <>—<span className="sr-only">Not applicable</span></>}
              </span>
            </span>)}
          </span>} />)}
      </ul>)}
    </ConsoleModule>
    <ConsoleModule title="Future allowances">
      <details className="console-budget-item">
        <summary className="console-control console-button">See saved future allowances</summary>
        <p className="console-plan-note">Continuing plan · separate from the selected budget. Existing-cash top-ups do not repeat. A scheduled frequency change keeps its separately reviewed amounts in settings.</p>
        <ul className="console-rows" aria-label="Saved future allowances">
          <ConsoleRow name="Future expected income" trailing={<BudgetValue name="plan-future-income" value={p.plan.futureIncome} />} />
          {p.plan.futureAvailable && p.plan.futureLines.map(line => <ConsoleRow key={line.id} name={line.name}
            trailing={<BudgetValue name={`plan-future-line-${line.id}`} value={line.planned} />} />)}
          <ConsoleRow name={negative(futureUnallocated) ? 'Future funding gap' : 'Future still to plan'}
            trailing={<BudgetValue name="plan-future-unallocated" value={futureUnallocated} />} />
        </ul>
        {(!p.plan.futureAvailable || !p.plan.futureLines.length) &&
          <ConsoleEmpty as="p">Saved future allowances are unavailable. Refresh the budget before reviewing them.</ConsoleEmpty>}
      </details>
    </ConsoleModule>
  </>
}
