import ReportStatus from '../../components/ReportStatus'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { IconChip, accountLook, transactionLook } from '../../components/console/IconChip'
import { categoryDisplayName, type Account, type Txn } from '../../data'
import { allocationGroups, assetShare } from '../../lib/overview'
import { dayLabel, timeAgo } from '../../lib/period'
import { useView } from '../../router'

type ActivityReport = { data: Txn[] | null; pending: boolean; error: boolean; retry: () => void }

/** The latest transactions. A row opens the transaction drawer, and its id lets the drawer return focus to it. */
export function OverviewActivity({ report, onEdit, redacted }: {
  report: ActivityReport; onEdit: (transaction: Txn) => void; redacted: boolean
}) {
  const { go } = useView()
  return <ConsoleModule title="Recent activity" kind="flat" order={3} tools={<span className="console-overview-sub">All accounts</span>}>
    <ReportStatus report={report} label="Recent activity" />
    {report.data && (report.data.length ? <ul className="console-overview-rows" aria-label="Recent transactions">
      {report.data.map(transaction => <li key={transaction.id}>
        <button type="button" className="console-overview-row" data-dashboard-activity={transaction.id} data-console-record-label
          onClick={() => onEdit(transaction)}>
          <IconChip look={transactionLook(transaction)} />
          <span className="console-overview-row-text">
            <span>{transaction.merchant || 'Transaction details'}</span>
            <small>{transaction.cat ? `${categoryDisplayName(transaction.cat)} · ` : ''}<time dateTime={transaction.date}>{dayLabel(transaction.date)}</time>{transaction.pending ? ' · Held' : ''}</small>
          </span>
          {redacted ? <span className="console-overview-amount">Amount hidden</span>
            : <span className="console-overview-amount tabular-nums" data-sign={transaction.amount > 0 ? 'positive' : undefined}>
              {consoleMoney(transaction.amount, true)}</span>}
        </button>
      </li>)}
    </ul> : <div className="console-overview-empty" data-console-empty-state>
      <p>No transactions yet.</p>
      <button type="button" className="console-overview-link" onClick={() => go('ingestion')}>Import a statement</button>
    </div>)}
  </ConsoleModule>
}

/** Every account with its share of gross assets. Debts show as liabilities. */
export function OverviewHoldings({ accounts, redacted }: { accounts: Account[]; redacted: boolean }) {
  const gross = allocationGroups(accounts).reduce((sum, group) => sum + group.cents, 0)
  const synced = accounts.map(account => account.lastSyncedAt).filter((date): date is string => !!date).sort().at(-1)
  const count = `${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}`
  return <ConsoleModule title="Holdings" kind="flat" order={4}
    tools={accounts.length > 0 && <span className="console-overview-sub">{synced ? `${count} · synced ${timeAgo(synced)}` : count}</span>}>
    {accounts.length ? <ul className="console-overview-rows" aria-label="Accounts">
      {accounts.map(account => {
        const share = assetShare(account, gross)
        return <li key={account.id} className="console-overview-row" data-console-record-label>
          <IconChip look={accountLook(account.type)} />
          <span className="console-overview-row-text">
            <span className="console-holding-line">
              <span>{account.name}</span>
              {redacted ? <span>Balance hidden</span> : <span className="tabular-nums" data-sign={account.balance < 0 ? 'negative' : undefined}>
                {consoleMoney(account.balance)}</span>}
            </span>
            <small className="console-holding-line">
              <span>{account.type}{account.institution ? ` · ${account.institution}` : ''}</span>
              {!redacted && (share !== null ? <span className="tabular-nums">{(share * 100).toFixed(1)}% of assets</span>
                : account.balance < 0 && <span>Liability</span>)}
            </small>
            {!redacted && share !== null && <span aria-hidden="true" className="console-holding-share"><i style={{ inlineSize: `${share * 100}%` }} /></span>}
          </span>
        </li>
      })}
    </ul> : <p className="console-overview-note">No linked accounts yet.</p>}
  </ConsoleModule>
}
