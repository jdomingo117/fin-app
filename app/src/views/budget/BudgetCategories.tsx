import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleEmpty, ConsoleMeter, ConsoleRow, ConsoleWarning, SignedAmount } from '../../components/console/ConsoleParts'
import type { BudgetItemsModel } from '../../components/BudgetItems'
import { budgetCategoryRows, type BudgetCategoryRow } from '../../lib/budgetConsole'
import { consoleMoney } from '../../components/console/ConsoleHub'
import { budgetCategoryLook, type ChipLook } from '../../components/console/IconChip'
import '../../components/console/console-plan.css'

/** Spent of planned, the percent and any carry, in the words the Classic rows use. */
function rowMeta(row: BudgetCategoryRow, carriedLabel: string) {
  const { planned, spent, carry } = row
  const spending = spent.availability !== 'known' ? 'Spending unavailable'
    : planned.availability !== 'known' ? `${consoleMoney(spent.cents)} spent · plan unavailable`
    : `${consoleMoney(spent.cents)} of ${consoleMoney(planned.cents)}${row.progress === undefined ? '' : ` · ${row.progress}%`}`
  const carried = carry.availability === 'known' && carry.cents !== 0 ? ` · ${consoleMoney(carry.cents, true)} ${carriedLabel}` : ''
  return spending + carried
}

const everydayLook: ChipLook = { glyph: 'budget', hue: 255 }
const otherLook: ChipLook = { glyph: 'other', hue: 255, muted: true }

/** The everyday allowance by category, with the actions that move or review it. */
export default function BudgetCategories({ model, redacted }: { model: BudgetItemsModel; redacted: boolean }) {
  const { presentation: p, canWrite, d, setTask } = model
  const rows = budgetCategoryRows(p)
  const policyManaged = !!d.rollover_policy?.timeline.length
  const carriedLabel = d.rollover?.enabled ? 'carried across categories' : 'carried over'
  const money = (cents: number | undefined) => redacted ? 'Hidden' : Number.isFinite(cents) ? consoleMoney(cents!) : 'unavailable'
  return <ConsoleModule title="Categories" tools={<ConsoleButton disabled={!canWrite || policyManaged} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'limits' }) }}>Category limits</ConsoleButton>}>
    <p className="console-plan-note">{p.categoryMode === 'unavailable' ? 'Category details unavailable.' : p.categoryMode === 'limits'
      ? 'Category limits on. Keep an eye on a few categories. The rest stays together.'
      : 'One shared allowance covers everyday costs. Category limits are optional.'}</p>
    {p.coverage === 'none' && <ConsoleWarning>Manual plan · recorded spending is unavailable; remaining amounts are provisional.</ConsoleWarning>}
    {p.phase === 'future' && <ConsoleWarning>Future allowance · balances are provisional and spending is not recorded activity.</ConsoleWarning>}
    {p.everyday.remaining.freshness === 'stale' && <ConsoleWarning>Previously loaded amounts · finish the data check or check the saved result before relying on these figures.</ConsoleWarning>}
    {p.everyday.remaining.availability === 'unavailable' && <ConsoleWarning>Balances are unavailable. Refresh saved data before relying on them.</ConsoleWarning>}
    {p.categoryMode === 'unavailable' ? <ConsoleEmpty as="p">Category figures need a fresh, compatible Budget read.</ConsoleEmpty>
      : <ul className="console-rows console-plan-rows" aria-label="Everyday spending by category">
        {rows.map(row => {
          const { remaining } = row
          const over = remaining.availability === 'known' && remaining.cents < 0
          const look = row.id === 'other' ? otherLook : p.categoryMode === 'pool' ? everydayLook : budgetCategoryLook(row.name)
          return <ConsoleRow key={row.id} lead={{ look }} name={row.name} meta={redacted ? undefined : rowMeta(row, carriedLabel)}
            detail={row.progress !== undefined && <ConsoleMeter percent={row.progress} variant="card" redacted={redacted} />}
            trailing={<span className="console-plan-figure" data-budget-category={row.id} data-over={over || undefined}>
              {remaining.availability === 'known'
                ? <SignedAmount cents={Math.abs(remaining.cents)} signed={false} colour="neutral" redacted={redacted} hiddenLabel="Hidden" />
                : <span>Unavailable</span>}
              <small>{over ? 'over plan' : 'left'}</small>
            </span>} />
        })}
      </ul>}
    <div className="console-budget-actions">
      <ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'move' }) }}>Move an allowance</ConsoleButton>
      <ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'match', lineId: p.everyday.id ?? '' }) }}>Review activity & credits</ConsoleButton>
      <ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'item', type: 'reserve' }) }}>Add a set-aside fund</ConsoleButton>
      <ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'item', type: 'contribution' }) }}>Plan a transfer</ConsoleButton>
    </div>
    {policyManaged && <p className="console-plan-note">Use Rollover and category settings to change next-budget categories and decide where their balances go.</p>}
    <p className="console-plan-note">One shared total. Nothing counted twice. Bills and set-asides you match aren’t counted as everyday spending too.
      Unmatched refunds ({money(d.unassigned_credit_cents)}) and spending you’ve excluded ({money(d.excluded_cents)}) stay separate.</p>
  </ConsoleModule>
}
