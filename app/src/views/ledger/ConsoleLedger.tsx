import '../console-ledger.css'
import ReportStatus from '../../components/ReportStatus'
import { Screen } from '../../components/Screen'
import Tile from '../../components/Tile'
import { Button, Chip, SearchInput, Select } from '../../components/Controls'
import { ALL_CATEGORIES, categoryDisplayName } from '../../data'
import { useData } from '../../contexts/DataContext'
import { MAX_BULK_SELECTION, type LedgerReviewFilter } from '../../lib/ledger'
import { KIND_LABELS, TRANSACTION_KINDS, type TransactionKind } from '../../lib/classification'
import CategorizationReviewActions from '../../components/CategorizationReviewActions'
import { dayLabel } from '../../lib/period'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { WorkflowSkeleton, WorkflowStatus } from '../../components/console/WorkflowHub'
import LedgerDialogs from './LedgerDialogs'
import { ALL_UNCATEGORISED_LABEL, NEVER_CATEGORISED_LABEL, REVIEW_FILTERS, sourceName } from '../../lib/ledgerView'
import { useLedgerWorkspace } from './useLedgerWorkspace'

const primaryReviewIds: LedgerReviewFilter[] = ['all', 'unresolved', 'needs-attention', 'uncategorized']

export default function ConsoleLedger({ tenant }: { tenant: string }) {
  const workspace = useLedgerWorkspace(tenant, { keepEditorDuringRefresh: true })
  const {
    query, setQuery, accountId, setAccountId, category, setCategory, kind, setKind, review, setReview,
    ledgerScope, setLedgerScope, savedFilters, setSavedFilters, actionError,
    activity, page, matching, pages, visible, counts, attention,
    selectedId, setSelectedId, editor, selectedIds, setSelectedIds, selection, visibleSelected,
    pageIsFullySelected, clearPartialPageAtLimit, allSelectableMatchesSelected,
    toggleSelected, toggleVisible, selectAllMatching, showAttention,
    bulk, bulkOpen, setBulkOpen, bulkClassificationOpen, setBulkClassificationOpen,
    setRulesOpen, moreViewsOpen, setMoreViewsOpen, reviewSession, setReviewSession, openCategorizationReview,
  } = workspace
  const { accounts } = useData()

  const rulesAction = <button type="button" onClick={() => setRulesOpen(true)}
    className="min-h-11 rounded-lg px-3 py-2 text-[14px] font-semibold text-ink2 hover:bg-[var(--hair-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
    Manage category rules <span aria-hidden="true">↗</span>
  </button>
  const pageLoading = activity.pending && !activity.data && !activity.error
  return (
    <Screen>
      <WorkflowStatus label={NEVER_CATEGORISED_LABEL}>{counts.data?.unresolved ?? (counts.error ? 'Unavailable' : 'Loading')}</WorkflowStatus>

      {pageLoading ? <WorkflowSkeleton label="Loading Ledger"/> : <div className="console-workflow-grid console-ledger-grid">
      <Tile className="console-ledger-table workflow-surface">
        <ReportStatus report={activity} label="Ledger" />
        <ReportStatus report={counts} label="Review counts" />
        {selectedId && <ReportStatus report={editor} label="Transaction" />}
        {(bulkOpen || bulkClassificationOpen) && <ReportStatus report={bulk} label="Selected transactions" />}
        {actionError && <p role="alert">{actionError}</p>}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <h2 data-module-title className="console-module-title">Transactions</h2>
          <CategorizationReviewActions
            unresolvedCount={counts.data?.unresolved ?? 0}
            eligibleCount={counts.data?.eligible ?? 0}
            hasActiveFilters={Boolean(query.trim() || accountId || category || kind || review !== 'all' || ledgerScope)}
            hasSelection={selection.total > 0}
            onReview={openCategorizationReview}
            session={reviewSession && { scope: reviewSession.scope, batchSizes: reviewSession.batches.map((batch) => batch.length), previewed: reviewSession.previewed, currentIndex: reviewSession.currentIndex }}
            onEndSession={() => setReviewSession(null)}
          />
        </div>
        {savedFilters && <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-wash)] px-4 py-3 text-[13px] text-ink2">
          <span>To show all transactions needing attention, previous filters were cleared. Your selection is unchanged.</span>
          <button type="button" onClick={() => { setQuery(savedFilters.query); setAccountId(savedFilters.accountId); setCategory(savedFilters.category); setKind(savedFilters.kind); setReview(savedFilters.review); setLedgerScope(savedFilters.ledgerScope); setSavedFilters(null) }} className="min-h-11 font-semibold text-accent-ink underline">Restore previous filters</button>
        </div>}
        {ledgerScope && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-wash)] px-4 py-3 text-[13px]">
            <p className="text-ink2">
              <span className="font-semibold text-ink">{ledgerScope.source === 'spending' ? 'Spending' : 'Income explorer'}</span>
              <span className="text-muted">{ledgerScope.category ? ` · ${ledgerScope.category}` : ''} · {dayLabel(ledgerScope.from)} – {dayLabel(ledgerScope.to)} · {ledgerScope.accountIds.length || accounts.length} account{(ledgerScope.accountIds.length || accounts.length) === 1 ? '' : 's'}</span>
            </p>
            <button
              type="button"
              onClick={() => { if (ledgerScope.source === 'spending') setKind(''); setLedgerScope(null); setCategory('') }}
              className="font-semibold text-accent-ink transition hover:opacity-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              Clear {ledgerScope.source === 'spending' ? 'spending' : 'income'} scope
            </button>
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-x-5 border-b border-[var(--hair)]">
          <div role="group" aria-label="Transaction views" className="console-ledger-views">
            {REVIEW_FILTERS.filter((filter) => primaryReviewIds.includes(filter.id)).map((filter) => <button key={filter.id} type="button" data-control-kind="chip" data-control-variant="console" aria-pressed={review === filter.id} onClick={() => filter.id === 'needs-attention' ? showAttention() : setReview(filter.id)} className={`flex min-h-12 shrink-0 items-center gap-2 border-b-2 text-[14px] font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${review === filter.id ? 'border-[var(--color-ink)] text-ink' : 'border-transparent text-muted hover:text-ink'}`}>
              {filter.label}
              {filter.id === 'unresolved' && counts.data && <span className="console-workflow-badge">{counts.data.unresolved}</span>}
              {filter.id === 'needs-attention' && <span className="rounded-full bg-[var(--track)] px-2 py-0.5 text-[12px] tabular-nums text-muted">{counts.data?.attention ?? '—'}</span>}
            </button>)}
          </div>
          <button type="button" aria-expanded={moreViewsOpen} aria-controls="additional-ledger-views" onClick={() => setMoreViewsOpen(!moreViewsOpen)} className="min-h-12 py-3 text-[14px] font-semibold text-ink2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">More views{!primaryReviewIds.includes(review) ? ` · ${REVIEW_FILTERS.find((filter) => filter.id === review)?.label}` : ''} <span aria-hidden="true">{moreViewsOpen ? '−' : '+'}</span></button>
        </div>
        {moreViewsOpen && <div id="additional-ledger-views" className="flex flex-wrap gap-2 border-b border-[var(--hair)] py-4" role="group" aria-label="Additional transaction views">{REVIEW_FILTERS.filter((filter) => !primaryReviewIds.includes(filter.id)).map((filter) => <Chip key={filter.id} active={review === filter.id} onClick={() => setReview(filter.id)} className="min-h-11 px-4 py-2.5 text-[13px]">{filter.label}</Chip>)}</div>}
        {review === 'needs-attention' && <p role="status" className="mt-4 text-[14px] leading-6 text-ink2">{attention === 0 ? 'All caught up. No transactions need attention.' : 'Flagged for review or missing a category.'}</p>}
        <div className="console-ledger-filters">
          <SearchInput value={query} onChange={setQuery} placeholder="Search transactions" ariaLabel="Search ledger" className="console-ledger-search" inputClassName="py-3 text-[14px]" />
          <Select value={accountId} onChange={setAccountId} ariaLabel="Filter ledger by account" className="console-ledger-account" inputClassName="py-3 text-[14px]">
            <option value="">All accounts</option>
            {accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}
          </Select>
          <Select value={category} onChange={setCategory} ariaLabel="Filter ledger by category"
            inputClassName="py-3 text-[14px] console-ledger-category">
            <option value="" aria-label="All categories">
              Categories
            </option>
            {ALL_CATEGORIES.map((candidate) => <option key={candidate} value={candidate}>{categoryDisplayName(candidate)}</option>)}
          </Select>
          <Select value={kind} onChange={setKind} ariaLabel="Filter ledger by transaction kind" inputClassName="py-3 text-[14px]">
            <option value="">All kinds</option>
            {TRANSACTION_KINDS.map((candidate) => <option key={candidate} value={candidate}>{KIND_LABELS[candidate]}</option>)}
          </Select>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--hair)] pb-3 text-[12px] uppercase tracking-[0.1em] text-muted">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>{matching} {ledgerScope?.source === 'income-source' ? 'matching parent transaction' : 'transaction'}{matching === 1 ? '' : 's'}</span>
            {selection.total > 0 && <span role="status" aria-live="polite" className="normal-case tracking-normal text-accent-ink">
              {selection.total} selected · {selection.currentPage} on this page · {selection.elsewhere} elsewhere
            </span>}
            <span id="ledger-bulk-selection-limit" className="normal-case tracking-normal">Bulk limit: {MAX_BULK_SELECTION} rows per correction.</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 normal-case tracking-normal">
            <button type="button" data-dialog-focus-fallback onClick={toggleVisible} disabled={visible.length === 0 || (selection.total >= MAX_BULK_SELECTION && visibleSelected === 0)} aria-describedby="ledger-bulk-selection-limit" className="min-h-11 rounded-lg border border-[var(--hair)] px-3 text-[12px] font-semibold text-ink2 disabled:cursor-not-allowed disabled:opacity-40">
              {pageIsFullySelected ? `Clear page (${visible.length})` : clearPartialPageAtLimit ? `Clear selected on page (${visibleSelected})` : `Select page (${visible.length})`}
            </button>
            <button type="button" onClick={selectAllMatching} disabled={matching === 0 || allSelectableMatchesSelected} aria-describedby="ledger-bulk-selection-limit" className="min-h-11 rounded-lg border border-[var(--hair)] px-3 text-[12px] font-semibold text-ink2 disabled:cursor-not-allowed disabled:opacity-40">
              {allSelectableMatchesSelected
                ? matching > MAX_BULK_SELECTION
                  ? `First ${MAX_BULK_SELECTION} of ${matching} matching selected`
                  : `All matching selected (${matching})`
                : matching > MAX_BULK_SELECTION
                  ? `Select first ${MAX_BULK_SELECTION} of ${matching} matching`
                  : `Select all matching (${matching})`}
            </button>
            {selection.total > 0 && <Button onClick={() => setBulkOpen(true)}>Correct categories ({selection.total})</Button>}
            {selection.total > 0 && <Button variant="ghost" onClick={() => openCategorizationReview('selected')}>Review selected ({selection.total})</Button>}
            {selection.total > 0 && <Button variant="ghost" onClick={() => setBulkClassificationOpen(true)}>Edit attributes ({selection.total})</Button>}
            {selection.total > 0 && <button type="button" onClick={() => { setSelectedIds(new Set()) }} className="min-h-11 px-2 text-[12px] font-semibold text-muted">Clear all ({selection.total})</button>}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="grid place-items-center py-16 text-center">
            <p className="body-copy">No transactions match this ledger view.</p>
          </div>
        ) : (
          <><div className="console-ledger-columns" aria-hidden="true">
            <span>Date</span><span>Transaction</span><span>Account</span><span>Category</span><span>Amount</span>
          </div>
          <div className="divide-y divide-[var(--hair-soft)]" role="list"
            aria-label="Ledger transactions"
            onKeyDown={event => {
              if (!(event.target instanceof HTMLElement) || !event.target.matches('[data-ledger-edit]')) return
              const rows = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-ledger-edit]')]
              const index = rows.indexOf(event.target as HTMLButtonElement)
              const target = event.key === 'ArrowDown' ? rows[index + 1] : event.key === 'ArrowUp' ? rows[index - 1]
                : event.key === 'Home' ? rows[0] : event.key === 'End' ? rows.at(-1) : undefined
              if (target) {
                event.preventDefault()
                target.focus()
              }
            }}>
            {visible.map((transaction) => (
              <div key={transaction.id} role="listitem" className="flex items-center gap-2">
                <label data-console-record-label className="grid min-h-11 min-w-11 cursor-pointer place-items-center" aria-label={`Select ${transaction.merchant} on ${dayLabel(transaction.date)}`}>
                  <input type="checkbox" checked={selectedIds.has(transaction.id)} disabled={!selectedIds.has(transaction.id) && selection.total >= MAX_BULK_SELECTION} aria-describedby="ledger-bulk-selection-limit" onChange={() => toggleSelected(transaction.id)} className="h-4 w-4 accent-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-40" />
                </label>
                <button
                  type="button"
                  data-ledger-edit={transaction.id}
                  data-console-ledger-row=""
                  data-console-record-label
                  onClick={() => setSelectedId(transaction.id)}
                  className="grid min-h-[72px] min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3.5 text-left transition hover:bg-[var(--hair-soft)] focus-visible:bg-[var(--accent-wash)] xl:grid-cols-[96px_minmax(0,1.4fr)_minmax(120px,0.7fr)_minmax(132px,0.85fr)_108px_106px]"
                >
                <span className="hidden text-[14px] tabular-nums text-muted xl:block">{dayLabel(transaction.date)}</span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-ink">{transaction.merchant}</span>
                  {!!transaction.allocations?.length && <span className="mr-1 inline-flex rounded-full border border-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase text-accent-ink">Split {transaction.allocations.length}</span>}
                  <span className="mt-1 block truncate text-[13px] text-muted xl:hidden">{transaction.account} · {dayLabel(transaction.date)}</span>
                  <span className="mt-1 block truncate text-[13px] text-ink2 xl:hidden">{categoryDisplayName(transaction.cat)}{transaction.subcat ? ` · ${transaction.subcat}` : ''}</span>
                  <span className="hidden truncate text-[12.5px] text-muted xl:block">{transaction.originalDescription || transaction.merchant}</span>
                  {transaction.categorySource && <span className="block text-[12.5px] text-muted">Category source: {sourceName(transaction.categorySource)}</span>}
                  {(transaction.needsReview || transaction.cat === 'Uncategorized') && <span className="console-workflow-badge mt-1">Review</span>}
                </span>
                <span className="hidden min-w-0 xl:block">
                  <span className="block truncate text-[14px] font-medium text-ink2">{transaction.account}</span>
                  <span className="block truncate text-[12.5px] text-muted">{KIND_LABELS[transaction.kind as TransactionKind]}</span>
                </span>
                <span className="hidden min-w-0 xl:block">
                  <span className="block truncate text-[14px] font-medium text-ink2">{categoryDisplayName(transaction.cat)}</span>
                  <span className="block truncate text-[12.5px] text-muted">{transaction.subcat || 'No subcategory'}</span>
                </span>
                <span data-sign={transaction.amount < 0 ? 'negative' : undefined} className={`text-right text-[15px] font-bold tabular-nums ${transaction.amount > 0 ? 'text-pos' : 'text-ink'}`}>{consoleMoney(transaction.amount, true)}</span>
                </button>
              </div>
            ))}
          </div></>
        )}

        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between border-t border-[var(--hair)] pt-4">
            <button type="button" disabled={page === 1} onClick={() => activity.previous()} className="min-h-11 rounded-lg border border-[var(--hair)] px-4 text-[13px] font-semibold disabled:opacity-40">Previous</button>
            <span className="text-[13px] tabular-nums text-muted">Page {page} of {pages}</span>
            <button type="button" disabled={!activity.data?.has_more} onClick={() => activity.data?.before && activity.next(activity.data.before)} className="min-h-11 rounded-lg border border-[var(--hair)] px-4 text-[13px] font-semibold disabled:opacity-40">Next</button>
          </div>
        )}
      </Tile>
      <aside className="console-workflow-companions" aria-label="Ledger context">
        <ConsoleModule title="Review counts">
          <dl className="console-workflow-facts console-review-counts">
            <div><dt>{NEVER_CATEGORISED_LABEL}</dt><dd>{counts.data?.unresolved ?? 'Unavailable'}</dd><dd>Uncategorised transactions with no recorded category source.</dd></div>
            <div><dt>{ALL_UNCATEGORISED_LABEL}</dt><dd>{counts.data?.uncategorised ?? 'Unavailable'}</dd><dd>Every transaction in the Uncategorised category, including those with a recorded category source.</dd></div>
            <div><dt>Needs attention</dt><dd>{counts.data?.attention ?? 'Unavailable'}</dd><dd>Transactions flagged for review or in the Uncategorised category.</dd></div>
            <div><dt>Can be recategorised</dt><dd>{counts.data?.eligible ?? 'Unavailable'}</dd><dd>Transactions Halcyon can suggest categories for. Bank categories, manual choices and system balance adjustments are protected.</dd></div>
          </dl>
        </ConsoleModule>
        <ConsoleModule title="What’s shown">
          <dl className="console-workflow-facts">
            <div><dt>Accounts</dt><dd>{accountId ? accounts.find(account => account.id === accountId)?.name ?? 'Selected account' : ledgerScope?.accountIds.length ? `${ledgerScope.accountIds.length} selected` : 'All accounts'}</dd></div>
            <div><dt>Matching transactions</dt><dd>{activity.data ? matching : 'Unavailable'}</dd></div>
          </dl>
        </ConsoleModule>
        <ConsoleModule title="Category rules">
          <p className="text-muted">Choose when to flag categories for review and manage saved rules.</p>
          {rulesAction}
        </ConsoleModule>
      </aside>
      </div>}

      <LedgerDialogs workspace={workspace} protectDraft
        restoreSelector={selectedId ? `[data-ledger-edit="${CSS.escape(selectedId)}"]` : undefined} />
    </Screen>
  )
}
