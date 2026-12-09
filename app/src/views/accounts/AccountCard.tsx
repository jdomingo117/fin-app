import type { CSSProperties } from 'react'
import { accountLook } from '../../components/console/IconChip'
import type { Account } from '../../data'

const cardTypes: Record<Account['type'], string> = {
  Liquid: 'Debit', Savings: 'Savings', 'Credit Card': 'Credit', Debt: 'Debt', Loan: 'Loan', Invest: 'Investment',
}

/** The account drawn as a card: its type, a chip for cards you can tap, and the masked number when one is saved. */
export function AccountCard({ account }: { account: Pick<Account, 'type' | 'name' | 'institution' | 'identifier'> }) {
  const chip = account.type === 'Liquid' || account.type === 'Credit Card'
  return <figure className="console-account-card" data-console-account-card style={{ '--card-hue': accountLook(account.type).hue } as CSSProperties}
    aria-label={`${account.name}, ${cardTypes[account.type].toLowerCase()}${account.identifier ? `, ending ${account.identifier.slice(-4)}` : ''}`}
    role="img">
    <span className="console-account-card-top"><span>{account.institution ?? ''}</span><span>{cardTypes[account.type]}</span></span>
    {chip && <span className="console-account-card-chip" />}
    <span className="console-account-card-bottom">
      <span className="tabular-nums" data-missing={!account.identifier || undefined}>{account.identifier ?? 'No number saved'}</span>
      <span>{account.name}</span>
    </span>
  </figure>
}
