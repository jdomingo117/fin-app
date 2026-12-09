import { useState } from 'react'
import ReportStatus from '../../components/ReportStatus'
import TransactionCategoryDrawer from '../../components/TransactionCategoryDrawer'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleRow, SignedAmount } from '../../components/console/ConsoleParts'
import { ConsolePills } from '../../components/console/ConsolePills'
import { useConsolePreferences } from '../../components/console/ConsolePreferences'
import { transactionLook } from '../../components/console/IconChip'
import { useData } from '../../contexts/DataContext'
import { categoryDisplayName } from '../../data'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { useKeysetPage } from '../../hooks/useKeysetPage'
import { useReport } from '../../hooks/useReport'
import { pageDays } from '../../lib/accountView'
import { hydrateParents, ledgerPage, type LedgerCursor } from '../../lib/ledgerPage'
import { addDays, fullDayLabel, iso } from '../../lib/period'
import { shortMerchant } from '../../lib/recurring'
import { useView } from '../../router'

/* Income and Spending use the ledger's account flow, which leaves transfers out, as the 30-day figures do. */
const flows = [
  { value: 'all', label: 'All' }, { value: 'income', label: 'Income' }, { value: 'expense', label: 'Spending' },
] as const
type Flow = (typeof flows)[number]['value']
const PAGE = 25

function dayHeading(date: string, today: string) {
  const prefix = date === today ? 'Today · ' : date === iso(addDays(new Date(`${today}T00:00:00`), -1)) ? 'Yesterday · ' : ''
  return prefix + fullDayLabel(date)
}

/** This account's transactions newest first, grouped by day with each day's net. No running balance (D7). */
export function AccountTransactions({ accountId, today, redacted }: { accountId: string; today: string; redacted: boolean }) {
  const { toast } = useView()
  const { refreshData } = useData()
  const audio = useConsolePreferences()
  const [flow, setFlow] = useState<Flow>('all')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const search = useDebouncedValue(query, 180).trim()
  const params = { p_account_ids: [accountId], p_account_search: search || null,
    p_account_flow: flow === 'all' ? null : flow, p_limit: PAGE }
  const page = useKeysetPage(params, (tenant, cursor: LedgerCursor | null) => ledgerPage(tenant, params, cursor))
  const editor = useReport(['account editor', editing], tenant => hydrateParents(tenant, [editing!]), !!editing)
  const { days, next, continues } = pageDays(page.data?.rows ?? [], !!page.data?.has_more)
  const matching = page.data?.matching_count ?? 0

  return <ConsoleModule title="Transactions" order={4} tools={<ConsolePills label="Show transactions" value={flow} options={flows}
    onChange={value => { audio?.play('tab'); setFlow(value) }} />}>
    <div className="console-list-search">
      <input type="search" className="console-control" data-control-variant="console" value={query}
        onChange={event => setQuery(event.target.value)} placeholder="Search description or category" aria-label="Search this account's transactions" />
      <span className="tabular-nums" aria-live="polite">{page.data ? `${matching} ${matching === 1 ? 'transaction' : 'transactions'}` : ''}</span>
    </div>
    <ReportStatus report={page} label="Transactions" />
    {editing && <ReportStatus report={editor} label="Transaction" />}
    {page.data && !days.length && <ConsoleEmpty as="p">{search ? 'No transactions match this search.'
      : flow === 'all' ? 'No transactions in this account yet.' : `No ${flow === 'income' ? 'income' : 'spending'} in this account yet.`}</ConsoleEmpty>}
    {days.map((day, i) => <section key={day.date} className="console-account-day" aria-label={dayHeading(day.date, today)}>
      <header>
        <h3>{dayHeading(day.date, today)}{continues && i === days.length - 1 ? ' · continues on the next page' : ''}</h3>
        <SignedAmount cents={day.netCents} redacted={redacted} hiddenLabel="Hidden" />
      </header>
      <ul className="console-rows">
        {day.rows.map(row => <ConsoleRow key={row.id} lead={{ look: transactionLook(row) }} recordLabel
          name={shortMerchant(row.merchant)} meta={categoryDisplayName(row.cat) + (row.pending ? ' · Pending' : '')}
          amount={{ cents: row.amount, redacted }}
          button={{ onClick: () => setEditing(row.id) }} />)}
      </ul>
    </section>)}
    {(page.page > 1 || next) && <footer className="console-list-pager">
      <ConsoleButton disabled={page.page === 1} onClick={page.previous}>Previous</ConsoleButton>
      <span className="tabular-nums">Page {page.page}</span>
      <ConsoleButton disabled={!next} onClick={() => next && page.next(next)}>Next</ConsoleButton>
    </footer>}
    <TransactionCategoryDrawer transaction={editor.data?.[0] ?? null} redacted={redacted} onClose={() => setEditing(null)}
      onChanged={async () => {
        await refreshData()
        toast({ title: 'Transaction updated', sub: 'Account analytics have been refreshed.' })
      }} />
  </ConsoleModule>
}
