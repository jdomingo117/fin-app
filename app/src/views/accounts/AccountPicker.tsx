import { useEffect, type KeyboardEvent } from 'react'
import { ConsoleButton, ConsoleMenu } from '../../components/console/ConsoleControls'
import { SignedAmount } from '../../components/console/ConsoleParts'
import { useConsolePreferences } from '../../components/console/ConsolePreferences'
import { IconChip, accountLook } from '../../components/console/IconChip'
import type { Account } from '../../data'
import { timeAgo } from '../../lib/period'

export type PickerAccount = Account & { meta: string }

function Balance({ account, redacted }: { account: Account; redacted: boolean }) {
  return <SignedAmount cents={account.balance} signed={false} colour="negative" redacted={redacted} hiddenLabel="Balance hidden" />
}

function freshness(account: Account) {
  if (account.lastSyncedAt) return ` · synced ${timeAgo(account.lastSyncedAt)}`
  return account.balanceAsOf ? ` · updated ${timeAgo(account.balanceAsOf)}` : ''
}

/** Typing in a field or working in an open dialog keeps `[` and `]` for itself. Control Centre's dialog is always in the page. */
function ownsKeys(target: EventTarget | null) {
  const element = target instanceof HTMLElement ? target : null
  if (element?.closest('input, textarea, select, [contenteditable="true"]')) return true
  return [...document.querySelectorAll<HTMLElement>('[aria-modal="true"]')]
    .some(modal => modal instanceof HTMLDialogElement ? modal.open : modal.getClientRects().length > 0)
}

/** Chooses the one account the hub shows: a menu of every account, previous and next, and `[` / `]`. */
export function AccountPicker({ accounts, selected, redacted, onSelect }: {
  accounts: readonly PickerAccount[]; selected: PickerAccount; redacted: boolean; onSelect: (id: string) => void
}) {
  const audio = useConsolePreferences()
  const index = accounts.findIndex(account => account.id === selected.id)
  const step = (by: number) => {
    const next = (index + by + accounts.length) % accounts.length
    if (next === index) return
    audio?.play('move', next)
    onSelect(accounts[next].id)
  }

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== '[' && event.key !== ']') return
      if (event.metaKey || event.ctrlKey || event.altKey || ownsKeys(event.target)) return
      event.preventDefault()
      step(event.key === ']' ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  function moveFocus(event: KeyboardEvent<HTMLUListElement>) {
    const options = [...event.currentTarget.querySelectorAll('button')]
    const at = options.indexOf(document.activeElement as HTMLButtonElement)
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[event.key]
    if (next === undefined) return
    event.preventDefault()
    options[Math.max(0, Math.min(options.length - 1, next))]?.focus()
  }

  return <div className="console-account-picker" role="group" aria-label="Account">
    <ConsoleMenu label="Viewing account" value={selected.name} panelLabel="Choose an account"
      className="console-account-trigger" panelClassName="console-account-menu"
      lead={<IconChip look={accountLook(selected.type)} />}
      trail={<span className="console-account-trail">
        <small>{selected.meta}</small>
        <Balance account={selected} redacted={redacted} />
      </span>}>
      {close => <ul className="console-menu-options" aria-label="Accounts" onKeyDown={moveFocus}>
        {accounts.map(account => <li key={account.id}>
          <ConsoleButton variant="plain" className="console-menu-option" aria-current={account.id === selected.id}
            onClick={() => {
              if (account.id !== selected.id) {
                audio?.play('move', accounts.indexOf(account))
                onSelect(account.id)
              }
              close()
            }}>
            <IconChip look={accountLook(account.type)} />
            <span><span>{account.name}</span><small>{account.meta}</small></span>
            <Balance account={account} redacted={redacted} />
          </ConsoleButton>
        </li>)}
      </ul>}
    </ConsoleMenu>
    {accounts.length > 1 && <div className="console-account-step">
      <ConsoleButton variant="plain" className="console-account-arrow" aria-label="Previous account" aria-keyshortcuts="[" onClick={() => step(-1)}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" /></svg>
      </ConsoleButton>
      <ConsoleButton variant="plain" className="console-account-arrow" aria-label="Next account" aria-keyshortcuts="]" onClick={() => step(1)}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
      </ConsoleButton>
      <span className="console-account-keys" aria-hidden="true"><kbd>[ ]</kbd> Switch</span>
    </div>}
    <p className="console-account-position">Account {index + 1} of {accounts.length}{freshness(selected)}</p>
  </div>
}
