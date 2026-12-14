import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ConsoleBarChart, ConsoleLineChart } from './ConsoleCharts'
import { ConsoleButton, ConsoleLink, ConsoleSelect, ConsoleSwitch } from './ConsoleControls'
import { ConsoleEmpty, ConsoleMeter, ConsoleRow, ConsoleStat, SignedAmount } from './ConsoleParts'
import { ConsolePills } from './ConsolePills'
import { accountLook, billLook, budgetCategoryLook, goalLook, transferLook, uploadLook } from './IconChip'
import { ConsoleConfirmDialog } from './ConsoleConfirmDialog'

describe('Console amounts and meters', () => {
  it('formats cents and marks the sign, with zero left neutral', () => {
    const amounts = renderToStaticMarkup(<>
      <SignedAmount cents={123_456} /><SignedAmount cents={-250} /><SignedAmount cents={0} />
    </>)
    expect(amounts).toContain('data-sign="positive">+$1,234.56')
    expect(amounts).toContain('data-sign="negative">−$2.50')
    expect(amounts).toContain('class="tabular-nums">$0.00')
  })

  it('leaves only the placeholder when redacted', () => {
    const amounts = renderToStaticMarkup(<>
      <ConsoleRow name="Savings" amount={{ cents: 123_456, redacted: true, hiddenLabel: 'Balance hidden', children: ' since May' }} />
      <ConsoleMeter percent={83} comparison={15} redacted />
    </>)
    expect(amounts).toContain('Savings')
    expect(amounts).toContain('Balance hidden')
    expect(amounts).not.toMatch(/1,234|since May|data-sign|83%|15%/)
  })

  it('bounds progress and the comparison tick to the available track', () => {
    const meter = renderToStaticMarkup(<ConsoleMeter percent={120} comparison={-4} variant="comparison" />)
    expect(meter).toContain('inline-size:100%')
    expect(meter).toContain('inset-inline-start:0%')
  })
})

it('puts a row control beside the row button, and leaves rows without one as they were', () => {
  const html = renderToStaticMarkup(<>
    <ConsoleRow name="Market grocer" control={<input type="checkbox" aria-label="Select Market grocer" />} button={{ onClick: () => undefined }} />
    <ConsoleRow name="Rent" button={{ onClick: () => undefined }} />
  </>)
  expect(html).toContain('<li class="console-row-with-control"><input type="checkbox" aria-label="Select Market grocer"/><button')
  expect(html).toContain('<li><button type="button" class="console-row">')
})

it('shows a pill count after its label, and only where one is given', () => {
  const html = renderToStaticMarkup(<ConsolePills label="Views" value="all" onChange={() => undefined}
    options={[{ value: 'all', label: 'All', count: 1234 }, { value: 'review', label: 'Needs review' }]} />)
  expect(html).toContain('aria-pressed="true">All <span class="console-pill-count tabular-nums">1,234</span></button>')
  expect(html).toContain('aria-pressed="false">Needs review</button>')
})

it('keeps chart amounts, labels and geometry out of the redacted render', () => {
  for (const Chart of [ConsoleLineChart, ConsoleBarChart]) {
    const html = renderToStaticMarkup(<Chart label="Cash over time" seriesLabel="Cash" redacted
      points={[{ label: 'November', cents: 1200 }]} />)
    expect(html).toContain('Chart values are hidden.')
    expect(html).not.toMatch(/November|12\.00|<svg|<table|slider/)
  }
})

it('renders native controls, a labelled switch and links with their Console styles', () => {
  const html = renderToStaticMarkup(<>
    <ConsoleSelect value="month" onChange={() => undefined} ariaLabel="Period"><option value="month">This month</option></ConsoleSelect>
    <ConsoleSwitch on onToggle={() => undefined} label="Redact balances" />
    <ConsoleButton>Review</ConsoleButton><ConsoleLink href="/ledger">Open Ledger</ConsoleLink>
  </>)
  expect(html).toMatch(/<select[^>]+aria-label="Period"[^>]+console-control/)
  expect(html).toMatch(/role="switch"[^>]+data-control-variant="console"[^>]+aria-checked="true"/)
  expect(html).toMatch(/<button[^>]+type="button"[^>]+>Review<\/button>/)
  expect(html).toMatch(/<a href="\/ledger"[^>]+>Open Ledger<\/a>/)
})

it('presents a labelled stat and an empty state with an action', () => {
  const html = renderToStaticMarkup(<>
    <ConsoleStat label="Spent in November"><SignedAmount cents={8800} signed={false} colour="neutral" /></ConsoleStat>
    <ConsoleEmpty><p>No transactions yet.</p><ConsoleLink href="/ingestion">Import a statement</ConsoleLink></ConsoleEmpty>
  </>)
  expect(html).toContain('Spent in November')
  expect(html).toContain('$88.00')
  expect(html).toContain('No transactions yet.')
  expect(html).toContain('href="/ingestion"')
})

it('provides stable chip looks for categories, workflows and every account type', () => {
  expect(budgetCategoryLook('Custom').hue).toBe(budgetCategoryLook('Custom').hue)
  expect(budgetCategoryLook('Groceries').glyph).toBe('bag')
  expect(goalLook.glyph).not.toBe(billLook.glyph)
  expect(uploadLook.glyph).toBe('doc')
  expect(transferLook.glyph).toBe('transfer')
  for (const type of ['Liquid', 'Savings', 'Invest', 'Credit Card', 'Debt', 'Loan'] as const) {
    expect(accountLook(type).glyph).toBeTruthy()
  }
})

it('renders nothing when ConsoleConfirmDialog is closed', () => {
  const html = renderToStaticMarkup(
    <ConsoleConfirmDialog
      open={false}
      title="Confirm transfer"
      description="Exclude from income and spending."
      confirmLabel="Confirm"
      onConfirm={() => undefined}
      onCancel={() => undefined}
    />,
  )
  expect(html).toBe('')
})
