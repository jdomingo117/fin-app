import ReportStatus from '../../components/ReportStatus'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleMeter, ConsoleRow, SignedAmount } from '../../components/console/ConsoleParts'
import { accountLook, transactionLook } from '../../components/console/IconChip'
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
    {report.data && (report.data.length ? <ul className="console-rows" aria-label="Recent transactions">
      {report.data.map(transaction => <ConsoleRow key={transaction.id} recordLabel
        lead={{ look: transactionLook(transaction) }} name={transaction.merchant || 'Transaction details'}
        meta={<>{transaction.cat ? `${categoryDisplayName(transaction.cat)} · ` : ''}<time dateTime={transaction.date}>{dayLabel(transaction.date)}</time>{transaction.pending ? ' · Held' : ''}</>}
        amount={{ cents: transaction.amount, redacted, colour: 'positive' }}
        button={{ 'data-dashboard-activity': transaction.id, onClick: () => onEdit(transaction) }} />)}
    </ul> : <ConsoleEmpty>
      <p>No transactions yet.</p>
      <ConsoleButton variant="link" onClick={() => go('ingestion')}>Import a statement</ConsoleButton>
    </ConsoleEmpty>)}
  </ConsoleModule>
}

/** Every account with its share of gross assets. Debts show as liabilities. */
export function OverviewHoldings({ accounts, redacted }: { accounts: Account[]; redacted: boolean }) {
  const gross = allocationGroups(accounts).reduce((sum, group) => sum + group.cents, 0)
  const synced = accounts.map(account => account.lastSyncedAt).filter((date): date is string => !!date).sort().at(-1)
  const count = `${accounts.length} ${accounts.length === 1 ? 'account' : 'accounts'}`
  return <ConsoleModule title="Holdings" kind="flat" order={4}
    tools={accounts.length > 0 && <span className="console-overview-sub">{synced ? `${count} · synced ${timeAgo(synced)}` : count}</span>}>
    {accounts.length ? <ul className="console-rows" aria-label="Accounts">
      {accounts.map(account => {
        const share = assetShare(account, gross)
        return <ConsoleRow key={account.id} recordLabel lead={{ look: accountLook(account.type) }}
          nameClassName="console-holding-line" name={<>
            <span>{account.name}</span>
            <SignedAmount cents={account.balance} redacted={redacted} hiddenLabel="Balance hidden" signed={false} colour="negative" />
          </>}
          metaClassName="console-holding-line" meta={<>
            <span>{account.type}{account.institution ? ` · ${account.institution}` : ''}</span>
            {!redacted && (share !== null ? <span className="tabular-nums">{(share * 100).toFixed(1)}% of assets</span>
              : account.balance < 0 && <span>Liability</span>)}
          </>}
          detail={share !== null && <ConsoleMeter percent={share * 100} variant="share" redacted={redacted} />} />
      })}
    </ul> : <ConsoleEmpty as="p" className="console-overview-note">No linked accounts yet.</ConsoleEmpty>}
  </ConsoleModule>
}
