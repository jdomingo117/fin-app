import { describe, expect, it } from 'vitest'
import {
  accountFacts, accountKind, creditMeter, dayGroups, sliceMonths, thirtyDayFlow, thirtyDayWindow,
} from './accountView'

describe('accountKind', () => {
  it('treats debts and loans alike and keeps savings apart from everyday cash', () => {
    expect(['Liquid', 'Savings', 'Credit Card', 'Debt', 'Loan', 'Invest'].map(type => accountKind(type as never)))
      .toEqual(['cash', 'savings', 'credit', 'debt', 'debt', 'invest'])
  })
})

describe('thirtyDayWindow', () => {
  it('ends today and includes 30 days', () => {
    expect(thirtyDayWindow('2026-11-22')).toEqual({ from: '2026-10-24', to: '2026-11-22' })
  })
})

describe('thirtyDayFlow', () => {
  it('counts refunds as money in so the net matches earned less net spending', () => {
    const flow = thirtyDayFlow({ earned_cents: 438_000, gross_cents: 120_000, expense_cents: 110_000 })
    expect(flow).toEqual({ inCents: 448_000, outCents: 120_000, netCents: 328_000 })
    expect(flow.netCents).toBe(438_000 - 110_000)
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
  const flow = { inCents: 448_000, outCents: 120_000, netCents: 328_000 }

  it('shows 30-day money in and out for cash and savings, with out as an outflow', () => {
    for (const type of ['Liquid', 'Savings'] as const) {
      expect(accountFacts({ type, balance: 1_288_000 }, flow)).toEqual({
        title: 'Last 30 days', meter: null, facts: [
          { label: 'Money in · last 30 days', cents: 448_000, signed: true },
          { label: 'Money out · last 30 days', cents: -120_000, signed: true },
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
      .toEqual(['Amount owed', 'Money in · last 30 days', 'Money out · last 30 days'])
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
