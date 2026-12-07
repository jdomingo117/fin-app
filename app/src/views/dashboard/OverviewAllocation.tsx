import { useState } from 'react'
import { ConsoleModule, consoleMoney } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleRow, SignedAmount } from '../../components/console/ConsoleParts'
import type { Account } from '../../data'
import { allocationGroups, type AllocationKey } from '../../lib/overview'

const radius = 80
const circumference = 2 * Math.PI * radius
const percent = (share: number) => `${(share * 100).toFixed(1)}%`

/** Gross assets by account group, with liabilities and net worth underneath. */
export function OverviewAllocation({ accounts, liabilities, netWorth, redacted }: {
  accounts: Account[]; liabilities: number | undefined; netWorth: number | undefined; redacted: boolean
}) {
  const [hovered, setHovered] = useState<AllocationKey | null>(null)
  const [pinned, setPinned] = useState<AllocationKey | null>(null)
  const groups = allocationGroups(accounts)
  const gross = groups.reduce((sum, group) => sum + group.cents, 0)
  const held = groups.reduce((sum, group) => sum + group.accountCount, 0)
  const active = groups.find(group => group.key === (hovered ?? pinned))
  let offset = 0
  return <ConsoleModule title="Asset allocation" order={1}>
    {redacted ? <p className="console-overview-note">Asset values are hidden.</p> : !groups.length
      ? <ConsoleEmpty as="p" className="console-overview-note">No cash or investment assets to allocate.</ConsoleEmpty> : <>
      <p className="console-overview-sub">Gross assets across {held} {held === 1 ? 'account' : 'accounts'}</p>
      <div className="console-ring">
        <svg aria-hidden="true" viewBox="0 0 200 200">
          <g transform="rotate(-90 100 100)">
            {groups.map(group => {
              const length = group.cents / gross * circumference
              const arc = <circle key={group.key} className="console-ring-arc" data-group={group.key}
                data-dim={!!active && active.key !== group.key || undefined} data-active={active?.key === group.key || undefined}
                cx="100" cy="100" r={radius} strokeDasharray={`${Math.max(0, length - (groups.length > 1 ? 3 : 0))} ${circumference}`}
                strokeDashoffset={-offset} />
              offset += length
              return arc
            })}
          </g>
        </svg>
        <p className="console-ring-centre">
          <span>{active?.label ?? 'Gross assets'}</span>
          <strong className="tabular-nums">{consoleMoney(active?.cents ?? gross, false, true)}</strong>
          {active ? <span>{percent(active.cents / gross)} of assets</span>
            : liabilities !== undefined && liabilities < 0 && <span>Net of {consoleMoney(-liabilities, false, true)} debt</span>}
        </p>
      </div>
      <ul className="console-rows" aria-label="Asset groups">
        {groups.map(group => <ConsoleRow key={group.key}
          lead={{ decoration: <span aria-hidden="true" className="console-ring-dot" data-group={group.key} /> }}
          name={group.label} meta={`${group.accountCount} ${group.accountCount === 1 ? 'account' : 'accounts'}`}
          trailing={<small className="tabular-nums">{percent(group.cents / gross)}</small>}
          amount={{ cents: group.cents, signed: false, colour: 'neutral' }}
          button={{
            'aria-pressed': pinned === group.key,
            onPointerEnter: () => setHovered(group.key), onPointerLeave: () => setHovered(null),
            onFocus: () => setHovered(group.key), onBlur: () => setHovered(null),
            onClick: () => setPinned(current => current === group.key ? null : group.key),
          }} />)}
      </ul>
      {netWorth !== undefined && liabilities !== undefined && <dl className="console-overview-totals">
        <div><dt>Liabilities</dt><dd><SignedAmount cents={liabilities} signed={false} colour="negative" /></dd></div>
        <div><dt>Net worth</dt><dd className="tabular-nums">{consoleMoney(netWorth)}</dd></div>
      </dl>}
    </>}
  </ConsoleModule>
}
