import { useState } from 'react'
import ReportStatus from '../../components/ReportStatus'
import TransactionCategoryDrawer from '../../components/TransactionCategoryDrawer'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleRow } from '../../components/console/ConsoleParts'
import { transactionLook } from '../../components/console/IconChip'
import { useData } from '../../contexts/DataContext'
import { categoryDisplayName } from '../../data'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { useKeysetPage } from '../../hooks/useKeysetPage'
import { useReport } from '../../hooks/useReport'
import { hydrateParents } from '../../lib/ledgerPage'
import { dayLabel } from '../../lib/period'
import { shortMerchant } from '../../lib/recurring'
import { expensePage, type ExpenseFilter, type LineCursor } from '../../lib/reports'
import { useView } from '../../router'

/** Spending lines newest first. Other sorts and bulk work hand off to the Ledger with the same filters. */
export function SpendingTransactions({ filter: base, redacted }: { filter: ExpenseFilter; redacted: boolean }) {
  const { go, toast } = useView()
  const { refreshData } = useData()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const filter = { ...base, query: useDebouncedValue(query, 180) }
  const page = useKeysetPage(filter, (tenant, cursor: LineCursor | null) => expensePage(tenant, filter, cursor))
  const editor = useReport(['spending editor', editing], tenant => hydrateParents(tenant, [editing!]), !!editing)
  const rows = page.data?.rows ?? []
  const matching = page.data?.matching ?? 0
  const openLedger = () => go('ledger', { state: {
    source: 'spending', category: base.categories[0], accountIds: base.accounts ?? [], from: base.from, to: base.to, query: query.trim(),
  } })
  return <ConsoleModule title="Transactions" order={4}
    tools={<ConsoleButton variant="link" onClick={openLedger}>View these in the ledger →</ConsoleButton>}>
    <div className="console-spending-search">
      <input type="search" className="console-control" data-control-variant="console" value={query}
        onChange={event => setQuery(event.target.value)} placeholder="Search merchant" aria-label="Search spending transactions" />
      <span className="tabular-nums" aria-live="polite">{page.data ? `${matching} ${matching === 1 ? 'transaction' : 'transactions'}` : ''}</span>
    </div>
    <ReportStatus report={page} label="Spending transactions" />
    {editing && <ReportStatus report={editor} label="Transaction" />}
    {page.data && !rows.length && <ConsoleEmpty as="p">{query ? 'No transactions match this search.' : 'No spending matches these filters.'}</ConsoleEmpty>}
    <ul className="console-rows" aria-label="Spending transactions">
      {rows.map(row => <ConsoleRow key={row.id} lead={{ look: transactionLook(row) }} recordLabel
        name={shortMerchant(row.merchant)} meta={`${dayLabel(row.date)} · ${categoryDisplayName(row.cat)}`}
        amount={{ cents: row.amount, redacted }}
        button={{ onClick: () => setEditing(row.parentTransactionId ?? row.id) }} />)}
    </ul>
    {(page.page > 1 || page.data?.next) && <footer className="console-spending-pager">
      <ConsoleButton disabled={page.page === 1} onClick={page.previous}>Previous</ConsoleButton>
      <span className="tabular-nums">Page {page.page}</span>
      <ConsoleButton disabled={!page.data?.next} onClick={() => page.data?.next && page.next(page.data.next)}>Next</ConsoleButton>
    </footer>}
    <TransactionCategoryDrawer transaction={editor.data?.[0] ?? null} redacted={redacted} onClose={() => setEditing(null)}
      onChanged={async () => {
        await refreshData()
        toast({ title: 'Transaction updated', sub: 'Spending has been refreshed.' })
      }} />
  </ConsoleModule>
}
