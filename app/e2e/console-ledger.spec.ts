import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { auditConsoleChrome } from './fixtures/console-leftovers'
import { dashboard, signInForConsole } from './fixtures/console-review'
import { workflowReplies } from './fixtures/console-workflow-replies'

// The fictional fixture: nine rows, the newest Market grocer on 21 November in Everyday for $315.00.
async function openLedger(page: Page, options?: Parameters<typeof workflowReplies>[0]) {
  const data = workflowReplies(options)
  await signInForConsole(page, true, undefined, data.reply, 'fresh')
  await page.goto(new URL('/ledger', dashboard).href)
  await expect(rows(page).first()).toBeVisible()
  return data
}

const layer = (page: Page) => page.locator('.console-route-layer:not([inert])')
const list = (page: Page) => layer(page).getByRole('list', { name: 'Ledger transactions' })
const rows = (page: Page) => list(page).getByRole('listitem')
const grocer = (page: Page) => list(page).getByRole('button', { name: /Market grocer.*21 Nov/ })
const wide = (page: Page) => (page.viewportSize()?.width ?? 0) >= 1024
const drawerSelector = '[role="dialog"][aria-labelledby="transaction-drawer-title"]'

/** A Console sheet that has finished opening passes the leftover audit and axe. */
async function auditSheet(page: Page, dialog: Locator, selector: string, state: string) {
  await expect(dialog).toHaveAttribute('data-console-surface', 'sheet')
  await expect.poll(() => dialog.evaluate(node => getComputedStyle(node).opacity)).toBe('1')
  await expect(dialog.locator('h2')).toHaveCSS('font-weight', '300')
  await auditConsoleChrome(dialog, state)
  const results = await new AxeBuilder({ page }).include(selector)
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([])
}

test('rows show the transaction, its account, date and category, and a signed amount', async ({ page }) => {
  await openLedger(page)
  await expect(rows(page)).toHaveCount(9)
  const row = grocer(page)
  await expect(row.locator('.console-icon-chip')).toBeVisible()
  await expect(row.locator('.console-row-amount')).toHaveText('−$315.00')
  await expect(row.locator('.console-row-amount')).toHaveAttribute('data-sign', 'negative')
  await expect(list(page).getByRole('button', { name: /Salary/ }).locator('.console-row-amount')).toHaveText('+$4,380.00')
  await expect(row).toContainText('Category source: Bank')
  await expect(layer(page).getByRole('checkbox', { name: 'Select Market grocer on 21 Nov' })).toBeVisible()

  const columns = layer(page).locator('.console-ledger-columns')
  if (wide(page)) {
    await expect(columns).toBeVisible()
    await expect(columns).toHaveText('DateTransactionAccountCategoryAmount')
    await expect(row.locator('[data-column="date"]')).toHaveText('21 Nov')
    await expect(row.locator('[data-column="account"]')).toHaveText('Everyday')
    await expect(row.locator('[data-column="category"]')).toHaveText('Groceries')
    await expect(row.locator('.console-ledger-meta')).toBeHidden()
    // The header lines up with the columns it names.
    const [header, date] = await Promise.all([columns.locator('span').first().boundingBox(), row.locator('[data-column="date"]').boundingBox()])
    expect(Math.abs((header?.x ?? 0) - (date?.x ?? 99))).toBeLessThan(1)
  } else {
    await expect(columns).toBeHidden()
    await expect(row.locator('[data-column="date"]')).toBeHidden()
    await expect(row.locator('.console-ledger-meta')).toHaveText('Everyday · 21 Nov · Groceries')
  }
  await expect.poll(() => layer(page).locator('.console-hub-scroll').evaluate(element =>
    element.scrollWidth <= element.clientWidth + 1)).toBe(true)
})

test('with balances hidden every amount on the page reads Hidden', async ({ page }) => {
  await openLedger(page)
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(list(page).locator('.console-row-amount')).toHaveText(Array(9).fill('Hidden'))
  await expect(layer(page)).not.toContainText('$')
  await grocer(page).click()
  const drawer = page.getByRole('dialog', { name: 'Market grocer' })
  await expect(drawer.locator('.console-transaction-amount dd').first()).toHaveText('Hidden')
  await expect(drawer).not.toContainText('$')
})

test('the drawer is a Console sheet with a light title, a signed amount and Console controls', async ({ page }) => {
  await openLedger(page)
  await grocer(page).click()
  const drawer = page.getByRole('dialog', { name: 'Market grocer' })
  await auditSheet(page, drawer, drawerSelector, 'console ledger drawer')
  await expect(drawer).not.toContainText('Transaction detail')
  const amount = drawer.locator('.console-transaction-amount dd').first()
  await expect(amount).toHaveText('−$315.00')
  await expect(amount.locator('[data-sign]')).toHaveAttribute('data-sign', 'negative')
  for (const name of ['Transaction category', 'Transaction subcategory', 'Transaction kind', 'Transaction spending nature']) {
    await expect(drawer.getByRole('combobox', { name })).toHaveClass(/console-control/)
  }
  for (const name of ['Save correction', 'Save attributes', 'Split transaction', 'Close transaction detail']) {
    await expect(drawer.getByRole('button', { name, exact: true })).toHaveClass(/console-button/)
  }
  for (const name of ['Recurring', 'Subscription', 'Reimbursable', 'Tax-related']) {
    await expect(drawer.getByRole('switch', { name })).toHaveAttribute('data-control-variant', 'console')
  }
  await expect(drawer.locator('[data-module-title]')).toHaveText(['Category', 'Accounting & attributes', 'Split transaction',
    'Classification status', 'Category history'])

  await drawer.getByRole('button', { name: 'Split transaction', exact: true }).click()
  await expect(drawer.getByRole('combobox', { name: 'Allocation 1 kind' })).toHaveClass(/console-control/)
  await expect(drawer.getByText(/^Allocated/)).toHaveText('Allocated −$315.00 of −$315.00 · Exact')
  await drawer.getByRole('textbox', { name: 'Allocation 1 amount' }).fill('-100.00')
  await expect(drawer.getByText(/^Allocated/)).toHaveText('Allocated −$257.50 of −$315.00 · −$57.50 remaining')
  await expect(drawer.getByText(/^Allocated/)).toHaveClass(/text-warn/)
  await auditSheet(page, drawer, drawerSelector, 'console ledger drawer with the split editor open')
  await drawer.getByRole('button', { name: 'Close transaction detail' }).click()
  await expect(drawer).toHaveCount(0)
  await expect(grocer(page)).toBeFocused()
})

test('Spending, Income and Accounts open the same Console drawer, and its amount reads Hidden with balances hidden', async ({ page }) => {
  await signInForConsole(page, true, undefined, workflowReplies().reply, 'fresh')
  const routes = [
    { path: '/expenses', list: (route: Locator) => route.getByRole('list', { name: 'Spending transactions' }), row: /Market grocer/ },
    { path: '/income', list: (route: Locator) => route.getByRole('list', { name: 'Income transactions' }), row: /Salary/ },
    { path: '/accounts', list: (route: Locator) => route.getByRole('region', { name: 'Transactions' }), row: /Market grocer/ },
  ]
  for (const { path, list: listOf, row: name } of routes) {
    await page.goto(new URL(path, dashboard).href)
    const row = listOf(layer(page)).getByRole('button', { name }).first()
    await row.click()
    const drawer = page.locator(drawerSelector)
    await auditSheet(page, drawer, drawerSelector, `console drawer from ${path}`)
    await expect(drawer.locator('.console-transaction-amount [data-sign]')).toBeVisible()
    await drawer.getByRole('button', { name: 'Close transaction detail' }).click()
    await expect(drawer).toHaveCount(0)
    await expect(row).toBeFocused()

    await page.evaluate(() => document.documentElement.classList.add('redacted'))
    await row.click()
    await expect(drawer.locator('.console-transaction-amount dd').first()).toHaveText('Hidden')
    await expect(drawer).not.toContainText('$')
    await drawer.getByRole('button', { name: 'Close transaction detail' }).click()
    await expect(drawer).toHaveCount(0)
    await page.evaluate(() => document.documentElement.classList.remove('redacted'))
  }
})

test('Correct categories opens a Console sheet whose impact amounts read Hidden with balances hidden', async ({ page }) => {
  await openLedger(page)
  await layer(page).getByRole('checkbox', { name: 'Select Market grocer on 21 Nov' }).check()
  const opener = layer(page).getByRole('button', { name: 'Correct categories (1)' })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Correct 1 transaction' })
  await expect(dialog).not.toContainText('Selected transactions')
  await dialog.getByRole('combobox', { name: 'Bulk category' }).selectOption('Transfer')
  await dialog.getByRole('combobox', { name: 'Bulk subcategory' }).selectOption('')
  const impact = dialog.getByRole('region', { name: 'Impact preview' })
  await expect(impact).toContainText('Expense reporting decreases by $315.00.')
  for (const name of ['Bulk category', 'Bulk subcategory']) await expect(dialog.getByRole('combobox', { name })).toHaveClass(/console-control/)
  for (const name of ['Apply to selection', 'Done', 'Close bulk correction']) {
    await expect(dialog.getByRole('button', { name, exact: true })).toHaveClass(/console-button/)
  }
  await auditSheet(page, dialog, '[aria-labelledby="bulk-category-title"]', 'console bulk category dialog')
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(impact).toContainText('Expense reporting decreases by Hidden.')
  await expect(dialog).not.toContainText('$')
  await dialog.getByRole('button', { name: 'Close bulk correction' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('Edit attributes opens a Console sheet whose impact amounts read Hidden with balances hidden', async ({ page }) => {
  await openLedger(page)
  await layer(page).getByRole('checkbox', { name: 'Select Market grocer on 21 Nov' }).check()
  const opener = layer(page).getByRole('button', { name: 'Edit attributes (1)' })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Edit accounting & attributes for 1' })
  await expect(dialog).not.toContainText('Selected transactions')
  await dialog.getByRole('combobox', { name: 'Bulk transaction kind' }).selectOption('transfer')
  const impact = dialog.getByRole('region', { name: 'Impact preview' })
  await expect(impact).toContainText('Expense reporting decreases by $315.00.')
  for (const name of ['Bulk transaction kind', 'Bulk spending nature', 'Bulk recurring', 'Bulk subscription', 'Bulk reimbursable', 'Bulk tax-related']) {
    await expect(dialog.getByRole('combobox', { name })).toHaveClass(/console-control/)
  }
  for (const name of ['Apply to selection', 'Done', 'Close bulk attributes']) {
    await expect(dialog.getByRole('button', { name, exact: true })).toHaveClass(/console-button/)
  }
  await auditSheet(page, dialog, '[aria-labelledby="bulk-classification-title"]', 'console bulk attributes dialog')
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(impact).toContainText('Expense reporting decreases by Hidden.')
  await expect(dialog).not.toContainText('$')
  await dialog.getByRole('button', { name: 'Close bulk attributes' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('Review categories opens a Console setup sheet, and focus returns to the toolbar after it closes', async ({ page }) => {
  await openLedger(page)
  const trigger = layer(page).getByRole('button', { name: /^Review categories/ })
  await expect(trigger).toHaveClass(/console-button/)
  await trigger.click()
  const setup = page.getByRole('dialog', { name: 'Find suggestions worth a look' })
  await expect(setup).not.toContainText('Category review')
  await expect(setup.getByRole('radio', { name: /^Review unclassified/ })).toBeChecked()
  await expect(setup.getByText('1 candidate · 1 batch', { exact: true })).toBeVisible()
  await expect(setup.getByRole('combobox', { name: 'Choose a batch' })).toHaveClass(/console-control/)
  for (const name of ['Cancel', 'Close review setup']) await expect(setup.getByRole('button', { name, exact: true })).toHaveClass(/console-button/)
  await expect(setup.getByRole('button', { name: /^Preview suggestions/ })).toHaveClass(/console-button/)
  await auditSheet(page, setup, '[aria-labelledby="category-review-setup-title"]', 'console review setup')
  await setup.getByRole('button', { name: 'Close review setup' }).click()
  await expect(setup).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('Review selected opens a Console preview whose amounts read Hidden with balances hidden', async ({ page }) => {
  await openLedger(page)
  await layer(page).getByRole('checkbox', { name: 'Select Market grocer on 21 Nov' }).check()
  const opener = layer(page).getByRole('button', { name: 'Review selected (1)' })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Review with categorisation engine' })
  await expect(dialog.getByRole('button', { name: 'Apply accepted (1)' })).toHaveClass(/console-button/)
  await expect(dialog).toContainText('Selected transactions')
  const row = dialog.locator('article').filter({ hasText: 'Market grocer' })
  await expect(row.getByText('Current · AI', { exact: true })).toBeVisible()
  await expect(row.locator('[data-sign]')).toHaveText('−$315.00')
  const impact = dialog.getByRole('region', { name: 'Accepted impact' })
  await expect(impact).toContainText('Expense reporting decreases by $315.00.')
  await expect(dialog.getByRole('group', { name: 'Filter review results' }).getByRole('button', { pressed: true })).toHaveText('Suggested 1')
  await row.getByRole('button', { name: 'Change category' }).click()
  for (const name of ['Review category', 'Review subcategory']) await expect(row.getByRole('combobox', { name })).toHaveClass(/console-control/)
  await expect(row.getByRole('button', { name: 'Open Market grocer on 21 Nov in Ledger' })).toBeVisible()
  await auditSheet(page, dialog, '[aria-labelledby="categorization-review-title"]', 'console review preview')
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(row.locator('.tabular-nums, [data-sign]')).toHaveCount(0)
  await expect(row).toContainText('Hidden')
  await expect(impact).toContainText('Expense reporting decreases by Hidden.')
  await expect(dialog).not.toContainText('$')
  await dialog.getByRole('button', { name: 'Close preview' }).first().click()
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('Category rules and review policy opens a Console sheet, and focus returns to its button after it closes', async ({ page }) => {
  await openLedger(page)
  const opener = page.getByRole('button', { name: /^Category rules and review policy/ })
  await opener.click()
  const dialog = page.getByRole('dialog', { name: 'Category rules and review policy' })
  await expect(dialog).not.toContainText('Classification intelligence')
  await expect(dialog.getByRole('listitem')).toHaveText(['Market grocerGroceries · used 4 timesDelete rule'])
  await expect(dialog.getByText('1 rule', { exact: true })).toBeVisible()
  await expect(dialog.getByRole('combobox', { name: 'Minimum AI confidence' })).toHaveClass(/console-control/)
  await expect(dialog.getByRole('switch', { name: 'Review AI rows missing a subcategory' })).toHaveAttribute('data-control-variant', 'console')
  for (const name of ['Save review policy', 'Delete rule', 'Close category rules and review policy']) {
    await expect(dialog.getByRole('button', { name, exact: true })).toHaveClass(/console-button/)
  }
  await auditSheet(page, dialog, '[aria-labelledby="rule-manager-title"]', 'console rules dialog')
  await dialog.getByRole('button', { name: 'Close category rules and review policy' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('arrow keys, Home and End move between rows, and focus returns to the row after the drawer closes', async ({ page }) => {
  await openLedger(page)
  const buttons = list(page).locator('[data-ledger-edit]')
  await buttons.first().focus()
  await page.keyboard.press('ArrowDown')
  await expect(buttons.nth(1)).toBeFocused()
  await page.keyboard.press('End')
  await expect(buttons.last()).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(buttons.nth(7)).toBeFocused()
  await page.keyboard.press('Home')
  await expect(buttons.first()).toBeFocused()

  await grocer(page).focus()
  await page.keyboard.press('Enter')
  const drawer = page.getByRole('dialog', { name: 'Market grocer' })
  await expect(drawer).toBeVisible()
  await drawer.getByRole('button', { name: 'Close transaction detail' }).click()
  await expect(drawer).toHaveCount(0)
  await expect(grocer(page)).toBeFocused()
})

test('Tab reaches every control on the Ledger, with a selection and the pager showing', async ({ page, browserName }) => {
  await openLedger(page, { ledgerRows: 60 })
  await layer(page).getByRole('checkbox', { name: 'Select Market grocer on 21 Nov' }).check()
  await expect(layer(page).getByRole('button', { name: 'Clear all (1)' })).toBeVisible()
  const controls = await layer(page).evaluate(root => [...root.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href], [tabindex]')]
    .filter(node => !node.matches(':disabled, [tabindex="-1"]') && node.getClientRects().length > 0)
    .map((node, index) => {
      node.dataset.tabProbe = String(index)
      const label = node instanceof HTMLInputElement ? node.labels?.[0]?.getAttribute('aria-label') : null
      return node.getAttribute('aria-label') ?? label ?? node.textContent?.trim() ?? node.tagName
    }))
  expect(controls).toEqual(expect.arrayContaining(['Search ledger', 'Filter ledger by account', 'More viewsNone selected',
    'Select Market grocer on 21 Nov', 'Next', 'Clear all (1)']))
  // WebKit moves focus to buttons only with Option held, as Safari does.
  const key = browserName === 'webkit' ? 'Alt+Tab' : 'Tab'
  await page.locator('body').focus()
  const reached = new Set<string>()
  for (let press = 0; press < controls.length + 40 && reached.size < controls.length; press++) {
    await page.keyboard.press(key)
    const probe = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.tabProbe)
    if (probe !== undefined) reached.add(probe)
  }
  expect(controls.filter((_, index) => !reached.has(String(index)))).toEqual([])
})

test('view pills show their counts, and More views opens a menu that names the chosen view', async ({ page }) => {
  await openLedger(page)
  const views = layer(page).getByRole('group', { name: 'Transaction views' })
  // The counts are whole-ledger, so All carries none: it would disagree with a filtered list.
  await expect(views.getByRole('button')).toHaveText(['All', 'Needs attention 3', 'Never categorised 1', 'All uncategorised 2'])
  await expect(views.getByRole('button', { pressed: true })).toHaveText('All')

  const more = layer(page).getByRole('button', { name: /^More views/ })
  await expect(more).toHaveText('More viewsNone selected')
  await more.click()
  const menu = page.getByRole('dialog', { name: 'More transaction views' })
  await expect(menu.getByRole('button')).toHaveText(['Needs review', 'Missing subcategory', 'AI', 'Bank', 'Manual',
    'Recurring', 'Subscriptions', 'Reimbursable', 'Tax-related'])
  await menu.getByRole('button', { name: 'Needs review' }).click()
  await expect(menu).toHaveCount(0)
  await expect(more).toBeFocused()
  await expect(more).toHaveText('More viewsNeeds review')
  await expect(views.getByRole('button', { pressed: true })).toHaveCount(0)
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toContainText('Contract work')

  await more.press('Enter')
  await expect(menu.getByRole('button', { name: 'Needs review' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(more).toBeFocused()
  await views.getByRole('button', { name: /^Never categorised/ }).click()
  await expect(more).toHaveText('More viewsNone selected')
  await expect(rows(page)).toHaveCount(1)
})

test('Needs attention clears filters with a plain text line that restores them', async ({ page }) => {
  await openLedger(page)
  const search = layer(page).getByRole('textbox', { name: 'Search ledger' })
  await search.fill('grocer')
  await expect(rows(page)).toHaveCount(2)
  await layer(page).getByRole('group', { name: 'Transaction views' }).getByRole('button', { name: /^Needs attention/ }).click()
  await expect(search).toHaveValue('')
  const notice = layer(page).locator('.console-ledger-notice').filter({ hasText: 'previous filters were cleared' })
  await expect(notice).toHaveText(/^To show all transactions needing attention, previous filters were cleared\. Your selection is unchanged\./)
  await expect(notice).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(notice).toHaveCSS('text-transform', 'none')
  await expect(layer(page).getByRole('status').filter({ hasText: 'Flagged for review or missing a category.' })).toBeVisible()
  await notice.getByRole('button', { name: 'Restore previous filters' }).click()
  await expect(search).toHaveValue('grocer')
  await expect(rows(page)).toHaveCount(2)
  await expect(notice).toHaveCount(0)
})

test('search keeps focus while typing, and the selects narrow the rows', async ({ page }) => {
  await openLedger(page)
  const search = layer(page).getByRole('textbox', { name: 'Search ledger' })
  await expect(search).toHaveAttribute('data-control-variant', 'console')
  await expect(layer(page).locator('.console-ledger-search svg')).toBeVisible()
  await search.click()
  await page.keyboard.type('rent', { delay: 60 })
  await expect(search).toBeFocused()
  await expect(search).toHaveValue('rent')
  await expect(rows(page)).toHaveCount(2)
  await search.clear()

  const account = layer(page).getByRole('combobox', { name: 'Filter ledger by account' })
  const category = layer(page).getByRole('combobox', { name: 'Filter ledger by category' })
  const kind = layer(page).getByRole('combobox', { name: 'Filter ledger by transaction kind' })
  for (const select of [account, category, kind]) await expect(select).toHaveClass(/console-control/)
  await account.selectOption({ label: 'Investments' })
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toContainText('Platform fee')
  await account.selectOption('')
  await category.selectOption('Transport')
  await expect(rows(page)).toHaveCount(1)
  await expect(rows(page)).toContainText('Transit')
})

test('a Spending hand-off shows its scope as a plain text line with a Clear link', async ({ page }) => {
  await signInForConsole(page, true, undefined, workflowReplies().reply, 'fresh')
  await page.goto(new URL('/expenses', dashboard).href)
  await page.getByRole('button', { name: 'View these in the ledger →' }).click()
  await expect(page).toHaveURL(/\/ledger$/)
  const scope = layer(page).locator('.console-ledger-scope')
  await expect(scope.locator('p')).toHaveText('Spending · 1 Nov – 22 Nov · 3 accounts')
  await expect(scope).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
  await expect(scope).toHaveCSS('border-top-width', '0px')
  await expect(layer(page).getByRole('combobox', { name: 'Filter ledger by transaction kind' })).toHaveValue('expense')
  await scope.getByRole('button', { name: 'Clear spending scope' }).click()
  await expect(scope).toHaveCount(0)
  await expect(layer(page).getByRole('combobox', { name: 'Filter ledger by transaction kind' })).toHaveValue('')
  await expect(rows(page)).toHaveCount(9)
})

test('the pager moves 50 rows at a time and names the page from the matching count', async ({ page }) => {
  await openLedger(page, { ledgerRows: 60 })
  const pager = layer(page).locator('.console-list-pager')
  const next = pager.getByRole('button', { name: 'Next' })
  const previous = pager.getByRole('button', { name: 'Previous' })
  await expect(rows(page)).toHaveCount(50)
  await expect(pager).toContainText('Page 1 of 2')
  await expect(layer(page).locator('.console-ledger-status')).toContainText('69 transactions')
  await expect(previous).toBeDisabled()
  for (const button of [previous, next]) await expect(button).toHaveAttribute('data-control-variant', 'console')
  await next.focus()
  await page.keyboard.press('Enter')
  await expect(pager).toContainText('Page 2 of 2')
  await expect(rows(page)).toHaveCount(19)
  await expect(rows(page).last()).toContainText('Corner bakery 60')
  await expect(next).toBeDisabled()
  await previous.focus()
  await page.keyboard.press('Enter')
  await expect(pager).toContainText('Page 1 of 2')
  await expect(rows(page)).toHaveCount(50)
  await expect(rows(page).first()).toContainText('Market grocer')
})

test('the selection bar counts the selection against the page and names the 500-row limit in plain text', async ({ page }) => {
  await openLedger(page, { ledgerRows: 60 })
  const status = layer(page).locator('.console-ledger-status')
  const limit = status.getByText('Bulk limit: 500 rows per correction.')
  await expect(limit).toBeVisible()
  await expect(limit).toHaveCSS('text-transform', 'none')
  await expect(status).toHaveCSS('text-transform', 'none')
  await expect(status).toHaveCSS('letter-spacing', 'normal')

  await layer(page).getByRole('checkbox', { name: 'Select Market grocer on 21 Nov' }).check()
  await expect(layer(page).getByRole('status').filter({ hasText: 'selected' })).toHaveText('1 selected · 1 on this page · 0 elsewhere')
  for (const name of ['Correct categories (1)', 'Review selected (1)', 'Edit attributes (1)', 'Clear all (1)']) {
    await expect(layer(page).getByRole('button', { name, exact: true })).toHaveAttribute('data-control-variant', 'console')
  }
  await layer(page).getByRole('button', { name: 'Select page (50)' }).click()
  await expect(layer(page).getByRole('status').filter({ hasText: 'selected' })).toHaveText('50 selected · 50 on this page · 0 elsewhere')
  await expect(layer(page).getByRole('button', { name: 'Clear page (50)' })).toBeVisible()
  await layer(page).locator('.console-list-pager').getByRole('button', { name: 'Next' }).click()
  await expect(layer(page).getByRole('status').filter({ hasText: 'selected' })).toHaveText('50 selected · 0 on this page · 50 elsewhere')
  await layer(page).getByRole('button', { name: 'Select all matching (69)' }).click()
  await expect(layer(page).getByRole('button', { name: 'All matching selected (69)' })).toBeDisabled()
  await expect(layer(page).getByRole('status').filter({ hasText: 'selected' })).toHaveText('69 selected · 19 on this page · 50 elsewhere')
  await layer(page).getByRole('button', { name: 'Clear all (69)' }).click()
  await expect(layer(page).getByRole('status').filter({ hasText: 'selected' })).toHaveCount(0)
  await expect(layer(page).getByRole('button', { name: /^Correct categories/ })).toHaveCount(0)
})

test('the Ledger passes the leftover audit and axe with a selection, and the audit with balances hidden', async ({ page }) => {
  await openLedger(page, { ledgerRows: 60 })
  await layer(page).getByRole('checkbox', { name: 'Select Market grocer on 21 Nov' }).check()
  await expect(layer(page).getByRole('button', { name: 'Clear all (1)' })).toBeVisible()
  await auditConsoleChrome(layer(page), 'console ledger with a selection')
  await expect.poll(() => layer(page).locator('.console-workflow-hub, .workflow-surface').evaluateAll(nodes =>
    nodes.every(node => Number(getComputedStyle(node).opacity) >= 0.999))).toBe(true)
  const results = await new AxeBuilder({ page }).include('.console-route-layer:not([inert])')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([])
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await auditConsoleChrome(layer(page), 'console ledger with balances hidden')
})
