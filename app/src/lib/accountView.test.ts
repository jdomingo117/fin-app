import { describe, expect, it } from 'vitest'
import {
  accountFacts, accountKind, orderAccounts, creditMeter, dayGroups, moneyInOut, pageDays, sliceMonths, thirtyDayFlow, thirtyDayWindow, whereItWent,
} from './accountView'

describe('accountKind', () => {
  it('treats debts and loans alike and keeps savings apart from everyday cash', () => {
    expect(['Liquid', 'Savings', 'Credit Card', 'Debt', 'Loan', 'Invest'].map(type => accountKind(type as never)))
      .toEqual(['cash', 'savings', 'credit', 'debt', 'debt', 'invest'])
  })
})

describe('orderAccounts', () => {
  it('lists everyday accounts first and investments last, by name within each kind', () => {
    const accounts = [
      { name: 'Shares', type: 'Invest' }, { name: 'Rewards card', type: 'Credit Card' }, { name: 'Home loan', type: 'Loan' },
      { name: 'Travel', type: 'Savings' }, { name: 'Bills', type: 'Liquid' }, { name: 'Car debt', type: 'Debt' }, { name: 'Bonus', type: 'Savings' },
    ] as const
    expect(orderAccounts(accounts).map(account => account.name))
      .toEqual(['Bills', 'Bonus', 'Travel', 'Rewards card', 'Car debt', 'Home loan', 'Shares'])
  })
})

describe('thirtyDayWindow', () => {
  it('ends today and includes 30 days', () => {
    expect(thirtyDayWindow('2026-11-22')).toEqual({ from: '2026-10-24', to: '2026-11-22' })
  })
})

describe('thirtyDayFlow', () => {
  it('takes spending as the gross outflow, as Spending does, and nets it against income', () => {
    expect(thirtyDayFlow({ earned_cents: 438_000, gross_cents: 120_000 }))
      .toEqual({ incomeCents: 438_000, spendingCents: 120_000, netCents: 318_000 })
  })
})

describe('creditMeter', () => {
  it('shows the owed balance as a positive share of the limit', () => {
    expect(creditMeter(-240_000, 800_000)).toEqual({ owedCents: 240_000, limitCents: 800_000, availableCents: 560_000, percent: 30 })
  })

  it('adds a credit balance to what is available', () => {
    expect(creditMeter(5_000, 800_000)).toEqual({ owedCents: 0, limitCents: 800_000, availableCents: 805_000, percent: 0 })
  })

  it('reports over the limit without clamping', () => {
    expect(creditMeter(-880_000, 800_000)?.percent).toBe(110)
  })

  it('has no meter without a limit', () => {
    expect(creditMeter(-240_000, undefined)).toBeNull()
    expect(creditMeter(-240_000, 0)).toBeNull()
  })
})

describe('accountFacts', () => {
  const flow = { incomeCents: 448_000, spendingCents: 120_000, netCents: 328_000 }

  it('shows 30-day income and spending for cash and savings, with spending as an outflow', () => {
    for (const type of ['Liquid', 'Savings'] as const) {
      expect(accountFacts({ type, balance: 1_288_000 }, flow)).toEqual({
        title: 'Last 30 days', meter: null, facts: [
          { label: 'Income · last 30 days', cents: 448_000, signed: true },
          { label: 'Spending · last 30 days', cents: -120_000, signed: true },
        ],
      })
    }
  })

  it('shows what a credit card owes, what is available and the limit', () => {
    const facts = accountFacts({ type: 'Credit Card', balance: -240_000, credit_limit: 800_000 }, flow)!
    expect(facts.title).toBe('Credit used')
    expect(facts.meter?.percent).toBe(30)
    expect(facts.facts).toEqual([
      { label: 'Amount owed', cents: 240_000 },
      { label: 'Available credit', cents: 560_000 },
      { label: 'Credit limit', cents: 800_000 },
    ])
  })

  it('says when a credit card has no limit instead of inventing one', () => {
    const facts = accountFacts({ type: 'Credit Card', balance: -240_000 }, flow)!
    expect(facts.meter).toBeNull()
    expect(facts.facts).toEqual([{ label: 'Amount owed', cents: 240_000 }, { label: 'Credit limit', text: 'Not set' }])
  })

  it('shows what a loan owes before its recent flow', () => {
    expect(accountFacts({ type: 'Loan', balance: -32_000_000 }, flow)!.facts.map(fact => fact.label))
      .toEqual(['Amount owed', 'Income · last 30 days', 'Spending · last 30 days'])
  })

  it('leaves investments to their own module', () => {
    expect(accountFacts({ type: 'Invest', balance: 9_644_000 }, flow)).toBeNull()
  })

  it('shows no 30-day figures before the flow has loaded', () => {
    expect(accountFacts({ type: 'Liquid', balance: 1_288_000 }, undefined)!.facts).toEqual([])
  })
})

describe('sliceMonths', () => {
  const months = Array.from({ length: 12 }, (_, i) => i)

  it('keeps the latest months for each range', () => {
    expect(sliceMonths(months, '3M')).toEqual([9, 10, 11])
    expect(sliceMonths(months, '6M')).toEqual([6, 7, 8, 9, 10, 11])
    expect(sliceMonths(months, '12M')).toEqual(months)
  })

  it('returns what there is when history is shorter than the range', () => {
    expect(sliceMonths([1, 2], '6M')).toEqual([1, 2])
  })
})

describe('dayGroups', () => {
  it('groups rows by day, newest first, with each day\'s net', () => {
    const rows = [
      { id: 'a', date: '2026-11-22', amount: -4_500 },
      { id: 'b', date: '2026-11-22', amount: 438_000 },
      { id: 'c', date: '2026-11-20', amount: -88_500 },
    ]
    expect(dayGroups(rows)).toEqual([
      { date: '2026-11-22', netCents: 433_500, rows: [rows[0], rows[1]] },
      { date: '2026-11-20', netCents: -88_500, rows: [rows[2]] },
    ])
  })

  it('has no groups without rows', () => {
    expect(dayGroups([])).toEqual([])
  })
})

describe('moneyInOut', () => {
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: `2026-${String(i + 1).padStart(2, '0')}-01`, observed_in_cents: (i + 1) * 1000, observed_out_cents: -(i + 1) * 400,
  }))

  it('keeps the latest six months with out as a positive amount and a net', () => {
    const flow = moneyInOut('Liquid', months)!
    expect(flow.title).toBe('Money in and out')
    expect(flow.months.map(month => month.month)).toEqual(['2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01'])
    expect(flow.months.at(-1)).toEqual({ month: '2026-12-01', inCents: 12000, outCents: 4800, netCents: 7200 })
  })

  it('names savings movements as deposits and withdrawals', () => {
    expect(moneyInOut('Savings', months)).toMatchObject({ title: 'Deposits and withdrawals', inLabel: 'Deposits and interest', outLabel: 'Withdrawals' })
  })

  it('hides the module for accounts the cash metric leaves at zero', () => {
    expect(['Credit Card', 'Debt', 'Loan', 'Invest'].map(type => moneyInOut(type as never, months))).toEqual([null, null, null, null])
  })
})

describe('whereItWent', () => {
  const facet = (category: string, gross_cents: number, period: 'current' | 'prior' = 'current') => ({ category, gross_cents, period })

  it('adds a category across facets, ranks the largest first and leaves out the prior period', () => {
    expect(whereItWent([facet('Food', 3000), facet('Transport', 1000), facet('Food', 1000), facet('Housing', 9000, 'prior')])).toEqual([
      { category: 'Food', cents: 4000, percent: 80, width: 100 },
      { category: 'Transport', cents: 1000, percent: 20, width: 25 },
    ])
  })

  it('keeps six named categories and gathers the rest as Other', () => {
    const shares = whereItWent(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((name, i) => facet(name, (10 - i) * 100)))
    expect(shares.map(share => share.category)).toEqual(['A', 'B', 'C', 'D', 'E', 'F', null])
    expect(shares.at(-1)!.cents).toBe(300 + 400)
  })

  it('is empty without spending', () => {
    expect(whereItWent([facet('Income', 0)])).toEqual([])
  })
})

describe('pageDays', () => {
  const row = (id: string, date: string, amount: number) => ({ id, date, amount })
  const rows = [row('d', '2026-11-22', -500), row('c', '2026-11-22', 2000), row('b', '2026-11-21', -300), row('a', '2026-11-20', -100)]

  it('shows every day when nothing follows', () => {
    expect(pageDays(rows, false)).toMatchObject({ next: null, continues: false })
    expect(pageDays(rows, false).days.map(day => [day.date, day.netCents])).toEqual([['2026-11-22', 1500], ['2026-11-21', -300], ['2026-11-20', -100]])
  })

  it('holds the last day back for the next page so no day is split', () => {
    const page = pageDays(rows, true)
    expect(page.days.map(day => day.date)).toEqual(['2026-11-22', '2026-11-21'])
    expect(page.next).toEqual({ date: '2026-11-21', id: 'b' })
    expect(page.continues).toBe(false)
  })

  it('keeps a single day that fills the page and says it continues', () => {
    expect(pageDays(rows.slice(0, 2), true)).toMatchObject({ next: { date: '2026-11-22', id: 'c' }, continues: true })
  })
})
