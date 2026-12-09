import { describe, expect, it } from 'vitest'
import type { Account, Txn } from '../data'
import { buildRecurring } from './recurring'
import {
  priceNotice, priceStep, projectedCharges, recentCharges, recurringByMonth, recurringSummary, recurringType, reminderDue, scopeRecurring,
} from './recurringView'

const today = '2026-11-22'
const accounts = [
  { id: 'everyday', name: 'Everyday', type: 'Liquid', balance: 0 },
  { id: 'card', name: 'Card', type: 'Credit Card', balance: 0 },
] as Account[]

let id = 0
function charges(merchant: string, cat: string, subcat: string, dates: string[], cents: number | ((i: number) => number), account = 'everyday') {
  return dates.map((date, i): Txn => ({
    id: `t${++id}`, account_id: account, account: accounts.find(a => a.id === account)!.name, date, merchant,
    merchantKey: merchant.toLowerCase(), cat, subcat, kind: 'expense', pending: false, isTransfer: false,
    amount: -(typeof cents === 'number' ? cents : cents(i)),
  }) as Txn)
}
const monthly = (day: string, months: number) =>
  Array.from({ length: months }, (_, i) => `2026-${String(11 - months + 1 + i).padStart(2, '0')}-${day}`)
const days = (from: string, step: number, count: number) =>
  Array.from({ length: count }, (_, i) => new Date(Date.parse(from + 'T00:00:00Z') + i * step * 86_400_000).toISOString().slice(0, 10))

const ledger = [
  ...charges('Harbour Lettings', 'Home', 'Rent', monthly('01', 11), 185_000),
  ...charges('Streamly', 'Lifestyle', 'Streaming', monthly('14', 10).slice(0, 10), i => i < 7 ? 1_699 : 1_899),
  ...charges('Northwind Internet', 'Bills & utilities', 'Internet', monthly('20', 10), 8_900, 'card'),
  ...charges('Peak Fitness', 'Health & wellbeing', 'Fitness', days('2026-08-03', 7, 16), 1_850),
  ...charges('Old Phone Co', 'Bills & utilities', 'Mobile', ['2026-03-10', '2026-04-10', '2026-05-10', '2026-06-10'], 4_500),
]
const recurring = buildRecurring(ledger, accounts, today)
const named = (label: string) => recurring.series.find(series => series.label === label)!

describe('recurringType', () => {
  it('groups housing, transport and digital services, and calls everything else a bill', () => {
    expect(recurringType({ cat: 'Home', subcat: 'Rent' })).toBe('Housing')
    expect(recurringType({ cat: 'Transport', subcat: 'Public transport' })).toBe('Transport')
    expect(recurringType({ cat: 'Lifestyle', subcat: 'Streaming' })).toBe('Subscriptions')
    expect(recurringType({ cat: 'Lifestyle', subcat: 'Events' })).toBe('Bills')
    expect(recurringType({ cat: 'Health & wellbeing', subcat: 'Fitness' })).toBe('Bills')
  })
})

describe('projectedCharges', () => {
  const projected = projectedCharges(recurring.active, today)

  it('lists every expected charge over the next 30 days, soonest first', () => {
    expect(projected.map(charge => [charge.date, charge.series.label])).toEqual([
      ['2026-11-23', 'Peak Fitness'],
      ['2026-11-30', 'Peak Fitness'],
      ['2026-12-01', 'Harbour Lettings'],
      ['2026-12-07', 'Peak Fitness'],
      ['2026-12-14', 'Streamly'],
      ['2026-12-14', 'Peak Fitness'],
      ['2026-12-20', 'Northwind Internet'],
      ['2026-12-21', 'Peak Fitness'],
    ])
  })

  it('leaves out series that have stopped charging', () => {
    expect(named('Old Phone Co').status).toBe('dormant')
    expect(projected.some(charge => charge.series.label === 'Old Phone Co')).toBe(false)
  })

  it('moves a next date that has already passed forward by whole cycles', () => {
    const late = { ...named('Harbour Lettings'), nextExpected: '2026-10-01' }
    expect(projectedCharges([late], today).map(charge => charge.date)).toEqual(['2026-12-01'])
  })
})

describe('recurringSummary', () => {
  const projected = projectedCharges(recurring.active, today)
  const summary = recurringSummary(recurring, projected, { from: '2026-11-01', to: today })

  it('reports the monthly equivalent, what is due and the subscriptions in whole cents', () => {
    expect(summary.monthly).toBe(Math.round(185_000 + 1_899 + 8_900 + 1_850 * 52 / 12))
    expect(summary.dueCount).toBe(8)
    expect(summary.dueCents).toBe(185_000 + 1_899 + 8_900 + 5 * 1_850)
    expect(summary.subscriptions).toBe(1)
    expect(summary.subscriptionsMonthly).toBe(1_899)
  })

  it('adds up what the series actually charged inside the range', () => {
    expect(summary.paid).toBe(185_000 + 1_899 + 8_900 + 3 * 1_850)
  })
})

describe('recurringByMonth', () => {
  it('splits the last six months by type, ending with this month so far', () => {
    const months = recurringByMonth(recurring.series, today)
    expect(months.map(month => month.month)).toEqual(['2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01'])
    expect(months.at(-1)).toMatchObject({ current: true, total: 185_000 + 1_899 + 8_900 + 3 * 1_850,
      byType: { Housing: 185_000, Subscriptions: 1_899, Bills: 8_900 + 3 * 1_850, Transport: 0 } })
    expect(months[0].byType.Bills).toBe(8_900 + 4_500)
  })
})

describe('priceNotice', () => {
  it('reports a subscription that stepped to a new price, and its yearly effect', () => {
    expect(priceNotice(recurring.active)).toMatchObject({
      series: { label: 'Streamly' }, change: 200, yearly: 2_400, since: '2026-09-14',
    })
  })

  it('stays quiet when no price changed', () => {
    expect(priceNotice(recurring.active.filter(series => series.label !== 'Streamly'))).toBeNull()
  })

  it('needs two equal charges before the step, so a one-off wobble is not a price change', () => {
    const streamly = named('Streamly')
    const wobble = { ...streamly, charges: streamly.charges.map((charge, i) => ({ ...charge, amount: [1_699, 1_799, 1_899][i % 3] })) }
    expect(priceStep(wobble)).toBeNull()
    expect(priceStep(named('Harbour Lettings'))).toBeNull()
  })
})

describe('scopeRecurring', () => {
  it('keeps only the chosen accounts, and every account when none are chosen', () => {
    expect(scopeRecurring(recurring, ['card']).active.map(series => series.label)).toEqual(['Northwind Internet'])
    expect(scopeRecurring(recurring, null)).toBe(recurring)
  })
})

describe('row details', () => {
  it('flags a reminder once the next charge is inside the chosen window', () => {
    const rent = named('Harbour Lettings')
    expect(reminderDue({ ...rent, reminderDaysBefore: 10 }, today)).toBe(true)
    expect(reminderDue({ ...rent, reminderDaysBefore: 3 }, today)).toBe(false)
    expect(reminderDue(rent, today)).toBe(false)
  })

  it('keeps the last six charges for the sparkline, oldest first', () => {
    expect(recentCharges(named('Streamly'))).toEqual([1_699, 1_699, 1_699, 1_899, 1_899, 1_899])
  })
})
