import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { auditConsoleChrome } from './fixtures/console-leftovers'
import { chooseAccount, dashboard, signInForConsole } from './fixtures/console-review'
import { accountsReply, investmentReply } from './fixtures/console-accounts'
import { recurringReply } from './fixtures/console-recurring'

test('the account picker switches by menu, buttons and the bracket keys', async ({ page }) => {
  // The fixture clock reads 22 November 2026 08:04 UTC, so this sync was ten minutes earlier.
  await signInForConsole(page, true, undefined, (resource, _request, body) => resource === 'account_connections'
    ? { json: (body as object[]).map(row => ({ ...row, balance_as_of: '2026-11-22T07:54:00Z' })) } : undefined, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const trigger = page.getByRole('button', { name: /^Viewing account/ })
  const hero = page.locator('.console-expanded-hero .console-hero-amount')
  const position = page.locator('.console-account-position')
  await expect(trigger).toContainText('Everyday')
  await expect(position).toHaveText('Account 1 of 3 · synced 10m ago')

  await chooseAccount(page, 'High-interest savings')
  await expect(trigger).toBeFocused()
  await expect(hero).toContainText('$75,000')
  await expect(position).toHaveText('Account 2 of 3')

  await page.getByRole('button', { name: 'Next account' }).click()
  await expect(trigger).toContainText('Investments')
  await page.getByRole('button', { name: 'Previous account' }).click()
  await expect(trigger).toContainText('High-interest savings')

  await page.locator('body').press(']')
  await page.keyboard.press(']')
  await expect(trigger).toContainText('Everyday')
  await page.keyboard.press('[')
  await expect(trigger).toContainText('Investments')

  // Arrow keys move through the menu, and Escape returns focus to the trigger.
  await trigger.click()
  const menu = page.getByRole('dialog', { name: 'Choose an account' })
  await expect(menu.getByRole('button', { name: /^Investments/ })).toBeFocused()
  await page.keyboard.press('Home')
  await expect(menu.getByRole('button', { name: /^Everyday/ })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('button', { name: /^High-interest savings/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(trigger).toContainText('Investments')
})

test('a Home account card hands its name and balance to the hero, and the hero shows 30 days', async ({ page }) => {
  await signInForConsole(page, true, undefined, undefined, 'fresh')
  const hero = page.locator('.console-expanded-hero')
  const home = page.getByRole('tab', { name: 'Money' })
  await home.click()
  await page.getByRole('button', { name: /^Accounts/ }).first().focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/accounts$/)
  // Home's hero shows cash assets, not this account, so the tile opens without a hand-off.
  await expect(hero.locator('.console-handoff')).toHaveCount(0)
  // Everyday's fictional month: $7,080 earned less $2,810 spent.
  await expect(hero.locator('.console-figures')).toHaveText(/Income less spending · last 30 days\+\$4,270\.00/)
  await page.getByRole('button', { name: 'Back to Home' }).click()

  await page.getByRole('group', { name: 'Account cards' }).getByRole('button', { name: /High-interest savings/ }).click()
  await expect(hero.locator('.console-hero-label')).toHaveText('High-interest savings')
  await expect(hero.locator('.console-hero-amount')).toContainText('$75,000.00')
  await expect(hero.locator('.console-headline > .console-handoff')).toHaveCount(2)
})

test('each account shows its card art with type and masked number', async ({ page }) => {
  await signInForConsole(page, true, undefined, accountsReply, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const card = page.locator('[data-console-account-card]')
  await expect(card).toHaveAccessibleName('Everyday, debit, ending 4417')
  await expect(page.getByRole('button', { name: /^Viewing account/ })).toContainText('Transaction account · Up Bank · •••• 4417')

  // Accounts are listed by kind: everyday, savings, cards, loans and debts, then investments.
  await chooseAccount(page, 'Rewards card')
  await expect(page.locator('.console-account-position')).toHaveText('Account 3 of 6')
  await expect(card).toContainText('Fictional Bank')
  await expect(card).toContainText('•••• 9032')
  await expect(card.locator('.console-account-card-chip')).toHaveCount(1)
  // A card's balance is owed: the hero shows it as a positive amount owed.
  await expect(page.locator('.console-expanded-hero .console-hero-label')).toHaveText('Rewards card · amount owed')
  await expect(page.locator('.console-expanded-hero .console-hero-amount')).toContainText('$2,400.00')

  await chooseAccount(page, 'High-interest savings')
  await expect(card).toContainText('No number saved')
  await expect(card.locator('.console-account-card-chip')).toHaveCount(0)

  await chooseAccount(page, 'Investments')
  await expect(page.locator('.console-account-position')).toHaveText('Account 6 of 6')
  await expect(card).toHaveCount(0)
})

test('the facts module shows what matters for each kind of account and hides with balances', async ({ page }) => {
  await signInForConsole(page, true, undefined, accountsReply, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const figures = (title: string) => page.getByRole('region', { name: title }).locator('.console-account-facts')
  await expect(figures('Last 30 days')).toHaveText(/Income · last 30 days\+\$7,080\.00.*Spending · last 30 days−\$2,810\.00/)

  await chooseAccount(page, 'Rewards card')
  const credit = page.getByRole('region', { name: 'Credit used' })
  await expect(credit.locator('.console-stat-value')).toHaveText('30%')
  await expect(credit.locator('.console-meter')).toHaveCount(1)
  await expect(figures('Credit used')).toHaveText(/Amount owed\$2,400\.00.*Available credit\$5,600\.00.*Credit limit\$8,000\.00/)

  await chooseAccount(page, 'Home loan')
  await expect(figures('Amount owed')).toHaveText(/^Amount owed\$320,000\.00/)

  await page.goto(new URL('/settings', dashboard).href)
  await page.getByRole('switch', { name: 'Redact balances' }).click()
  await page.evaluate(() => { history.pushState(null, '', '/accounts'); dispatchEvent(new PopStateEvent('popstate')) })
  await chooseAccount(page, 'Rewards card')
  await expect(page.locator('.console-expanded-hero .console-hero-amount')).toHaveText('Hidden')
  await expect(credit).not.toContainText('$')
  await expect(credit).not.toContainText('%')
  await expect(credit.locator('.console-meter')).toHaveCount(0)
})

test('balance history plots month ends over 3, 6 or 12 months, and owed accounts as an amount owed', async ({ page }) => {
  await signInForConsole(page, true, undefined, accountsReply, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const history = page.getByRole('region', { name: 'Balance history' })
  const rows = history.locator('.console-chart-values tbody tr')
  // The fixture holds six month ends, June to November.
  await expect(rows).toHaveCount(6)
  // On WebKit the hero compacting after the scroll can move the pill from under the pointer, so press Enter.
  await history.getByRole('button', { name: '3M' }).press('Enter')
  await expect(history.getByRole('button', { name: '3M' })).toHaveAttribute('aria-pressed', 'true')
  await expect(rows).toHaveCount(3)
  await expect(history.locator('.console-plot-readout')).toContainText('Nov 2026$12,880')
  const slider = history.getByRole('slider', { name: 'Monthly closing balances' })
  await slider.focus()
  await page.keyboard.press('Home')
  await expect(slider).toHaveAttribute('aria-valuetext', /^Sep 2026: /)

  await chooseAccount(page, 'Rewards card')
  const owed = page.getByRole('region', { name: 'Amount owed' }).first()
  await expect(owed.getByRole('slider', { name: 'Amount owed at each month end' })).toBeVisible()
  await expect(owed.locator('.console-plot-readout')).toContainText('Nov 2026$2,400')
  // The fixture card owed $1,200 in June and owes $2,400 now: more owed reads as words, not a signed colour.
  await expect(owed.locator('.console-plot-readout')).toContainText('$1,200 more owed than in Jun')
  await expect(owed.locator('.console-plot-readout [data-sign]')).toHaveCount(0)
})

test('money in and out pairs six months of bars, moves by arrow key, and hides for cards and with balances', async ({ page }) => {
  await signInForConsole(page, true, undefined, accountsReply, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const flow = page.getByRole('region', { name: 'Money in and out' })
  const months = flow.getByRole('group', { name: /^Months/ }).getByRole('button')
  await expect(months).toHaveCount(6)
  await expect(flow.locator('.console-chart-values tbody tr')).toHaveCount(6)
  // Everyday's fictional November: $1,288 in, $1,159.20 out.
  await expect(flow.locator('.console-flow-readout')).toHaveText(/^Nov 2026 so far\$1,288in\$1,159outNet \+\$129$/)
  await months.last().focus()
  await page.keyboard.press('ArrowLeft')
  await expect(months.nth(4)).toBeFocused()
  await expect(flow.locator('.console-flow-readout')).toContainText('Oct 2026')
  await page.keyboard.press('Home')
  await expect(months.first()).toBeFocused()
  await expect(flow.locator('.console-flow-readout')).toContainText('Jun 2026')

  await chooseAccount(page, 'High-interest savings')
  await expect(page.getByRole('region', { name: 'Deposits and withdrawals' })).toBeVisible()
  // The cash metric leaves cards and loans at zero, so the module is hidden for them.
  await chooseAccount(page, 'Rewards card')
  await expect(page.getByRole('region', { name: 'Purchases and payments' })).toHaveCount(0)
  await expect(page.locator('.console-flow-bars')).toHaveCount(0)

  await page.goto(new URL('/settings', dashboard).href)
  await page.getByRole('switch', { name: 'Redact balances' }).click()
  await page.evaluate(() => { history.pushState(null, '', '/accounts'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect(flow).toContainText('Chart values are hidden.')
  await expect(flow).not.toContainText('$')
  await expect(flow.locator('.console-flow-bars')).toHaveCount(0)
})

test('where it went ranks 30 days of spending and lists the bills drawn on this account', async ({ page }) => {
  await signInForConsole(page, true, undefined, (resource, request, body) =>
    recurringReply(resource, request, body) ?? accountsReply(resource, request, body), 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const went = page.getByRole('region', { name: 'Where it went' })
  const categories = went.getByRole('list', { name: 'Spending by category' }).getByRole('listitem')
  await expect(categories.first()).toContainText(/\d+% of spending/)
  const amounts = await categories.locator('.console-row-amount').allTextContents()
  const cents = amounts.map(text => Number(text.replace(/[^\d]/g, '')))
  expect(cents).toEqual([...cents].sort((a, b) => b - a))

  // Everyday pays the fictional rent and internet. Savings' only series, Cloud Notes, is no longer tracked,
  // so savings has nothing coming up and the section is left out.
  const coming = went.getByRole('region', { name: 'Coming up from this account' })
  await expect(coming).toContainText('Harbour Lettings')
  await expect(coming).toContainText('Northwind Internet')
  await chooseAccount(page, 'High-interest savings')
  await expect(went).toBeVisible()
  await expect(coming).toHaveCount(0)
  await chooseAccount(page, 'Everyday')

  await page.goto(new URL('/settings', dashboard).href)
  await page.getByRole('switch', { name: 'Redact balances' }).click()
  await page.evaluate(() => { history.pushState(null, '', '/accounts'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect(went).toContainText('Category amounts are hidden.')
  await expect(went).not.toContainText('$')
  await expect(went).not.toContainText('%')
  await expect(went.locator('.console-meter')).toHaveCount(0)
})


test('transactions group by day with each day net, filter by pill and search, and open the drawer', async ({ page }) => {
  await signInForConsole(page, true, undefined, accountsReply, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const list = page.getByRole('region', { name: 'Transactions' })
  const days = list.locator('.console-account-day')
  await expect(days.first()).toBeVisible()
  // Each day's net is the sum of its rows.
  for (const day of await days.all()) {
    const net = await day.locator('header [data-sign], header span.tabular-nums').first().textContent()
    const amounts = await day.locator('.console-row-amount').allTextContents()
    const cents = (text: string) => (text.includes('−') || text.includes('-') ? -1 : 1) * Number(text.replace(/[^\d]/g, ''))
    expect(cents(net!)).toBe(amounts.reduce((sum, text) => sum + cents(text), 0))
  }

  // The list empties while each read loads, so "no rows of the other kind" alone would pass on an empty list.
  // Wait for the new rows first: once a pill is pressed, the rows of the previous filter are gone.
  const amounts = list.locator('.console-row-amount')
  await list.getByRole('button', { name: 'Income', exact: true }).click()
  await expect(list.getByRole('button', { name: 'Income', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(amounts.first()).toHaveAttribute('data-sign', 'positive')
  await expect(list.locator('.console-row-amount[data-sign="negative"]')).toHaveCount(0)
  await list.getByRole('button', { name: 'Spending', exact: true }).click()
  await expect(list.getByRole('button', { name: 'Spending', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(amounts.first()).toHaveAttribute('data-sign', 'negative')
  await expect(list.locator('.console-row-amount[data-sign="positive"]')).toHaveCount(0)
  await list.getByRole('button', { name: 'All', exact: true }).click()
  await expect(list.locator('.console-list-search')).toContainText('8 transactions')

  await list.getByRole('searchbox', { name: "Search this account's transactions" }).fill('market')
  // The unfiltered list also starts with Market grocer, so wait for the search's own count before clicking a row.
  // Clicking earlier picks a row the search result then replaces, and the drawer cannot return focus to it.
  await expect(list.locator('.console-list-search')).toContainText('2 transactions')
  await expect(list.locator('.console-row')).toHaveCount(2)
  await expect(list.locator('.console-row').filter({ hasNotText: /Market grocer/i })).toHaveCount(0)
  const row = list.getByRole('button', { name: /Market grocer/i }).first()
  await row.click()
  const detail = page.getByRole('dialog').filter({ has: page.getByRole('button', { name: 'Close transaction detail' }) })
  await expect(detail).toBeVisible()
  await detail.getByRole('button', { name: 'Close transaction detail' }).click()
  await expect(detail).toHaveCount(0)
  await expect(row).toBeFocused()

  await page.goto(new URL('/settings', dashboard).href)
  await page.getByRole('switch', { name: 'Redact balances' }).click()
  await page.evaluate(() => { history.pushState(null, '', '/accounts'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect(days.first()).toBeVisible()
  await expect(list).not.toContainText('$')
})

test('actions sync a connected account through its dialog and open Import with the account chosen', async ({ page }) => {
  const syncs: unknown[] = []
  await signInForConsole(page, true, undefined, (resource, request, body) => {
    if (resource === 'sync-provider') {
      syncs.push(request.postDataJSON())
      return { json: { done: true } }
    }
    return accountsReply(resource, request, body)
  }, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const actions = page.getByRole('group', { name: 'Account actions' })
  // Everyday is the fixture's Up connection; savings is not connected, so it has no Sync now.
  const sync = actions.getByRole('button', { name: 'Sync now' })
  await sync.click()
  const dialog = page.getByRole('dialog', { name: 'Edit account' })
  await expect(dialog.getByRole('status').filter({ hasText: /^Up to date/ })).toBeVisible()
  expect(syncs).toHaveLength(1)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(sync).toBeFocused()
  expect(syncs).toHaveLength(1)

  await chooseAccount(page, 'High-interest savings')
  await expect(actions.getByRole('button', { name: 'Sync now' })).toHaveCount(0)
  await actions.getByRole('button', { name: 'Import statement' }).click()
  await expect(page).toHaveURL(/\/ingestion$/)
  await expect(page.getByLabel('Import into')).toHaveValue('2b36ecb2-2ade-4b81-b26a-cb73d95d829b')
})

test('an investment account hides every amount, unit, price and chart line with balances hidden', async ({ page }) => {
  await signInForConsole(page, true, undefined, investmentReply, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  await chooseAccount(page, 'Investments')
  const modules = page.locator('.console-analysis-modules')
  await expect(modules).toContainText('$96,440.00')
  await expect(modules).toContainText('79.6')

  await page.goto(new URL('/settings', dashboard).href)
  await page.getByRole('switch', { name: 'Redact balances' }).click()
  await page.evaluate(() => { history.pushState(null, '', '/accounts'); dispatchEvent(new PopStateEvent('popstate')) })
  await chooseAccount(page, 'Investments')
  await expect(modules).toContainText('Chart values are hidden.')
  await expect(modules.getByRole('listitem').filter({ hasText: /Purchase/i })).toContainText('Hidden')
  for (const leak of ['$', '7684.2', '79.6', '12.5612', '12.55']) await expect(modules).not.toContainText(leak)
  await expect(modules.locator('svg path, .console-chart-values')).toHaveCount(0)
})

test('each account dialog is a Console sheet that passes the leftover audit and axe', async ({ page }) => {
  await signInForConsole(page, true, undefined, (resource, request, body) => {
    if (resource === 'sync_runs' && !new URL(request.url()).searchParams.has('status')) return { json: [{ id: 'fixture-run',
      kind: 'incremental', status: 'succeeded', trigger: 'manual', started_at: '2026-11-22T07:54:00Z', finished_at: '2026-11-22T07:55:00Z',
      rows_inserted: 4, rows_updated: 1, error_code: null }] }
    if (resource === 'account_connections') return { json: (body as object[]).map(row => ({ ...row, backfill_done: true,
      balance_as_of: '2026-11-22T07:54:00Z', cutover_date: '2026-01-01' })) }
    if (resource === 'connect-provider') return { json: { connection_id: 'fixture-new-up', accounts: [{ provider_account_id: 'fixture-up-saver',
      display_name: 'Rainy day', account_type: 'SAVER', ownership_type: 'INDIVIDUAL', balance_cents: 123400, currency_code: 'AUD',
      created_at: '2025-03-01T00:00:00Z' }] } }
    return accountsReply(resource, request, body)
  }, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const actions = page.getByRole('group', { name: 'Account actions' })
  async function check(name: string) {
    const dialog = page.getByRole('dialog', { name })
    await expect(dialog).toHaveAttribute('data-console-surface', 'sheet')
    // Axe needs the final paint of both the sheet and its animated backdrop.
    await expect(dialog.locator('xpath=preceding-sibling::div[1]')).toHaveCSS('opacity', '1')
    await expect(dialog).toHaveCSS('opacity', '1')
    await expect.poll(() => dialog.evaluate(el => {
      const running = (node: Element | null) => node ? node.getAnimations().filter(a => a.playState === 'running').length : 0
      return running(el) + running(el.previousElementSibling)
    })).toBe(0)
    await page.keyboard.press('Tab')
    await auditConsoleChrome(dialog, name)
    await checkDialogAxe(page)
    return dialog
  }

  await actions.getByRole('button', { name: 'Add account', exact: true }).click()
  const add = page.getByRole('dialog', { name: 'Add account' })
  await add.getByLabel('Account type').selectOption('Credit Card')
  await expect(add.getByLabel('Credit limit')).toBeVisible()
  await check('Add account')
  await page.keyboard.press('Escape')

  await actions.getByRole('button', { name: 'Edit account', exact: true }).click()
  const edit = page.getByRole('dialog', { name: 'Edit account' })
  await edit.getByRole('button', { name: 'Extend history' }).click()
  await edit.getByRole('button', { name: 'Show sync history' }).click()
  await expect(edit).toContainText('Currently pulling from 1 Jan 2026')
  await check('Edit account')
  await page.keyboard.press('Escape')

  await actions.getByRole('button', { name: 'Connect bank', exact: true }).click()
  const connect = await check('Connect bank')
  await connect.getByLabel('Personal access token').fill('up:yeah:fixture')
  await connect.getByRole('button', { name: 'Connect', exact: true }).click()
  await expect(connect.getByRole('heading', { name: 'Link your accounts' })).toBeVisible()
  await expect(connect).toContainText('$1,234.00')
  await check('Connect bank')
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(connect).toContainText('Balance hidden')
  await expect(connect).not.toContainText('$')
})

async function checkDialogAxe(page: Page) {
  const results = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  await test.info().attach('axe', { body: JSON.stringify(results.violations), contentType: 'application/json' })
  expect.soft(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([])
}

const kinds = ['Everyday', 'High-interest savings', 'Rewards card', 'Home loan', 'Tax instalments', 'Investments']
const withHolding = (resource: string, request: Parameters<typeof accountsReply>[1], body: unknown) =>
  investmentReply(resource) ?? accountsReply(resource, request, body)

test('every kind of account renders each module with content', async ({ page }) => {
  await signInForConsole(page, true, undefined, withHolding, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const area = page.locator('.console-analysis-modules')
  // A module is empty when nothing but its header, notes and loading status shows.
  const contents = () => area.evaluate(root => ({
    loading: root.querySelectorAll('[role="status"]').length,
    modules: [...root.querySelectorAll('section.console-module')].map(module => ({
      title: module.getAttribute('aria-label'),
      filled: [...module.children].some(child => !child.matches('header, .console-account-note, [role="status"]')
        && child.getClientRects().length > 0 && !!(child.textContent?.trim() || child.querySelector('svg'))),
    })),
  }))
  for (const name of kinds) {
    await chooseAccount(page, name)
    await expect(page.getByRole('button', { name: /^Viewing account/ })).toContainText(name)
    await expect.poll(async () => (await contents()).loading, { message: `${name} finishes loading` }).toBe(0)
    const { modules } = await contents()
    expect(modules.length, `${name} module count`).toBeGreaterThan(1)
    expect(modules.filter(module => !module.filled).map(module => module.title), `${name} empty modules`).toEqual([])
  }
})

test('holdings on the Overview and the account picker show the same balance for each account', async ({ page }) => {
  await signInForConsole(page, true, undefined, accountsReply, 'fresh')
  await page.goto(new URL('/dashboard?hub=overview', dashboard).href)
  const holdings = page.getByRole('region', { name: 'Holdings' }).getByRole('list', { name: 'Accounts' }).getByRole('listitem')
  await expect(holdings).toHaveCount(6)
  const overview = await holdings.evaluateAll(items => items.map(item => {
    const [name, balance] = item.querySelectorAll('.console-holding-line')[0].children
    return [name.textContent, balance.textContent]
  }))

  await page.evaluate(() => { history.pushState(null, '', '/accounts'); dispatchEvent(new PopStateEvent('popstate')) })
  await page.getByRole('button', { name: /^Viewing account/ }).click()
  const options = page.getByRole('dialog', { name: 'Choose an account' }).getByRole('list', { name: 'Accounts' }).getByRole('button')
  await expect(options).toHaveCount(6)
  const picker = await options.evaluateAll(buttons => buttons.map(button =>
    [button.querySelector(':scope > span > span')!.textContent, button.querySelector(':scope > span.tabular-nums')!.textContent]))
  const byName = (rows: (string | null)[][]) => Object.fromEntries(rows.map(([name, balance]) => [name, balance]))
  expect(byName(picker)).toEqual(byName(overview))
  expect(byName(picker)['Rewards card']).toBe('−$2,400.00')
})

test('a cash account, a card and the investment account pass the leftover audit and axe', async ({ page }) => {
  await signInForConsole(page, true, undefined, withHolding, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const surface = page.locator('.console-designed-scroll')
  for (const name of ['Everyday', 'Rewards card', 'Investments']) {
    await chooseAccount(page, name)
    await expect(page.getByRole('button', { name: /^Viewing account/ })).toContainText(name)
    await expect(surface.locator('.console-analysis-modules [role="status"]')).toHaveCount(0)
    // A new account's modules rise in; axe would measure a half-faded pill.
    await surface.evaluate(node => Promise.all(node.getAnimations({ subtree: true })
      .filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity)
      .map(animation => animation.finished.catch(() => undefined))))
    await page.keyboard.press('Tab')
    await auditConsoleChrome(surface, `Accounts ${name}`)
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
    await test.info().attach(`axe ${name}`, { body: JSON.stringify(results.violations), contentType: 'application/json' })
    expect.soft(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), name).toEqual([])
  }
})
