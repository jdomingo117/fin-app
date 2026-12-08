import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { auditConsoleChrome } from './fixtures/console-leftovers'
import { recurringReply } from './fixtures/console-recurring'
import { dashboard, signInForConsole } from './fixtures/console-review'

const hub = (page: Page) => page.locator('.console-route-layer:not([inert]) .console-designed-scroll')
const region = (page: Page, name: string) => hub(page).getByRole('region', { name })

async function openRecurring(page: Page, redacted = false) {
  await signInForConsole(page, true, undefined, recurringReply)
  await page.getByRole('button', { name: 'Console', exact: true }).click()
  await page.goto(new URL('/settings', dashboard).href)
  if (redacted) {
    const redact = page.getByRole('switch', { name: 'Redact balances' })
    await redact.click()
    await expect(redact).toBeChecked()
  }
  await page.evaluate(() => { history.pushState(null, '', '/expenses'); dispatchEvent(new PopStateEvent('popstate')) })
  await hub(page).getByRole('tab', { name: 'Recurring' }).click()
  await expect(region(page, 'Recurring charges')).toBeVisible()
}

test('Recurring shows the monthly commitment, what is due and what was paid', async ({ page }) => {
  await openRecurring(page)
  await expect(hub(page).locator('.console-expanded-hero .console-hero-amount .sr-only')).toHaveText('$2,089.16')
  const strip = hub(page).locator('.console-figures')
  await expect(strip).toContainText('Due in the next 30 days$2,101.49')
  await expect(strip).toContainText('Subscriptions1')
  await expect(strip).toContainText('Paid in this range$2,064.49')

  const notice = hub(page).getByRole('note')
  await expect(notice).toContainText('Streamly went up $2.00 a charge')
  await expect(notice).toContainText('$16.99 to $18.99 since 14 Sep, about $24 more a year · Everyday')

  const next = region(page, 'Next 30 days')
  await expect(next).toContainText('9 charges · $2,101.49')
  const track = next.getByRole('slider')
  await expect(track).toHaveAttribute('aria-valuetext', 'Monday 23 Nov: Peak Fitness, $18.50')
  await track.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(track).toHaveAttribute('aria-valuetext', 'Tuesday 1 Dec: Harbour Lettings, $1,850.00')
  await expect(next.locator('.console-recurring-readout')).toContainText('Monthly · Everyday · Housing')

  const months = region(page, 'Recurring spend by month').getByRole('slider')
  await expect(months).toHaveAttribute('aria-valuetext', /^November so far: \$2,064\.49/)
  await months.focus()
  await page.keyboard.press('Home')
  await expect(months).toHaveAttribute('aria-valuetext', /^June: /)

  const charges = region(page, 'Recurring charges')
  await expect(charges.getByRole('button', { name: /^Manage / })).toHaveCount(5)
  await expect(charges.getByRole('button', { name: 'Manage Streamly' })).toContainText('+$2.00 since 14 Sep')
  // Keyboard activation, so the hero compacting after the scroll can't move the pill under the pointer.
  await charges.getByRole('group', { name: 'Show' }).getByRole('button', { name: 'Subscriptions' }).press('Enter')
  await expect(charges.getByRole('button', { name: /^Manage / })).toHaveCount(1)
  await expect(charges).toContainText('1 active charge found from your history · $18.99 a month')

  const review = region(page, 'Not in your totals')
  await expect(review).toContainText('Old Phone Co')
  await expect(review).toContainText('Stopped charging · last 10 Jun')
  await expect(review).toContainText('Cloud Notes')
  await expect(review).toContainText('Stopped tracking · open to resume')
  await expect(review).toContainText('Domain Renewals')
  await expect(review).toContainText('Possibly annual')
})

test('Managing a recurring charge opens the existing form and returns focus', async ({ page }) => {
  await openRecurring(page)
  const review = hub(page).getByRole('note').getByRole('button', { name: 'Review Streamly' })
  await review.click()
  const dialog = page.getByRole('dialog', { name: 'Streamly' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(review).toBeFocused()

  const resume = region(page, 'Not in your totals').getByRole('button', { name: 'Manage Cloud Notes' })
  await resume.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Cloud Notes' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(resume).toBeFocused()
})

test('The account menu narrows Recurring to the chosen accounts', async ({ page }) => {
  await openRecurring(page)
  await hub(page).getByRole('button', { name: /^Accounts/ }).click()
  const menu = page.getByRole('dialog', { name: 'Accounts' })
  await menu.getByRole('button', { name: 'Cash and credit accounts', exact: true }).click()
  await menu.getByRole('checkbox', { name: /High-interest savings/ }).uncheck()
  await page.keyboard.press('Escape')
  await expect(region(page, 'Not in your totals')).not.toContainText('Cloud Notes')
  await expect(hub(page).locator('.console-expanded-hero .console-hero-amount .sr-only')).toHaveText('$2,089.16')
  await expect(hub(page).getByRole('button', { name: 'Reset filters' })).toBeVisible()
})

test('Recurring hides every amount, dot size and bar when balances are redacted', async ({ page }) => {
  await openRecurring(page, true)
  await expect(hub(page)).not.toContainText(/\$[\d,]+/)
  await expect(region(page, 'Recurring spend by month')).toContainText('Chart values are hidden.')
  await expect(hub(page).locator('.console-recurring-months, .console-recurring-spark, .console-chart-values')).toHaveCount(0)
  const sizes = await region(page, 'Next 30 days').locator('.console-recurring-track > i')
    .evaluateAll(dots => [...new Set(dots.map(dot => dot.getBoundingClientRect().width))])
  expect(sizes).toEqual([18])
  await expect(hub(page).getByRole('note')).toContainText('Streamly’s price went up')
  await expect(region(page, 'Recurring charges').getByRole('button', { name: 'Manage Streamly' })).toContainText('Price changed')
})

test('Recurring passes the rendered audit and axe in both hero states', async ({ page }) => {
  await openRecurring(page)
  const surface = hub(page)
  await auditConsoleChrome(surface, `Recurring ${await surface.getAttribute('data-hero-state')}`)
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect.soft(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) }))).toEqual([])
  await surface.evaluate(node => node.scrollTo(0, 900))
  await expect(surface).toHaveAttribute('data-hero-state', 'compact')
  await auditConsoleChrome(surface, `Recurring ${await surface.getAttribute('data-hero-state')}`)
})

test('Bills and Recurring report the same monthly commitment', async ({ page }) => {
  await openRecurring(page)
  await expect(hub(page).locator('.console-expanded-hero .console-hero-amount .sr-only')).toHaveText('$2,089.16')
  await page.evaluate(() => { history.pushState(null, '', '/bills'); dispatchEvent(new PopStateEvent('popstate')) })
  await expect(hub(page).locator('.console-figures')).toContainText('Monthly commitment$2,089.16')
})
