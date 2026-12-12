import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { auditConsoleChrome } from './fixtures/console-leftovers'
import { dashboard, signInForConsole } from './fixtures/console-review'
import { workflowReplies } from './fixtures/console-workflow-replies'

// The fictional fixture: a November plan on 22 November with $950.00 for everyday spending,
// $372.20 spent and $577.80 left, and $3,550.00 of $4,500.00 expected pay not planned yet.
async function openBudget(page: Page, options?: Parameters<typeof workflowReplies>[0]) {
  const data = workflowReplies(options)
  await signInForConsole(page, true, undefined, data.reply, 'fresh')
  await page.goto(new URL('/budget', dashboard).href)
  await expect(hero(page).locator('.console-hero-amount')).toContainText('$578')
  return data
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
  await expect(hero(page).locator('.console-hero-label')).toHaveText('Left for everyday spending')
  await expect(hero(page).locator('.console-hero-amount .sr-only')).toHaveText('$577.80')
  await expect(hero(page).locator('.console-period')).toHaveText('November 2026 · 8 days left after today')
  await expect.poll(() => layer(page).locator('.console-designed-scroll').evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
  await auditConsoleChrome(layer(page), 'budget')
  await checkAxe(page)
  await layer(page).getByRole('button', { name: 'Back to Home' }).click()
  await expect(page).toHaveURL(/\/dashboard$/)
  await expect(page.getByRole('toolbar', { name: 'Money sections' }).getByRole('button', { name: 'Budget', exact: true }))
    .toHaveAttribute('aria-pressed', 'true')
})
