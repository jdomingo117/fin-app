import type { ReactNode } from 'react'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleButton, consoleButtonClass } from '../../components/console/ConsoleControls'
import { ConsoleEmpty, ConsoleMeter, ConsoleRow, ConsoleWarning } from '../../components/console/ConsoleParts'
import { IconChip, billLook, goalLook, type ChipLook } from '../../components/console/IconChip'
import BudgetValue from '../../components/BudgetValue'
import { billUpdate, type BudgetItemsModel } from '../../components/BudgetItems'
import { commitmentSummaryLabel } from '../../components/budget/BudgetCommitments'
import { goalEstimateLine, goalSummaryLabel } from '../../components/budget/BudgetGoals'
import { suggestionAmount, suggestionMeta, suggestionSaved, useBillSuggestions } from '../../components/budget/BudgetBillFinder'
import { hasUnplanned } from '../../components/budget/BudgetUnplanned'
import { useConsoleDayLabel } from '../../hooks/useConsoleDayLabel'
import { IMPORT_GAP_NOTE } from '../../lib/budgetBillSuggestions'
import type { BudgetItem, BudgetItemConfig } from '../../lib/budgetItems'
import type { BudgetPresentation } from '../../lib/budgetPresentation'
import { useMoney } from '../../components/budget/useBudgetMoney'

const typeLabel = { bill: 'Regular bill', reserve: 'Set-aside fund', goal: 'Savings goal', contribution: 'Planned transfer' }

/** A list row that opens in place. Its actions stay in the page, so a task panel returns focus to the button that opened it. */
function ItemRow({ look, name, meta, amount, detail, children, id }: { look: ChipLook; name: string; meta: string; amount: ReactNode; detail?: ReactNode; children: ReactNode; id: string }) {
  return <li><details className="console-budget-item" data-budget-item={id}>
    <summary className="console-row"><IconChip look={look} />
      <span className="console-row-text"><span>{name}</span><small>{meta}</small>{detail}</span>
      <span className="console-row-amount tabular-nums">{amount}</span>
    </summary>
    <div className="console-budget-item-body">{children}</div>
  </details></li>
}

/** Notes that qualify every figure in a module: missing history, future dates and stale reads. */
function Qualifiers({ presentation: p, kind }: { presentation: BudgetPresentation; kind: 'payments' | 'purchases' }) {
  return <>
    {p.coverage !== 'complete' && <ConsoleWarning>{p.coverage === 'none' ? `Manual plan · recorded ${kind} are unavailable.` : p.coverage === 'unknown' ? 'Selected-account activity is unavailable.' : kind === 'payments' ? 'Known activity only · missing history can change matched amounts and balances.' : 'Known activity only · some account history is missing, so goal progress may change.'}</ConsoleWarning>}
    {p.phase === 'future' && <ConsoleWarning>{kind === 'payments' ? 'Future plan · recorded payments are unavailable for these dates.' : 'Future plan · balances are provisional and recorded purchases are unavailable.'}</ConsoleWarning>}
    {p.everyday.remaining.freshness === 'stale' && <ConsoleWarning>Previously loaded figures · refresh or check the saved result before relying on them.</ConsoleWarning>}
  </>
}

/** What every item says about planned money, and the way to change or match it. */
function ItemActions({ model, item }: { model: BudgetItemsModel; item: BudgetItem }) {
  const { s, d, canWrite, setTask } = model, c = item.config, money = useMoney()
  const update = billUpdate(item, d.recurring, money)
  return <>
    {item.changed_claims > 0 && <ConsoleWarning>{item.changed_claims} match(es) need review because the source changed. They no longer count as verified evidence.</ConsoleWarning>}
    <p className="console-plan-note">Planned amounts are not bank transfers or proof of cash available. Matched funding does not add the same money to your reserve again.</p>
    {!s.coverage_complete && <ConsoleWarning>Known activity only. Missing history may change the reserve and progress shown here.</ConsoleWarning>}
    {c?.planning_goal_id && <a className={consoleButtonClass('link')} href="/income">View linked Planning goal in Income · no scenario was changed</a>}
    {update && <ConsoleWarning>{update.message}</ConsoleWarning>}
    <div className="console-budget-actions">
      {c && <ConsoleButton disabled={!canWrite || item.archived} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'item', type: c.type, item }) }}>Adjust {item.name}</ConsoleButton>}
      <ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'match', lineId: item.line_id }) }}>Match activity</ConsoleButton>
      {update && <ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'item', type: 'bill', item, proposal: update.proposal }) }}>Review bill update</ConsoleButton>}
    </div>
  </>
}

function Commitments({ model }: { model: BudgetItemsModel }) {
  const { presentation: p, items, canWrite, setTask, promptShown, findBills } = model
  const formatDay = useConsoleDayLabel(), money = useMoney()
  const observed = p.actuals.net.availability === 'known'
  const lines = items.filter(i => ['fixed', 'reserve', 'contribution'].includes(i.kind) && i.config?.type !== 'goal')
  const groups = [{ kind: 'fixed', title: 'Bills & regular payments' }, { kind: 'reserve', title: 'Upcoming costs' }, { kind: 'contribution', title: 'Planned transfers' }]
  return <ConsoleModule title="Bills & commitments" tools={!promptShown && <span className="console-budget-tools">
    {findBills && <ConsoleButton onClick={findBills}>Find bills in my spending</ConsoleButton>}
    <ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'item', type: 'bill' }) }}>Add a bill</ConsoleButton>
  </span>}>
      <Qualifiers presentation={p} kind="payments" />
      {!lines.length && <ConsoleEmpty as="p">No bills yet. Adding the ones you pay regularly keeps them out of everyday spending.</ConsoleEmpty>}
      {groups.map(group => {
        const rows = lines.filter(i => i.kind === group.kind)
        if (!rows.length) return null
        return <section key={group.kind} aria-label={group.title}>
          <h3 className="console-budget-subtitle">{group.title}</h3>
          <ul className="console-rows console-plan-rows">{rows.map(item => {
            const row = p.commitments.find(r => r.id === item.line_id), detail = p.items.find(r => r.id === item.line_id), c = item.config
            return <ItemRow key={item.line_id} id={item.line_id} look={billLook} name={item.name} meta={commitmentSummaryLabel(item, p, formatDay)}
              amount={row ? <BudgetValue name={`commitment-planned:${item.line_id}`} value={row.planned} /> : 'Unavailable'}>
              <p className="console-plan-note">{c ? `${typeLabel[c.type]} · ${c.state === 'purchase-recorded' ? 'Purchase recorded' : c.state}` : 'Finish setup'}</p>
              {item.archived && <p className="console-plan-note">Archived · future allocations are zero. History and any remaining balance stay visible; later activity can still need review.</p>}
              {!c ? <p className="console-plan-note">{item.archived ? 'Archived · no future allocations. History is preserved.' : 'Add dates and purpose to finish setting it up.'}</p>
                : c.type === 'bill' ? <>
                  <p>{money(c.amount_cents)} per payment · {c.cadence}</p>
                  <ul className="console-budget-occurrences">{item.occurrences.length ? item.occurrences.map(o => <li key={o.date}>
                    {formatDay(o.date)} · {observed ? money(o.matched_cents) : 'Unavailable'} matched of {money(o.expected_cents)} · {observed ? money(Math.max(0, o.expected_cents - o.matched_cents)) : 'Unavailable'} still expected</li>)
                    : <li>No payments due in this saved period.</li>}</ul>
                </> : <>
                  <dl className="console-budget-totals">
                    <div><dt>Planned this period</dt><dd>{detail ? <BudgetValue value={detail.planned} /> : 'Unavailable'}</dd></div>
                    {(item.reserve_cents !== null || c.type === 'reserve') && <div><dt>Set aside in your budget</dt><dd>{detail ? <BudgetValue value={detail.reserve} /> : 'Unavailable'}</dd></div>}
                    <div><dt>Transfers matched</dt><dd>{detail ? <BudgetValue value={detail.bankConfirmed} /> : 'Unavailable'}</dd></div>
                    <div><dt>You’ve confirmed</dt><dd>{detail ? <BudgetValue value={detail.userConfirmed} /> : 'Unavailable'}</dd></div>
                  </dl>
                  <p>{c.type === 'contribution' ? 'A planned transfer is separate from recorded funding.' : c.target_cents === null ? 'No target cost set.' : `${c.estimated ? 'Estimated target' : 'Target'} ${money(c.target_cents)}${c.due_date ? ` · Money needed by ${formatDay(c.due_date)}` : ''}.`}</p>
                  {item.net_purchases_cents !== 0 && <p>Purchases after matched refunds: {detail ? <BudgetValue value={detail.purchases} /> : 'Unavailable'}.</p>}
                </>}
              <ItemActions model={model} item={item} />
            </ItemRow>
          })}</ul>
        </section>
      })}
  </ConsoleModule>
}

function Goals({ model, redacted }: { model: BudgetItemsModel; redacted: boolean }) {
  const { presentation: p, s, items, canWrite, setTask } = model
  const goals = items.filter(i => i.config?.type === 'goal'), money = useMoney()
  return <ConsoleModule title="Savings goals" tools={<ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'item', type: 'goal' }) }}>Save for something</ConsoleButton>}>
      <Qualifiers presentation={p} kind="purchases" />
      {!goals.length ? <ConsoleEmpty as="p">Make room for something. A trip, a car or an emergency fund.</ConsoleEmpty>
        : <ul className="console-rows console-plan-rows">{goals.map(item => {
          const m = p.goals.find(g => g.id === item.line_id), c = item.config!
          const target = m?.target.availability === 'known' && m.target.freshness === 'current' ? m.target.cents : 0
          const progress = c.state !== 'purchase-recorded' && c.target_cents !== null && target > 0 && m?.reserve.availability === 'known' && m.reserve.freshness === 'current'
            ? Math.floor(Math.max(0, Math.min(target, m.reserve.cents)) * 100 / target) : undefined
          const paused = c.state === 'paused' || !!s.details?.controls?.paused, estimate = goalEstimateLine(item, p, s, money)
          return <ItemRow key={item.line_id} id={item.line_id} look={goalLook} name={item.name} meta={goalSummaryLabel(item)}
            amount={m ? <><BudgetValue name={`goal-summary-reserve:${item.line_id}`} value={m.reserve} />{c.target_cents !== null && <> of <BudgetValue name={`goal-summary-target:${item.line_id}`} value={m.target} /></>}</> : 'Unavailable'}
            detail={progress !== undefined && <ConsoleMeter percent={progress} variant="card" redacted={redacted} />}>
            {!m ? <ConsoleWarning>Goal figures need a fresh, compatible Budget read.</ConsoleWarning> : <>
              {c.target_cents === null && <p>No price yet. This goal is a draft, with no invented finish date.</p>}
              <dl className="console-budget-totals">
                <div><dt>Planned this period</dt><dd><BudgetValue name={`goal-planned:${item.line_id}`} value={m.planned} /></dd></div>
                <div><dt>Set aside in your budget</dt><dd><BudgetValue value={m.reserve} /></dd></div>
                <div><dt>Transfers matched</dt><dd><BudgetValue name={`goal-bank:${item.line_id}`} value={m.bankConfirmed} /></dd></div>
                <div><dt>You’ve confirmed</dt><dd><BudgetValue name={`goal-user:${item.line_id}`} value={m.userConfirmed} /></dd></div>
              </dl>
              <p className="console-plan-note">“Set aside” is planned in your budget. Matched transfers and your confirmations are tracked separately. They are not added together, so the same money is never counted twice.</p>
              {(item.net_purchases_cents !== 0 || c.state === 'purchase-recorded') && <p>Purchases after matched refunds: <BudgetValue name={`goal-purchases:${item.line_id}`} value={m.purchases} />. This achievement history stays with your goal.</p>}
              {paused ? <p>No finish date while contributions are paused. Your saved reserve remains visible.</p>
                : c.state === 'purchase-recorded' ? <p>Your purchase stays in the history. No automatic refill is planned.</p>
                : estimate && <p className="console-plan-note">{estimate}</p>}
              <p className="console-plan-note">Setting money aside here is a plan. It doesn’t move money in your bank.</p>
            </>}
            <ItemActions model={model} item={item} />
          </ItemRow>
        })}</ul>}
  </ConsoleModule>
}

function Suggestions({ model }: { model: BudgetItemsModel }) {
  const { s, d, items, canWrite, setTask } = model
  const evidence = d.recurring_evidence!, money = useMoney()
  const { namesReport, offer, quiet } = useBillSuggestions(evidence, items, d.recurring, id => s.accounts.find(a => a.id === id)?.name ?? 'Selected account')
  const review = (item: BudgetItem | undefined, proposal: Partial<BudgetItemConfig>) => setTask({ kind: 'item', type: 'bill', item, proposal })
  return <div id="budget-find-bills" tabIndex={-1}><ConsoleModule title="Bill suggestions">
    <p className="console-plan-note">Regular payments we found in this budget’s accounts. Check each one before adding it. Nothing is added until you save it.</p>
    {namesReport.error ? <ConsoleWarning>Bill names couldn’t be loaded. Refresh to try again.</ConsoleWarning>
      : !namesReport.data ? <p className="console-plan-note" role="status">Loading bill suggestions…</p>
      : <>
        {offer.length ? <ul className="console-rows console-plan-rows" aria-label="Regular payments found">{offer.map(row => row.stopped
          ? <ConsoleRow key={row.key} lead={{ look: { ...billLook, muted: true } }} name={row.name} meta={`${row.account} · you stopped tracking this, so it isn’t suggested.`} />
          : <ConsoleRow key={row.key} lead={{ look: billLook }} name={row.name} meta={suggestionMeta(row)}
            detail={<>{row.importGap && <small>{IMPORT_GAP_NOTE}</small>}{suggestionSaved(row, money) && <small>{suggestionSaved(row, money)}</small>}
              {row.review && <span className="console-budget-row-actions"><ConsoleButton disabled={!canWrite} aria-label={`${row.saved ? 'Review the update to' : 'Review'} ${row.name}`}
                onClick={() => review(row.review!.item, row.review!.proposal)}>{row.saved ? 'Review update' : 'Review and add'}</ConsoleButton></span>}</>}
            trailing={<span className="console-row-amount tabular-nums">{suggestionAmount(row, money)}</span>} />)}</ul>
          : <ConsoleEmpty as="p">No regular payments found yet. You can always add a bill yourself.</ConsoleEmpty>}
        {quiet.length > 0 && <>
          <h3 className="console-budget-subtitle">Other patterns we noticed ({quiet.length})</h3>
          <ul className="console-rows console-plan-rows" aria-label="Other patterns we noticed">{quiet.map(row => <ConsoleRow key={row.key} lead={{ look: { ...billLook, muted: true } }}
            name={row.name} meta={`${row.account} · ${row.text}`}
            detail={row.pause && <span className="console-budget-row-actions"><small>It’s still in your plan.</small><ConsoleButton disabled={!canWrite} aria-label={`Review pausing ${row.name}`}
              onClick={() => review(row.pause!, { ...row.pause!.config, state: 'paused' })}>Review pausing it</ConsoleButton></span>} />)}</ul>
        </>}
        {evidence.limited && <p className="console-plan-note">We checked the {evidence.group_limit} merchants that look most like regular bills, out of {evidence.group_count} you’ve paid. Add any others yourself.</p>}
      </>}
  </ConsoleModule></div>
}

/** Expected pay without a job yet, offered as a next step rather than a warning. */
function Unplanned({ model }: { model: BudgetItemsModel }) {
  const { presentation: p, unplannedOk: ok, setUnplannedOk: setOk, hasBills, canWrite, setTask, findBills } = model
  const unplanned = p.income.unallocated, expected = p.income.expected
  if (!hasUnplanned(p) || unplanned.availability !== 'known') return null
  const share = expected.availability === 'known' && expected.cents > 0 ? Math.round(unplanned.cents / expected.cents * 100) : null
  return <div id="budget-unplanned" tabIndex={-1}><ConsoleModule title="Pay without a plan">
    {ok ? <p className="console-plan-note"><BudgetValue value={unplanned} /> kept unplanned as a buffer. <ConsoleButton variant="link" onClick={() => setOk(false)}>Plan it</ConsoleButton></p> : <>
      <p><BudgetValue value={unplanned} /> of your pay isn’t planned yet.{share !== null && <> That’s {share}% of the <BudgetValue value={expected} /> you expect this budget.</>} Giving it a job means you know what it’s for before it gets spent.</p>
      <ul className="console-rows console-plan-rows" aria-label="Ways to plan it">
        <ConsoleRow lead={{ look: billLook }} name={hasBills ? 'Any other bills' : 'Your bills first'} meta={hasBills ? 'Anything regular that isn’t in your plan yet.' : 'Rent, insurance, phone and subscriptions. None are in this plan yet.'}
          detail={<span className="console-budget-row-actions"><ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'item', type: 'bill' }) }}>Add a bill</ConsoleButton>
            {findBills && <ConsoleButton variant="link" onClick={findBills}>Find bills in my spending</ConsoleButton>}</span>} />
        <ConsoleRow lead={{ look: goalLook }} name="Something you’re saving for" meta="A trip, a car, an emergency fund."
          detail={<span className="console-budget-row-actions"><ConsoleButton disabled={!canWrite} onClick={event => { event.currentTarget.focus({ preventScroll: true }); setTask({ kind: 'item', type: 'goal' }) }}>Save for something</ConsoleButton></span>} />
        <ConsoleRow lead={{ look: { glyph: 'save', hue: 160 } }} name="Keep it as a buffer" meta="Fine if your pay or spending varies. It just stays unplanned."
          detail={<span className="console-budget-row-actions"><ConsoleButton variant="link" onClick={() => setOk(true)}>That’s fine for now</ConsoleButton></span>} />
      </ul>
    </>}
  </ConsoleModule></div>
}

/** Console's bills, set-asides, goals and bill suggestions. The task panels are the same ones Classic opens. */
export default function BudgetItemsConsole({ model, redacted }: { model: BudgetItemsModel; redacted: boolean }) {
  const { b, d, canWrite, taskPanel } = model
  return <>
    <Unplanned model={model} />
    {d.undo_operation_id && <div className="console-budget-actions"><ConsoleButton disabled={!canWrite} onClick={async () => {
      if (window.confirm('Undo the latest compatible budget change? No bank or ledger transaction will be changed.')) await b.run({ action: 'undo', operation_id: d.undo_operation_id })
    }}>Undo last budget change</ConsoleButton></div>}
    <Commitments model={model} />
    {d.recurring_unavailable && <ConsoleWarning>Bill suggestions couldn’t be checked in time. Your saved plan is still available, and you can add bills yourself or refresh later.</ConsoleWarning>}
    {d.recurring_evidence && <Suggestions model={model} />}
    <Goals model={model} redacted={redacted} />
    {taskPanel}
  </>
}
