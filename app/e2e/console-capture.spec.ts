import { expect, test, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { planReplies } from './fixtures/console-plan'
import { recurringReply } from './fixtures/console-recurring'
import { dashboard, signInForConsole } from './fixtures/console-review'
import { workflowReplies } from './fixtures/console-workflow-replies'

const captureDir = process.env.CONSOLE_CAPTURE_DIR
test.skip(!captureDir, 'Set CONSOLE_CAPTURE_DIR to capture Console routes.')
type Route = { path: string; ready: string; tab?: string }
const routes = {
  home: { path: '/dashboard', ready: '.console-home .console-section' },
  overview: { path: '/dashboard?hub=overview', ready: '.console-overview .console-row' },
  accounts: { path: '/accounts', ready: '.console-module' },
  income: { path: '/income', ready: '.console-module' },
  expenses: { path: '/expenses', ready: '.console-spending .console-module' },
  recurring: { path: '/expenses', ready: '.console-recurring .console-module', tab: 'Recurring' },
  budget: { path: '/budget', ready: '.budget-workspace' },
  goals: { path: '/goals', ready: '.console-plan .console-module' },
  bills: { path: '/bills', ready: '.console-plan .console-module' },
  ledger: { path: '/ledger', ready: '.console-ledger-table' },
  ingestion: { path: '/ingestion', ready: '.console-ingestion-steps' },
  transfers: { path: '/transfers', ready: '.console-module' },
  settings: { path: '/settings', ready: '.console-module' },
} satisfies Record<string, Route>
const routeRegions: Partial<Record<keyof typeof routes, Record<string, string>>> = {
  accounts: { modules: '.console-analysis-modules' },
  income: { analysis: '.console-income-primary', detail: '.console-income-secondary' },
  overview: { spending: '.console-overview-spending', 'activity-holdings': '.console-overview-secondary' },
  expenses: { analysis: '.console-spending-primary', detail: '.console-spending-secondary' },
  recurring: { detail: '.console-recurring .console-spending-secondary' },
  goals: { modules: '.console-plan .console-module-grid', detail: '.console-plan .console-module-companions' },
  bills: { modules: '.console-plan .console-module-grid', detail: '.console-plan .console-module-companions' },
}
const widths = [320, 390, 768, 1024, 1440] as const
const height = 900
const layer = (page: Page) => page.locator('.console-route-layer:not([inert])')

async function open(page: Page, { path, ready, tab }: Route, keepDocument = false) {
  const url = new URL(path, dashboard).href
  if (keepDocument) {
    await page.evaluate(destination => {
      history.pushState(null, '', destination)
      dispatchEvent(new PopStateEvent('popstate'))
    }, url)
  } else {
    await page.goto(url)
  }
  await expect(page).toHaveURL(url)
  if (tab) await layer(page).getByRole('tab', { name: tab }).click()
  await expect(layer(page).locator(ready).first()).toBeVisible()
  await expect(page.getByText('Session secured', { exact: true })).toHaveCount(0)
}

async function settle(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(document.getAnimations()
      .filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity)
      .map(animation => animation.finished.catch(() => undefined)))
  })
}

async function capture(page: Page, directory: string, name: string, options: { selector?: string; keepPointer?: boolean } = {}) {
  if (options.selector) {
    const target = layer(page).locator(options.selector)
    await expect(target).toBeVisible()
    await target.evaluate(node => {
      node.scrollIntoView({ block: 'start', behavior: 'instant' })
      if (node.matches('.console-overview-spending')) node.closest('.console-designed-scroll')?.scrollBy(0, -16)
    })
  }
  if (!options.keepPointer) await page.mouse.move(0, height - 1)
  await settle(page)
  const overflow = await layer(page).evaluate(node => [
    document.documentElement, ...node.querySelectorAll('.console-designed-scroll, .console-hub-scroll, .console-home'),
  ].some(container => container.scrollWidth > container.clientWidth + 1))
  expect(overflow, name + ' scrolls horizontally').toBe(false)
  await page.screenshot({ path: resolve(directory, name + '.jpg'), quality: 85, animations: 'disabled' })
}

async function captureChartStates(page: Page, directory: string) {
  await open(page, routes.overview)
  const overview = layer(page)
  const chart = overview.getByRole('slider', { name: 'Net worth by month' })
  const box = await chart.boundingBox()
  if (!box) throw new Error('Overview chart did not render')
  await page.mouse.move(box.x + box.width * .47, box.y + box.height / 2)
  await expect(chart).toHaveAttribute('aria-valuetext', /^July 2026:/)
  await capture(page, directory, '1440-scrub', { keepPointer: true })

  await overview.getByRole('button', { name: 'Bar', exact: true }).click()
  await overview.getByRole('button', { name: '6M', exact: true }).click()
  await overview.getByRole('list', { name: 'Asset groups' }).getByRole('button', { name: /^Savings/ }).hover()
  await capture(page, directory, '1440-bar-6m-ring-hover', { keepPointer: true })
}

const selectedRoutes = (process.env.CONSOLE_CAPTURE_ROUTE || 'overview').split(',')
const requestedRegion = process.env.CONSOLE_CAPTURE_REGION

for (const name of selectedRoutes) {
  test('capture Console ' + name, async ({ page }) => {
    test.setTimeout(180_000)
    if (!Object.hasOwn(routes, name)) throw new Error('Unknown Console capture route: ' + name)
    const route = routes[name as keyof typeof routes]
    const regions: Record<string, string> = routeRegions[name as keyof typeof routes] ?? {}
    if (requestedRegion && requestedRegion !== 'top' && !Object.hasOwn(regions, requestedRegion)) {
      throw new Error('Unknown region for ' + name + ': ' + requestedRegion)
    }
    const directory = resolve(captureDir!, name)
    await mkdir(directory, { recursive: true })
    await page.addInitScript(() => {
      const key = 'halcyon-console-preferences'
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ effectsTier: 'full' }))
    })
    const workflow = workflowReplies()
    await signInForConsole(page, true, undefined, name === 'recurring'
      ? (resource, request, body) => recurringReply(resource, request, body) ?? workflow.reply(resource, request, body)
      : name === 'goals' || name === 'bills' ? planReplies({ goals: true, bills: true }).reply : workflow.reply, 'fresh')
    for (const width of widths) {
      await page.setViewportSize({ width, height })
      await open(page, route)
      if (!requestedRegion || requestedRegion === 'top') await capture(page, directory, width + '-top')
      for (const [region, selector] of Object.entries(regions)) {
        if (!requestedRegion || requestedRegion === region) await capture(page, directory, width + '-' + region, { selector })
      }
    }
    if (name === 'overview' && !requestedRegion) await captureChartStates(page, directory)

    await open(page, routes.settings)
    const redact = layer(page).getByRole('switch', { name: 'Redact balances' })
    await redact.click()
    await expect(redact).toBeChecked()
    if (name !== 'settings') await open(page, route, true)
    if (name === 'overview') {
      const overview = layer(page)
      await expect(overview.getByText('Net worth values are hidden.')).toBeVisible()
      await expect(overview).not.toContainText(/\$[\d,]+/)
      await expect(overview.locator('.console-plot-scrubber, .console-chart-values, .console-ring svg, .console-meter')).toHaveCount(0)
    }
    if (name === 'expenses') {
      const spending = layer(page)
      await expect(spending.getByText('Chart values are hidden.')).toBeVisible()
      await expect(spending).not.toContainText(/\$[\d,]+/)
      await expect(spending.locator('.console-plot-scrubber, .console-chart-values, .console-meter, .console-spending-column')).toHaveCount(0)
    }
    if (name === 'income') {
      const income = layer(page)
      await expect(income.getByText('Chart values are hidden.')).toBeVisible()
      await expect(income.getByText('Category amounts are hidden.')).toBeVisible()
      await expect(income).not.toContainText(/\$[\d,]+/)
      await expect(income.locator('.console-plot-scrubber, .console-chart-values, .console-meter')).toHaveCount(0)
    }
    if (name === 'recurring') {
      const recurring = layer(page)
      await expect(recurring.getByText('Chart values are hidden.')).toBeVisible()
      await expect(recurring).not.toContainText(/\$[\d,]+/)
      await expect(recurring.locator('.console-recurring-months, .console-recurring-spark, .console-chart-values')).toHaveCount(0)
    }
    if (name === 'accounts') {
      const accounts = layer(page)
      await expect(accounts.locator('.console-expanded-hero .console-hero-amount')).toHaveText('Hidden')
      await expect(accounts.getByText('Chart values are hidden.').first()).toBeVisible()
      await expect(accounts).not.toContainText(/\$[\d,]+/)
      await expect(accounts.locator('.console-plot-scrubber, .console-chart-values, .console-meter, .console-flow-bars')).toHaveCount(0)
    }
    if (name === 'goals' || name === 'bills') {
      const plan = layer(page)
      await expect(plan.locator('.console-figures')).toContainText('Hidden')
      await expect(plan).not.toContainText(/\$[\d,]+/)
      await expect(plan.locator('[data-meter], .console-orb-stat')).toHaveCount(0)
    }
    const selector = requestedRegion ? regions[requestedRegion] : undefined
    await capture(page, directory, selector ? `1440-${requestedRegion}-redacted` : '1440-redacted', { selector })
    if (['overview', 'accounts', 'income', 'expenses', 'recurring', 'goals', 'bills'].includes(name) && !requestedRegion) {
      await page.setViewportSize({ width: 390, height })
      await capture(page, directory, '390-redacted')
    }
  })
}
