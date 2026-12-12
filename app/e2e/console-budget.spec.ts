import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { auditConsoleChrome } from './fixtures/console-leftovers'
import { dashboard, signInForConsole } from './fixtures/console-review'
import { budgetLimitFixtures, withBudgetLimits, workflowReplies } from './fixtures/console-workflow-replies'

// The fictional fixture: a November plan on 22 November, with one account behind, with $950.00 for everyday spending,
// $372.20 spent and $577.80 left, and $3,550.00 of $4,500.00 expected pay not planned yet.
async function openBudget(page: Page, reply = workflowReplies().reply) {
  await signInForConsole(page, true, undefined, reply, 'fresh')
  await page.goto(new URL('/budget', dashboard).href)
  await expect(hero(page).locator('.console-hero-amount')).toContainText('$578')
}

const layer = (page: Page) => page.locator('.console-route-layer:not([inert])')
const hero = (page: Page) => layer(page).locator('.console-expanded-hero')

async function checkAxe(page: Page) {
  await expect(layer(page)).toHaveCSS('opacity', '1')
  const results = await new AxeBuilder({ page }).include('.console-route-layer:not([inert])')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([])
}

test('Budget opens as a Console hub with the hero, the period and Back to Home', async ({ page }) => {
  await openBudget(page)
  await expect(layer(page).getByRole('heading', { name: 'Budget', level: 1 })).toBeVisible()
  // The fixture's account is behind, so the balance names that and the strip says "Recorded so far".
  await expect(hero(page).locator('.console-hero-label')).toHaveText('Left for everyday spending, before missing activity')
  await expect(hero(page).locator('.console-hero-amount .sr-only')).toHaveText('$577.80')
  await expect(hero(page).locator('.console-period')).toHaveText('November 2026 · 8 days left after today')
  // $577.80 over the 8 days after today is $72.225 a day, rounded down to a whole cent.
  await expect(hero(page).locator('.console-figures')).toHaveText(['Recorded so far', '$372.20', 'Daily allowance', '$72.22', 'per day for the rest of the period'].join(''))
  await expect.poll(() => layer(page).locator('.console-designed-scroll').evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
  await auditConsoleChrome(layer(page), 'budget')
  await checkAxe(page)
  await layer(page).getByRole('button', { name: 'Back to Home' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('toolbar', { name: 'Money sections' }).getByRole('button', { name: 'Budget', exact: true }))
    .toHaveAttribute('aria-pressed', 'true')
})

test('The used ring matches Overview and hides its progress with balances', async ({ page }) => {
  await openBudget(page)
  // $372.20 of $950.00 is 39.2%, rounded the way Overview rounds Everyday budget used.
  const ring = hero(page).locator('.console-orb')
  await expect(ring.locator('.console-orb-stat')).toHaveText('39%plan used')
  await expect(ring.locator('figcaption')).toHaveText('Everyday plan used, $372.20 of $950.00: 39%')
  await expect(ring.locator('.console-orb-progress')).toHaveAttribute('stroke-dasharray', '39 100')

  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(ring.locator('figcaption')).toHaveText('Progress hidden')
  await expect(ring.locator('.console-orb-progress, .console-orb-stat')).toHaveCount(0)
  await expect(hero(page).locator('.console-hero-amount')).toHaveText('Hidden')
  await expect(hero(page).locator('.console-figures dd:not(.console-figure-note)')).toHaveText(['Hidden', 'Hidden'])
  await expect(hero(page)).not.toContainText('$')
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))

  // Overview reads the Budget already loaded in this tab.
  await page.evaluate(url => { history.pushState(null, '', url); dispatchEvent(new PopStateEvent('popstate')) },
    new URL('/dashboard?hub=overview', dashboard).href)
  await expect(layer(page).locator('dt', { hasText: 'Everyday budget used' }).locator('+ dd')).toHaveText('39%')
})

test('Category rows share Home’s percent and open the same Budget tasks', async ({ page }) => {
  await openBudget(page, withBudgetLimits(workflowReplies().reply, budgetLimitFixtures))
  const module = layer(page).getByRole('region', { name: 'Categories' })
  const rows = module.getByRole('list', { name: 'Everyday spending by category' }).getByRole('listitem')
  await expect(rows).toHaveCount(6)
  await expect(rows.nth(0)).toHaveText('Groceries$555.50 of $800.00 · 69%$244.50left')
  // Dining out is over: the meter is full and the figure says how far over.
  await expect(rows.nth(1)).toHaveText('Dining out$312.40 of $300.00 · 100%$12.40over plan')
  await expect(rows.nth(5)).toContainText('Other everyday spending')
  expect(await rows.nth(0).locator('[data-meter="card"] > i').evaluate(node => node.style.inlineSize)).toBe('69%')

  await module.getByRole('button', { name: 'Move an allowance' }).click()
  const panel = page.getByRole('dialog', { name: /Move/ })
  await expect(panel).toBeVisible()
  await panel.getByRole('button', { name: /^Close/ }).first().click()
  await expect(panel).toHaveCount(0)

  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(module).not.toContainText('$')
  await expect(module.locator('[data-meter]')).toHaveCount(0)
  await expect(rows.nth(0)).toHaveText('GroceriesHiddenleft')
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))

  await layer(page).getByRole('button', { name: 'Back to Home' }).click()
  const cards = page.locator('.console-home').getByRole('group', { name: 'Budget category cards' }).getByRole('button')
  await expect(cards.nth(0)).toContainText('of $800.00 · 69%')
})
