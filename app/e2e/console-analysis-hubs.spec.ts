import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { auditConsoleChrome, collectConsoleChrome } from './fixtures/console-leftovers'
import { chooseAccount, dashboard, signInForConsole } from './fixtures/console-review'

const hubs = [
  { name: 'Accounts', slug: 'accounts', module: 'Balance history' },
  { name: 'Income', slug: 'income', module: 'Income over time' },
  { name: 'Spending', slug: 'expenses', module: 'Spending over time' },
] as const

function tile(page: Page, name: string) {
  return page.getByRole('toolbar', { name: 'Money sections' }).getByRole('button', { name, exact: true })
}

async function open(page: Page, hub: typeof hubs[number]) {
  await tile(page, hub.name).focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(new RegExp(`/${hub.slug}$`))
  await expect(page.locator('.console-home')).toHaveCount(0)
  await expect(page.getByRole('region', { name: hub.module })).toBeVisible()
}

async function checkAxe(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  await test.info().attach('axe', { body: JSON.stringify(results.violations), contentType: 'application/json' })
  expect.soft(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([])
}

for (const hub of hubs) {
  test(`${hub.name} expands, compacts, passes axe and restores Home focus`, async ({ page, hasTouch }) => {
    await signInForConsole(page)
    await page.getByRole('button', { name: 'Console', exact: true }).click()
    await open(page, hub)
    const surface = page.locator('.console-designed-scroll')
    await expect(surface).toHaveAttribute('data-hero-state', 'expanded')
    await expect(surface.getByRole('heading', { name: hub.name, exact: true, level: 1 })).toBeVisible()
    await expect(surface.getByText('View chart values').first()).toBeVisible()
    const viewport = page.locator('.console-viewport')
    const fullGlass = await viewport.getAttribute('data-effects-tier') === 'full'
      && await viewport.getAttribute('data-reduced') === 'false'
    const glass = surface.locator('[data-console-surface="hub"]')
    expect(await glass.count()).toBeGreaterThan(0)
    for (const module of await glass.all()) {
      await expect(module).toHaveCSS('border-radius', '20px')
      if (fullGlass) {
        await expect(module).toHaveCSS('background-image', /^linear-gradient/)
      } else {
        await expect(module).toHaveCSS('backdrop-filter', 'none')
        await expect(module).toHaveCSS('background-image', 'none')
      }
    }
    if (hub.slug === 'income') {
      const filter = surface.getByRole('button', { name: /^Last 30 days/ })
      const title = surface.getByRole('heading', { name: 'Income', exact: true, level: 1 })
      if (hasTouch) expect((await filter.boundingBox())!.y).toBeGreaterThan((await title.boundingBox())!.y)
      else expect((await filter.boundingBox())!.y).toBeLessThan((await title.boundingBox())!.y)
    }
    await auditConsoleChrome(surface, `${hub.name} ${await surface.getAttribute('data-hero-state')}`)
    await checkAxe(page)
    await surface.evaluate(node => node.scrollTo(0, 600))
    await expect(surface).toHaveAttribute('data-hero-state', 'compact')
    await expect(surface.locator('.console-dock-material')).toHaveCSS('opacity', '1')
    await auditConsoleChrome(surface, `${hub.name} ${await surface.getAttribute('data-hero-state')}`)
    await checkAxe(page)
    await page.getByRole('button', { name: 'Back to Home' }).click()
    await expect(page).toHaveURL(dashboard)
    await expect(tile(page, hub.name)).toBeFocused()
  })
}

test('Accounts switches readings and closes each account dialog back to its opener', async ({ page }) => {
  await signInForConsole(page)
  await page.getByRole('button', { name: 'Console', exact: true }).click()
  await open(page, hubs[0])
  for (const action of ['Add account', 'Edit account', 'Connect bank']) {
    const opener = page.getByRole('button', { name: action, exact: true })
    await opener.focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: action })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog', { name: action })).toHaveCount(0)
    await expect(opener).toBeFocused()
  }
  await chooseAccount(page, 'High-interest savings')
  await expect(page.locator('.console-hero-amount')).toContainText('$75,000.00')
  await expect(page.getByRole('slider', { name: 'Monthly closing balances' })).toBeVisible()
})

test('Spending filters by range, account and category, and each menu returns focus', async ({ page }) => {
  await signInForConsole(page)
  await page.getByRole('button', { name: 'Console', exact: true }).click()
  const reads: { p_from: string; p_to: string; p_account_ids?: string[]; p_categories?: string[] }[] = []
  page.on('request', request => { if (request.url().endsWith('/cash_flow_report')) reads.push(request.postDataJSON()) })
  await open(page, hubs[2])
  const hub = page.locator('.console-designed-scroll')
  await expect(hub.locator('.console-hero-label')).toHaveText('Spent')
  // Home hands over its 30-day figure, so the hub opens on that range against the 30 days before it.
  const dates = hub.getByRole('button', { name: /^Last 30 days/ })
  await expect(dates).toBeVisible()
  await expect(hub.locator('.console-figures')).toContainText('Against the previous 30 days')
  await expect.poll(() => reads.some(read => read.p_from === '2026-09-24' && read.p_to === '2026-10-23')).toBe(true)

  await dates.click()
  const panel = page.getByRole('dialog', { name: 'Date range' })
  await expect(panel.getByRole('button', { name: /^Last 30 days/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(dates).toBeFocused()
  await dates.click()
  await panel.getByRole('button', { name: /^This month/ }).click()
  const month = hub.getByRole('button', { name: /^This month/ })
  await expect(month).toBeFocused()
  await expect(hub.locator('.console-figures')).toContainText('Against the same days last month−10%')
  await month.click()
  await panel.getByLabel('From').fill('2026-11-10')
  await panel.getByLabel('To').fill('2026-11-01')
  await panel.getByRole('button', { name: 'Apply range' }).click()
  await expect(panel.getByRole('alert')).toHaveText('The start date must be on or before the end date.')
  await page.keyboard.press('Escape')

  const accounts = hub.getByRole('button', { name: /^Accounts/ })
  await expect(accounts).toContainText('All accounts')
  const total = hub.locator('.console-expanded-hero .console-hero-amount .sr-only')
  await expect(total).toHaveText('$3,140.00')
  const transactions = hub.getByRole('list', { name: 'Spending transactions' })
  await expect(transactions.getByRole('button', { name: /Platform fee/ })).toBeVisible()
  await accounts.click()
  const choices = page.getByRole('dialog', { name: 'Accounts' })
  await expect(choices.getByRole('button', { name: 'All accounts', exact: true })).toBeFocused()
  await choices.getByRole('button', { name: 'Cash and credit accounts', exact: true }).click()
  await choices.getByRole('checkbox', { name: /High-interest savings/ }).uncheck()
  await expect(choices.getByRole('checkbox', { name: /Everyday/ })).toBeDisabled()
  await expect(choices.getByRole('checkbox', { name: /Investments/ })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(accounts).toContainText('Everyday')
  await expect(accounts).toBeFocused()
  await expect(total).toHaveText('$2,810.00')
  await expect(transactions.getByRole('button', { name: /Platform fee/ })).toHaveCount(0)

  const housing = hub.getByRole('list', { name: 'Spending by category' }).getByRole('button', { name: /^Housing/ })
  await housing.click()
  await expect(housing).toHaveAttribute('aria-pressed', 'true')
  await expect(hub.locator('.console-hero-label')).toHaveText('Housing spending')
  await expect.poll(() => reads.at(-1)?.p_categories).toEqual(['Housing'])
  await hub.getByRole('button', { name: 'Clear category filter: Housing' }).click()
  await expect(hub.locator('.console-hero-label')).toHaveText('Spent')
  await hub.getByRole('button', { name: 'Reset filters' }).click()
  await expect(hub.getByRole('button', { name: /^This month/ })).toBeVisible()
  await expect(hub.getByRole('button', { name: 'Reset filters' })).toHaveCount(0)
  await expect(hub.locator('.console-figures')).toContainText('Against the same days last month')
  await expect(total).toHaveText('$3,140.00')
  await expect(transactions.getByRole('button', { name: /Platform fee/ })).toBeVisible()

  await page.getByRole('tab', { name: 'Recurring' }).click()
  await expect(page.getByRole('region', { name: 'Recurring charges' })).toContainText('No recurring charges found.')
  await page.getByRole('tab', { name: 'Analytics' }).click()
  await expect(page.getByRole('region', { name: 'By day of week' })).toBeVisible()
})

test('Income opens on Home\'s 30 days, compares like for like and narrows by account', async ({ page }) => {
  await signInForConsole(page)
  await page.getByRole('button', { name: 'Console', exact: true }).click()
  const reads: { p_from: string; p_to: string; p_account_ids?: string[]; p_categories?: string[] }[] = []
  page.on('request', request => { if (request.url().endsWith('/cash_flow_report')) reads.push(request.postDataJSON()) })
  await open(page, hubs[1])
  const hub = page.locator('.console-designed-scroll')
  const total = hub.locator('.console-expanded-hero .console-hero-amount .sr-only')
  const figures = hub.locator('.console-figures')
  await expect(hub.locator('.console-hero-label')).toHaveText('Income')
  await expect(total).toHaveText('$7,080.00')
  await expect(figures).toContainText('Against the previous 30 days+4%')
  await expect(figures).toContainText('Net spending$3,140.00')
  await expect(figures).toContainText('Income less net spending+$3,940.00')
  await expect(figures).toContainText('Income payments3')
  await expect.poll(() => reads.some(read => read.p_from === '2026-09-24' && read.p_to === '2026-10-23')).toBe(true)
  const trend = hub.getByRole('region', { name: 'Income over time' })
  await expect(trend.getByRole('slider', { name: /^Income so far, by day/ })).toBeVisible()
  await expect(trend.locator('.console-plot-readout strong')).toHaveText('$7,080')
  await expect(trend).toContainText('Highest day · 16 Nov$4,380')
  await expect(trend).toContainText('Days with income3 of 30')

  const byCategory = hub.getByRole('list', { name: 'Income by category' })
  await expect(byCategory.getByRole('button')).toHaveCount(3)
  const salary = byCategory.getByRole('button', { name: /^Salary/ })
  await expect(salary).toContainText('1 payment · Nothing in the previous 30 days')
  await salary.click()
  await expect(salary).toHaveAttribute('aria-pressed', 'true')
  await expect(hub.locator('.console-hero-label')).toHaveText('Salary income')
  await expect(total).toHaveText('$4,380.00')
  await expect.poll(() => reads.at(-1)?.p_categories).toEqual(['Salary'])
  await expect(figures).not.toContainText('Net spending')
  await hub.getByRole('button', { name: 'Clear category filter: Salary' }).click()
  await expect(hub.locator('.console-hero-label')).toHaveText('Income')
  await expect(figures).toContainText('Net spending$3,140.00')

  const accounts = hub.getByRole('button', { name: /^Accounts/ })
  await expect(accounts).toContainText('All accounts')
  await accounts.click()
  const choices = page.getByRole('dialog', { name: 'Accounts' })
  await choices.getByRole('button', { name: 'Cash and savings accounts', exact: true }).click()
  await expect(choices.getByRole('checkbox', { name: /Investments/ })).toHaveCount(0)
  await choices.getByRole('checkbox', { name: /Everyday/ }).uncheck()
  await expect(choices.getByRole('checkbox', { name: /High-interest savings/ })).toBeDisabled()
  await page.keyboard.press('Escape')
  await expect(accounts).toBeFocused()
  await expect(accounts).toContainText('High-interest savings')
  await expect(total).toHaveText('$0.00')
  await expect(figures).toContainText('Income payments0')
  await expect(trend).toContainText('No income matches these filters.')

  await hub.getByRole('button', { name: 'Reset filters' }).click()
  await expect(total).toHaveText('$7,080.00')
  const dates = hub.getByRole('button', { name: /^Last 30 days/ })
  await dates.click()
  await page.getByRole('dialog', { name: 'Date range' }).getByRole('button', { name: /^This month/ }).click()
  await expect(hub.getByRole('button', { name: /^This month/ })).toBeFocused()
  await expect(figures).toContainText('Against the same days last month')
})

test('Income lists its payments, searches, opens the drawer and hands a focused category to the Ledger', async ({ page }) => {
  await signInForConsole(page)
  await page.getByRole('button', { name: 'Console', exact: true }).click()
  const ledgerReads: { p_income_source?: string | null }[] = []
  page.on('request', request => { if (request.url().endsWith('/ledger_page')) ledgerReads.push(request.postDataJSON()) })
  await open(page, hubs[1])
  const hub = page.locator('.console-designed-scroll')
  const activity = hub.getByRole('region', { name: 'Income activity' })
  const analysis = hub.getByRole('group', { name: 'Income analysis' })
  await analysis.getByRole('region', { name: 'Income over time' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(analysis.getByRole('region', { name: 'By category' })).toBeFocused()
  const list = activity.getByRole('list', { name: 'Income transactions' })
  await expect(list.getByRole('button')).toHaveCount(3)
  await expect(list.getByRole('button', { name: /Salary/ })).toBeVisible()
  await expect(activity).toContainText('3 transactions')
  const ledgerLink = activity.getByRole('button', { name: 'View these in the ledger →' })
  await expect(ledgerLink).toHaveCount(0)

  const search = activity.getByRole('searchbox', { name: 'Search income transactions' })
  await search.fill('Contract')
  await expect(list.getByRole('button')).toHaveCount(1)
  await expect(activity).toContainText('1 transaction')
  await search.fill('Nothing like this')
  await expect(activity).toContainText('No transactions match this search.')
  await search.clear()
  await expect(list.getByRole('button')).toHaveCount(3)

  const row = list.getByRole('button', { name: /Salary/ })
  await row.click()
  const drawer = page.getByRole('dialog').filter({ hasText: 'Salary' })
  await expect(drawer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await expect(row).toBeFocused()

  await hub.getByRole('list', { name: 'Income by category' }).getByRole('button', { name: /^Salary/ }).click()
  await expect(list.getByRole('button')).toHaveCount(1)
  await ledgerLink.click()
  await expect(page).toHaveURL(/\/ledger$/)
  await expect(page.locator('p').filter({ hasText: /^Income explorer · Salary · 24 Oct – 22 Nov · 3 accounts$/ })).toBeVisible()
  await expect.poll(() => ledgerReads.at(-1)?.p_income_source).toBe('Salary')
})

test('A Home account card opens the corresponding account and returns to Accounts', async ({ page }) => {
  await signInForConsole(page)
  await page.getByRole('button', { name: 'Console', exact: true }).click()
  await tile(page, 'Overview').focus()
  await page.keyboard.press('ArrowRight')
  await page.getByRole('group', { name: 'Account cards' }).getByRole('button', { name: /High-interest savings/ }).click()
  await expect(page).toHaveURL(/\/accounts$/)
  await expect(page.locator('.console-expanded-hero .console-hero-amount')).toContainText('$75,000.00')
  await page.getByRole('button', { name: 'Back to Home' }).click()
  await expect(tile(page, 'Accounts')).toBeFocused()
})

test('Spending reconciles with the Overview and opens its transactions in the drawer and the Ledger', async ({ page }) => {
  await signInForConsole(page)
  await page.getByRole('button', { name: 'Console', exact: true }).click()
  await page.goto(new URL('/dashboard?hub=overview', dashboard).href)
  const spent = page.getByRole('region', { name: 'Spending insights' }).locator('.console-stat-value')
  await expect(spent).toHaveText('$3,140')
  await page.getByRole('button', { name: 'View all spending →' }).click()
  await expect(page).toHaveURL(/\/expenses$/)
  const hub = page.locator('.console-designed-scroll[data-section="expenses"]')
  await expect(hub.locator('.console-hero-amount .sr-only')).toHaveText('$3,140.00')
  await expect(hub.getByRole('button', { name: /^This month/ })).toBeVisible()
  const figures = hub.locator('.console-figures')
  await expect(figures).toContainText('Daily average$142.73')
  await expect(figures).toContainText('Transactions6')
  await expect(figures).toContainText('Largest purchase$885.00')

  const chart = hub.getByRole('region', { name: 'Spending over time' })
  await expect(chart.getByText('Average $143', { exact: true })).toBeVisible()
  await chart.getByText('View chart values').click()
  await expect(chart.locator('.console-chart-values tbody tr')).toHaveCount(22)
  await expect(hub.getByRole('region', { name: 'By day of week' })).toContainText('are your biggest spending day')

  const list = hub.getByRole('list', { name: 'Spending transactions' })
  await hub.getByRole('searchbox', { name: 'Search spending transactions' }).fill('Rent')
  await expect(list.getByRole('button')).toHaveCount(2)
  const row = list.getByRole('button').first()
  await row.click()
  const drawer = page.getByRole('dialog').filter({ hasText: 'Rent' })
  await expect(drawer).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
  await expect(row).toBeFocused()

  await hub.getByRole('button', { name: 'View these in the ledger →' }).click()
  await expect(page).toHaveURL(/\/ledger$/)
  await expect(page.locator('p').filter({ hasText: /^Spending · 1 Nov – 22 Nov · 3 accounts$/ })).toBeVisible()
  const ledgerSearch = page.getByLabel('Search ledger', { exact: true })
  await expect(ledgerSearch).toHaveValue('Rent')
  await expect(page.getByRole('button', { name: /Platform fee/ })).toHaveCount(0)
  await ledgerSearch.clear()
  await expect(page.getByRole('button', { name: /Platform fee/ })).toBeVisible()
  // The Ledger counts the same spending transactions as Spending's Transactions figure (6).
  await expect(page.locator('.console-ledger-status')).toContainText(/^6 transactions/)
  await expect(page.getByRole('combobox', { name: 'Filter ledger by transaction kind' })).toHaveValue('expense')
})

test('Spending hides every amount, bar and chart when balances are redacted', async ({ page }) => {
  await signInForConsole(page)
  await page.getByRole('button', { name: 'Console', exact: true }).click()
  await page.goto(new URL('/settings', dashboard).href)
  const redact = page.getByRole('switch', { name: 'Redact balances' })
  await redact.click()
  await expect(redact).toBeChecked()
  await page.evaluate(() => { history.pushState(null, '', '/expenses'); dispatchEvent(new PopStateEvent('popstate')) })
  const hub = page.locator('.console-route-layer:not([inert]) .console-designed-scroll')
  await expect(hub.getByText('Chart values are hidden.')).toBeVisible()
  await expect(hub.getByText('Category amounts are hidden.')).toBeVisible()
  await expect(hub.getByText('Weekday amounts are hidden.')).toBeVisible()
  await expect(hub).not.toContainText(/\$[\d,]+/)
  await expect(hub.locator('.console-plot-scrubber, .console-chart-values, .console-meter, .console-spending-column')).toHaveCount(0)

  const row = hub.getByRole('list', { name: 'Spending transactions' }).getByRole('button', { name: /Platform fee/ })
  await row.click()
  const drawer = page.getByRole('dialog').filter({ hasText: 'Platform fee' })
  await expect(drawer.getByText('Hidden', { exact: true })).toBeVisible()
  await expect(drawer).not.toContainText(/\$[\d,]+/)
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
})

test('the leftovers audit detects casing applied only in the rendered view', async ({ page }) => {
  await page.setContent(`<style>th::after { content: " status"; font-variant-caps: all-small-caps }</style>
    <main><table><thead><tr><th style="text-transform: uppercase">Item</th></tr></thead></table>
    <button><span style="font-variant-caps: small-caps">Planned</span></button>
    <div data-console-toast><p>MILESTONE REACHED</p></div>
    <p data-console-empty-state>no recurring series detected</p></main>`)
  expect((await collectConsoleChrome(page.locator('main'))).issues.casing)
    .toEqual(['ITEM', 'STATUS', 'PLANNED', 'MILESTONE REACHED', 'no recurring series detected'])
})

test('the leftovers audit detects unstyled browser controls and a default focus outline', async ({ page }) => {
  await page.setContent(`<main><select aria-label="Choose account"><option>Everyday</option></select>
    <label><input type="radio">This transaction</label>
    <aside tabindex="-1">Transaction details</aside></main>`)
  await page.locator('aside').focus()
  const { issues } = await collectConsoleChrome(page.locator('main'))
  expect(issues.controls).toContain('Native select: Choose account')
  expect(issues.defaultAccents).toEqual(['This transaction'])
  expect(issues.defaultOutlines).toEqual(['Transaction details'])
  expect(issues.focusRings).toEqual(['Transaction details'])
})

test('the rendered audit rejects an authored outline and US interface spellings', async ({ page }) => {
  await page.setContent(`<main>
    <button style="outline: 2px solid white; outline-offset: 3px; border-radius: 12px">Categorize</button>
    <p aria-label="Color">Cash-flow behavior</p><p data-console-record-label>Favorite Color Café</p>
    <p data-console-toast>Annualized results at the center</p>
    <p data-console-empty-state>Analyze expenses by color</p>
    <p>Categorise by colour · Analyse by centre · Resize</p></main>`)
  await page.keyboard.press('Tab')
  const { issues } = await collectConsoleChrome(page.locator('main'))
  expect(issues.defaultOutlines).toEqual([])
  expect(issues.focusRings).toEqual(['Categorize'])
  expect(issues.spelling).toEqual(['Categorize', 'Color', 'behavior', 'Annualized', 'center', 'Analyze', 'color'])
})

test('the rendered audit detects red and green text without a signed figure', async ({ page }) => {
  await page.setContent(`<main>
    <p style="color:#e0635c">Goal shortfall</p><p style="color:#36cf93">$1,000</p>
    <p style="color:#e0635c">−$50</p><p style="color:#36cf93">+$100 · 2%</p>
    <p style="color:#f3c450">Check this amount</p></main>`)
  expect((await collectConsoleChrome(page.locator('main'))).issues.unsignedColour).toEqual(['Goal shortfall', '$1,000'])
})
