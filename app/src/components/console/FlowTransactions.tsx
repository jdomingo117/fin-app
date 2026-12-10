import { useState } from 'react'
import ReportStatus from '../ReportStatus'
import TransactionCategoryDrawer from '../TransactionCategoryDrawer'
import { ConsoleButton } from './ConsoleControls'
import { ConsoleModule } from './ConsoleHub'
import { ConsoleEmpty, ConsoleRow } from './ConsoleParts'
import { transactionLook } from './IconChip'
import { useData } from '../../contexts/DataContext'
import { categoryDisplayName } from '../../data'
import { useDebouncedValue } from '../../hooks/useDebouncedValue'
import { useKeysetPage } from '../../hooks/useKeysetPage'
import { useReport } from '../../hooks/useReport'
import { hydrateParents } from '../../lib/ledgerPage'
import { dayLabel } from '../../lib/period'
import { shortMerchant } from '../../lib/recurring'
import { flowPage, type Flow, type LineCursor, type LineFilter } from '../../lib/reports'
import { useView } from '../../router'

const flows: Record<Flow, {
  title: string; order: number; list: string; search: string; placeholder: string
  empty: string; toast: string; ledger: (base: LineFilter, query: string) => object | null
}> = {
  expense: {
    title: 'Transactions', order: 4, list: 'Spending transactions', search: 'Search spending transactions',
    placeholder: 'Search merchant', empty: 'No spending matches these filters.', toast: 'Spending has been refreshed.',
    ledger: (base, query) => ({
      source: 'spending', category: base.categories[0], accountIds: base.accounts ?? [], from: base.from, to: base.to, query,
    }),
  },
  income: {
    title: 'Income activity', order: 3, list: 'Income transactions', search: 'Search income transactions',
    placeholder: 'Search payer', empty: 'No income matches these filters.', toast: 'Income has been refreshed.',
    ledger: base => base.categories.length === 1 ? {
      source: 'income-source', category: base.categories[0], accountIds: base.accounts ?? [], from: base.from, to: base.to, incomeOnly: true,
    } : null,
  },
}

/** One flow's lines newest first. Other sorts and bulk work hand off to the Ledger with the same filters. */
export function FlowTransactions({ flow, filter: base, redacted }: { flow: Flow; filter: LineFilter; redacted: boolean }) {
  const { go, toast } = useView()
  const { refreshData } = useData()
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const copy = flows[flow]
  const filter = { ...base, query: useDebouncedValue(query, 180) }
  const page = useKeysetPage(filter, (tenant, cursor: LineCursor | null) => flowPage(tenant, flow, filter, cursor))
  const editor = useReport(['flow editor', flow, editing], tenant => hydrateParents(tenant, [editing!]), !!editing)
  const rows = page.data?.rows ?? []
  const matching = page.data?.matching ?? 0
  const ledger = copy.ledger(base, query.trim())
  return <ConsoleModule title={copy.title} order={copy.order}
    tools={ledger && <ConsoleButton variant="link" onClick={() => go('ledger', { state: ledger })}>View these in the ledger →</ConsoleButton>}>
    <div className="console-list-search">
      <input type="search" className="console-control" data-control-variant="console" value={query}
        onChange={event => setQuery(event.target.value)} placeholder={copy.placeholder} aria-label={copy.search} />
      <span className="tabular-nums" aria-live="polite">{page.data ? `${matching} ${matching === 1 ? 'transaction' : 'transactions'}` : ''}</span>
    </div>
    <ReportStatus report={page} label={copy.list} />
    {editing && <ReportStatus report={editor} label="Transaction" />}
    {page.data && !rows.length && <ConsoleEmpty as="p">{query ? 'No transactions match this search.' : copy.empty}</ConsoleEmpty>}
    <ul className="console-rows" aria-label={copy.list}>
      {rows.map(row => <ConsoleRow key={row.id} lead={{ look: transactionLook(row) }} recordLabel
        name={shortMerchant(row.merchant)} meta={`${dayLabel(row.date)} · ${categoryDisplayName(row.cat)}`}
        amount={{ cents: row.amount, redacted }}
        button={{ onClick: () => setEditing(row.parentTransactionId ?? row.id) }} />)}
    </ul>
    {(page.page > 1 || page.data?.next) && <footer className="console-list-pager">
      <ConsoleButton disabled={page.page === 1} onClick={page.previous}>Previous</ConsoleButton>
      <span className="tabular-nums">Page {page.page}</span>
      <ConsoleButton disabled={!page.data?.next} onClick={() => page.data?.next && page.next(page.data.next)}>Next</ConsoleButton>
    </footer>}
    <TransactionCategoryDrawer transaction={editor.data?.[0] ?? null} redacted={redacted} onClose={() => setEditing(null)}
      onChanged={async () => {
        await refreshData()
        toast({ title: 'Transaction updated', sub: copy.toast })
      }} />
  </ConsoleModule>
}
