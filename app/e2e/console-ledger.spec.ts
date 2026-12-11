import { expect, test, type Page } from '@playwright/test'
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
  await expect(drawer).toContainText('Hidden')
  await expect(drawer).not.toContainText('$')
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

test('view pills show their counts, and More views opens a menu that names the chosen view', async ({ page }) => {
  await openLedger(page)
  const views = layer(page).getByRole('group', { name: 'Transaction views' })
  await expect(views.getByRole('button')).toHaveText(['All 9', 'Needs attention 3', 'Never categorised 1', 'All uncategorised 2'])
  await expect(views.getByRole('button', { pressed: true })).toHaveText('All 9')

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
