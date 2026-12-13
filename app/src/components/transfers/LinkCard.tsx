import { useView } from '../../router'
import { useConsoleDayLabel } from '../../hooks/useConsoleDayLabel'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { Button } from '../Controls'
import { ConsoleDialogButton } from '../console/ConsoleControls'
import { ConsoleWarning, SignedAmount } from '../console/ConsoleParts'
import { fmtCents } from '../../data'
import { type LinkedTxn, type TransferLinkRow } from './types'

export function LinkCard({
  link,
  accountName,
  busy,
  onDecide,
}: {
  link: TransferLinkRow
  accountName: (id: string) => string
  busy: boolean
  onDecide: (verdict: 'confirmed' | 'rejected') => void
}) {
  const consoleStyle = useView().theme === 'console'
  const redacted = useRedactBalances() && consoleStyle
  const { from_txn: from, to_txn: to } = link

  if (consoleStyle) {
    return (
      <div className="console-transfer-link-card">
        {link.ambiguous && (
          <ConsoleWarning className="mb-3">
            Multiple similar transfers found — check carefully
          </ConsoleWarning>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TxnLeg txn={from} accountName={from ? accountName(from.account_id) : '—'} consoleStyle redacted={redacted} />
          <TxnLeg txn={to} accountName={to ? accountName(to.account_id) : '—'} consoleStyle redacted={redacted} />
        </div>
        {link.reasons.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {link.reasons.map((r) => (
              <span key={r} className="console-transfer-reason">
                {r}
              </span>
            ))}
          </div>
        )}
        <div className="console-transfer-actions mt-3.5 flex flex-wrap gap-2">
          <ConsoleDialogButton onClick={() => onDecide('confirmed')} disabled={busy}>Confirm internal transfer</ConsoleDialogButton>
          <ConsoleDialogButton variant="ghost" onClick={() => onDecide('rejected')} disabled={busy}>Count as regular activity</ConsoleDialogButton>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-[12px] border border-[var(--hair)] p-4">
      {link.ambiguous && (
        <div className="mb-3 inline-flex items-center gap-1.5 rounded-[8px] bg-[var(--color-warn)]/10 px-2.5 py-1 text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--color-warn)]">
          Multiple similar transfers found — check carefully
        </div>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TxnLeg txn={from} accountName={from ? accountName(from.account_id) : '—'} />
        <TxnLeg txn={to} accountName={to ? accountName(to.account_id) : '—'} />
      </div>
      {link.reasons.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {link.reasons.map((r) => (
            <span
              key={r}
              className="rounded-[6px] bg-black/[0.04] px-2 py-0.5 text-[11.5px] font-medium text-muted"
            >
              {r}
            </span>
          ))}
        </div>
      )}
      <div className="console-transfer-actions mt-3.5 flex flex-wrap gap-2">
        <Button onClick={() => onDecide('confirmed')} disabled={busy}>Confirm internal transfer</Button>
        <Button variant="ghost" onClick={() => onDecide('rejected')} disabled={busy}>Count as regular activity</Button>
      </div>
    </div>
  )
}

function TxnLeg({ txn, accountName, consoleStyle = false, redacted = false }: {
  txn: LinkedTxn | null
  accountName: string
  consoleStyle?: boolean
  redacted?: boolean
}) {
  const formatDay = useConsoleDayLabel()
  if (consoleStyle) {
    if (!txn) return <div className="console-transfer-leg text-[12.5px] text-[var(--console-label)]">Missing leg</div>
    return (
      <div className="console-transfer-leg">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[12.5px] font-medium text-[var(--console-ink)]" data-console-record-label>{accountName}</span>
          <span className="text-[12px] tabular-nums text-[var(--console-label)]">{formatDay(txn.date)}</span>
        </div>
        <div className="mt-1 flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-[12.5px] text-[var(--console-label)]" data-console-record-label>{txn.original_description || '—'}</span>
          <SignedAmount cents={txn.amount} redacted={redacted} hiddenLabel="Hidden" className="flex-shrink-0 text-[13px]" />
        </div>
      </div>
    )
  }
  if (!txn) return <div className="rounded-[8px] border border-[var(--hair-soft)] p-2.5 text-[12.5px] text-muted">Missing leg</div>
  return (
    <div className="rounded-[8px] border border-[var(--hair-soft)] p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[12px] font-semibold text-ink">{accountName}</span>
        <span className="text-[12px] tabular-nums text-muted">{formatDay(txn.date)}</span>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-[12.5px] text-muted">{txn.original_description || '—'}</span>
        <span className={`flex-shrink-0 text-[13px] font-semibold tabular-nums ${txn.amount < 0 ? 'text-[var(--color-neg)]' : 'text-[var(--color-pos)]'}`}>
          {fmtCents(txn.amount)}
        </span>
      </div>
    </div>
  )
}
