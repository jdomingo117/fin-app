import { expect, test, type Locator, type Page } from '@playwright/test'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { planReplies } from './fixtures/console-plan'
import { recurringReply } from './fixtures/console-recurring'
import { dashboard, signInForConsole } from './fixtures/console-review'
import { budgetLimitFixtures, withBudgetForecast, withBudgetItems, withBudgetLimits, workflowReplies } from './fixtures/console-workflow-replies'

const captureDir = process.env.CONSOLE_CAPTURE_DIR
test.skip(!captureDir, 'Set CONSOLE_CAPTURE_DIR to capture Console routes.')
type Route = { path: string; ready: string; tab?: string }
const routes = {
  home: { path: '/dashboard', ready: '.console-home .console-section' },
  overview: { path: '/dashboard?hub=overview', ready: '.console-overview .console-row' },
  accounts: { path: '/accounts', ready: '.console-module' },
  income: { path: '/income', ready: '.console-module' },
  projections: { path: '/income', ready: '.console-income-projections :is(#goal-assumptions-heading, [aria-label="Strategic projections"])', tab: 'Strategic projections' },
  expenses: { path: '/expenses', ready: '.console-spending .console-module' },
  recurring: { path: '/expenses', ready: '.console-recurring .console-module', tab: 'Recurring' },
  budget: { path: '/budget', ready: '.console-budget-workspace .console-module' },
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
  ledger: { rows: '.console-ledger-selection' },
  budget: { attention: '[aria-label="Needs attention"]', categories: '[aria-label="Categories"]', income: '[aria-label="Income & allocations"]',
    bills: '[aria-label="Bills & commitments"]', goals: '[aria-label="Savings goals"]' },
}
// Regions that open a sheet over the route instead of scrolling to a module.
const sheetRegions: Partial<Record<keyof typeof routes, string[]>> = {
  home: ['cards'],
  ledger: ['detail', 'dialogs'],
  budget: ['workflows'],
  ingestion: ['staged'],
  transfers: ['expanded'],
  settings: ['centre'],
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
      const scroller = node.closest('.console-designed-scroll')
      if (node.matches('.console-overview-spending')) scroller?.scrollBy(0, -16)
      const dock = scroller?.matches('[data-section="budget"]') ? scroller.querySelector('.console-hub-dock') : null
      if (dock) {
        const overlap = dock.getBoundingClientRect().bottom + 12 - node.getBoundingClientRect().top
        if (overlap > 0) scroller?.scrollBy({ top: -overlap, behavior: 'instant' })
      }
    })
  }
  if (!options.keepPointer) await page.mouse.move(0, height - 1)
  await settle(page)
  const overflow = await layer(page).evaluate(node => [
    document.documentElement, ...node.querySelectorAll('.console-designed-scroll, .console-hub-scroll, .console-home, .console-budget-workspace'),
    ...document.querySelectorAll('[aria-modal="true"]'),
  ].some(container => container.scrollWidth > container.clientWidth + 1))
  expect(overflow, name + ' scrolls horizontally').toBe(false)
  await page.screenshot({ path: resolve(directory, name + '.jpg'), quality: 85, animations: 'disabled' })
}

async function captureBudgetWorkflows(page: Page, directory: string, width: number) {
  const budget = layer(page)
  const views = budget.getByRole('group', { name: 'Budget views' })
  await views.getByRole('button', { name: 'My plan' }).click()
  await capture(page, directory, width + '-my-plan', { selector: '[aria-label="Your allowances"]' })
  await views.getByRole('button', { name: 'Look back' }).click()
  await expect(budget.locator('[data-months-line]').first()).toBeVisible()
  await capture(page, directory, width + '-look-back', { selector: '[aria-label="Month by month"]' })
  const settings = budget.getByRole('button', { name: 'Accounts & settings' })
  await captureSheet(page, directory, width + '-settings', settings, page.getByRole('dialog', { name: 'Budget settings' }), 'Close')
  await settings.click()
  await page.getByRole('button', { name: 'Change budget frequency' }).click()
  const frequency = page.getByRole('dialog', { name: 'Budget frequency' })
  await expect(frequency.getByRole('form', { name: 'Change frequency preview' })).toBeVisible()
  await capture(page, directory, width + '-frequency')
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(frequency).not.toContainText(/[$]\d/)
  await capture(page, directory, width + '-frequency-hidden')
  await frequency.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(frequency).toHaveCount(0)
  await views.getByRole('button', { name: 'My plan' }).click()
  const allowances = budget.getByRole('region', { name: 'Your allowances' })
  await expect(allowances).not.toContainText(/[$]\d/)
  await expect(allowances.locator('[data-meter]')).toHaveCount(0)
  await capture(page, directory, width + '-my-plan-hidden', { selector: '[aria-label="Your allowances"]' })
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))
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

const ledgerRow = (page: Page) => layer(page).getByRole('button', { name: /Market grocer.*21 Nov/ })

/** Opens a Ledger sheet, waits for it to finish sliding in, captures it and closes it with its close button. */
async function captureSheet(page: Page, directory: string, name: string, opener: Locator, dialog: Locator, close: string,
  prepare?: () => Promise<unknown>) {
  await opener.click()
  await expect(dialog).toBeVisible()
  await expect.poll(() => dialog.evaluate(node => getComputedStyle(node).opacity)).toBe('1')
  await prepare?.()
  await capture(page, directory, name)
  await dialog.getByRole('button', { name: close, exact: true }).first().click()
  await expect(dialog).toHaveCount(0)
}

/** With balances hidden, no dollar amount shows on the Ledger or in its drawer. */
async function expectLedgerHidden(page: Page) {
  const ledger = layer(page)
  await expect(ledger.locator('.console-row-amount').first()).toHaveText('Hidden')
  await expect(ledger).not.toContainText('$')
  await ledgerRow(page).click()
  const drawer = page.getByRole('dialog', { name: 'Market grocer' })
  await expect(drawer.locator('.console-transaction-amount dd').first()).toHaveText('Hidden')
  await expect(drawer).not.toContainText('$')
  await drawer.getByRole('button', { name: 'Close transaction detail' }).click()
  await expect(drawer).toHaveCount(0)
}

async function captureLedgerDialogs(page: Page, directory: string, width: number) {
  const ledger = layer(page)
  const select = ledger.getByRole('checkbox', { name: 'Select Market grocer on 21 Nov' })
  if (!await select.isChecked()) await select.check()
  await captureSheet(page, directory, width + '-dialog-correct-categories', ledger.getByRole('button', { name: 'Correct categories (1)' }),
    page.getByRole('dialog', { name: 'Correct 1 transaction' }), 'Close bulk correction', async () => {
      await page.getByRole('combobox', { name: 'Bulk category' }).selectOption('Transfer')
      await page.getByRole('combobox', { name: 'Bulk subcategory' }).selectOption('')
      await expect(page.getByRole('region', { name: 'Impact preview' })).toContainText('Expense reporting decreases')
    })
  await captureSheet(page, directory, width + '-dialog-edit-attributes', ledger.getByRole('button', { name: 'Edit attributes (1)' }),
    page.getByRole('dialog', { name: 'Edit accounting & attributes for 1' }), 'Close bulk attributes', async () => {
      await page.getByRole('combobox', { name: 'Bulk transaction kind' }).selectOption('transfer')
      await expect(page.getByRole('region', { name: 'Impact preview' })).toContainText('Expense reporting decreases')
    })
  await captureSheet(page, directory, width + '-dialog-review-setup', ledger.getByRole('button', { name: /^Review categories/ }),
    page.getByRole('dialog', { name: 'Find suggestions worth a look' }), 'Close review setup')
  await captureSheet(page, directory, width + '-dialog-review-preview', ledger.getByRole('button', { name: 'Review selected (1)' }),
    page.getByRole('dialog', { name: 'Review with categorisation engine' }), 'Close preview',
    () => expect(page.getByRole('button', { name: 'Apply accepted (1)' })).toBeVisible())
  await captureSheet(page, directory, width + '-dialog-rules', ledger.getByRole('button', { name: /^Category rules and review policy/ }),
    page.getByRole('dialog', { name: 'Category rules and review policy' }), 'Close category rules and review policy',
    () => expect(page.getByRole('dialog', { name: 'Category rules and review policy' })).toContainText('used 4 times'))
}

const selectedRoutes = (process.env.CONSOLE_CAPTURE_ROUTE || 'overview').split(',')
const requestedRegion = process.env.CONSOLE_CAPTURE_REGION

for (const name of selectedRoutes) {
  test('capture Console ' + name, async ({ page }) => {
    test.setTimeout(180_000)
    if (!Object.hasOwn(routes, name)) throw new Error('Unknown Console capture route: ' + name)
    const route = routes[name as keyof typeof routes]
    const regions: Record<string, string> = routeRegions[name as keyof typeof routes] ?? {}
    const sheets = sheetRegions[name as keyof typeof routes] ?? []
    if (requestedRegion && requestedRegion !== 'top' && !Object.hasOwn(regions, requestedRegion) && !sheets.includes(requestedRegion)) {
      throw new Error('Unknown region for ' + name + ': ' + requestedRegion)
    }
    const directory = resolve(captureDir!, name)
    await mkdir(directory, { recursive: true })
    await page.addInitScript(() => {
      const key = 'halcyon-console-preferences'
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ effectsTier: 'full' }))
    })
    const workflow = workflowReplies()
    const replyWithUploads = (resource: string, request: Parameters<typeof workflow.reply>[1], fallback: unknown) => {
      if (resource === 'upload_batches') {
        return {
          json: [{
            id: 'capture-batch-1',
            file_name: 'savings-statement-nov.csv',
            source_row_count: 14,
            inserted_count: 12,
            skipped_count: 2,
            blocked_count: 0,
            reconciliation_amount: -4500,
            created_at: '2026-11-18T03:30:00Z',
            undone_at: null,
            removed_count: 0,
          }],
        }
      }
      return workflow.reply(resource, request, fallback)
    }
    const plan = planReplies({ goals: true, bills: true })
    const homeAndBudgetReply = (resource: string, request: Parameters<typeof workflow.reply>[1], fallback: unknown) => {
      if (resource === 'query-budget') return withBudgetLimits(workflow.reply, budgetLimitFixtures)(resource, request, fallback)
      return plan.reply(resource, request, fallback)
    }
    await signInForConsole(page, true, undefined, name === 'recurring'
      ? (resource, request, body) => recurringReply(resource, request, body) ?? workflow.reply(resource, request, body)
      : name === 'goals' || name === 'bills' ? plan.reply
      : name === 'home' ? homeAndBudgetReply
      : name === 'ledger' ? workflowReplies({ ledgerRows: 60 }).reply
      : name === 'ingestion' ? replyWithUploads
      : name === 'budget' && requestedRegion !== 'workflows' ? withBudgetItems(withBudgetLimits(withBudgetForecast(workflow.reply), budgetLimitFixtures))
      : workflow.reply, 'fresh')
    if (name === 'home') {
      // Prime Budget, Goals and Bills once so Home renders its populated IconChip cards.
      for (const path of ['/budget', '/goals', '/bills']) {
        await open(page, { path, ready: '.console-module' }, true)
      }
      await open(page, route, true)
    }
    for (const width of widths) {
      await page.setViewportSize({ width, height })
      await open(page, route, name === 'home')
      if (!requestedRegion || requestedRegion === 'top') await capture(page, directory, width + '-top')
      if (name === 'home' && (!requestedRegion || requestedRegion === 'cards')) {
        const homeRoot = layer(page).locator('.console-home')
        const pickSection = async (toolbarName: string, order: readonly string[], target: string) => {
          const toolbar = homeRoot.getByRole('toolbar', { name: toolbarName })
          const active = toolbar.locator('.console-section[data-active="true"]')
          const from = order.indexOf((await active.getAttribute('aria-label'))!)
          const to = order.indexOf(target)
          await active.focus()
          for (let i = from; i !== to; i += to > from ? 1 : -1) {
            await page.keyboard.press(to > from ? 'ArrowRight' : 'ArrowLeft')
          }
          await expect(toolbar.getByRole('button', { name: target, exact: true })).toHaveAttribute('aria-pressed', 'true')
        }
        await homeRoot.getByRole('tab', { name: 'Money', exact: true }).click()
        await pickSection('Money sections', ['Overview', 'Accounts', 'Income', 'Spending', 'Budget'], 'Budget')
        await expect(homeRoot.locator('[data-budget-home-card]').first()).toBeVisible()
        await capture(page, directory, width + '-budget-cards')
        await homeRoot.getByRole('tab', { name: 'Plan', exact: true }).click()
        await pickSection('Plan sections', ['Goals', 'Bills'], 'Goals')
        await expect(homeRoot.locator('[data-goal-home-card]').first()).toBeVisible()
        await capture(page, directory, width + '-goals-cards')
        await pickSection('Plan sections', ['Goals', 'Bills'], 'Bills')
        await expect(homeRoot.locator('[data-bill-home-card]').first()).toBeVisible()
        await capture(page, directory, width + '-bills-cards')
        await homeRoot.getByRole('tab', { name: 'Money', exact: true }).click()
        await pickSection('Money sections', ['Overview', 'Accounts', 'Income', 'Spending', 'Budget'], 'Overview')
      }
      if (name === 'settings' && (!requestedRegion || requestedRegion === 'centre')) {
        const trigger = page.locator('.console-topbar').getByRole('button', { name: 'Control Centre', exact: true })
        const centre = page.getByRole('dialog', { name: 'Control Centre' })
        await trigger.click()
        await expect(centre).toBeVisible()
        await expect(centre.getByRole('group', { name: 'Notices' })).toBeVisible()
        await capture(page, directory, width + '-control-centre')
        await centre.getByRole('button', { name: 'Close Control Centre' }).click()
        await expect(centre).toHaveCount(0)
      }
      for (const [region, selector] of Object.entries(regions)) {
        if (!requestedRegion || requestedRegion === region) await capture(page, directory, width + '-' + region, { selector })
      }
      if (name === 'budget' && requestedRegion === 'workflows') await captureBudgetWorkflows(page, directory, width)
      if (name === 'ingestion' && (!requestedRegion || requestedRegion === 'staged')) {
        await layer(page).getByLabel('Import into').selectOption(workflow.expected.everyday)
        await expect(layer(page).getByText('Drop a CSV here')).toBeVisible()
        await capture(page, directory, width + '-upload')
        await page.locator('input[type=file]').setInputFiles({
          name: 'review-statement.csv',
          mimeType: 'text/csv',
          buffer: Buffer.from('Date,Description,Amount,Category\n2026-11-18,Corner market,-23.45,Food & drink\n2026-11-19,Bus fare,-5.50,Transport\n'),
        })
        await layer(page).getByRole('button', { name: 'Stage 2 rows' }).click()
        await expect(layer(page).getByText('2 ready', { exact: true })).toBeVisible()
        await capture(page, directory, width + '-staged')
      }
      if (name === 'transfers' && (!requestedRegion || requestedRegion === 'expanded')) {
        const group = layer(page).getByRole('button', { name: /Everyday.*High-interest|High-interest.*Everyday/ })
        await group.click()
        await expect(group).toHaveAttribute('aria-expanded', 'true')
        await capture(page, directory, width + '-expanded')
      }
      if (sheets.includes('detail') && (!requestedRegion || requestedRegion === 'detail')) {
        await captureSheet(page, directory, width + '-detail', ledgerRow(page), page.getByRole('dialog', { name: 'Market grocer' }),
          'Close transaction detail')
        await expect(ledgerRow(page)).toBeFocused()
      }
    }
    if (sheets.includes('dialogs') && (!requestedRegion || requestedRegion === 'dialogs')) {
      // Ends at 1440, the width of the redacted capture that follows.
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height })
        await captureLedgerDialogs(page, directory, width)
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
    if (name === 'projections') {
      await expect(layer(page).getByText('Show balances to view projections.')).toBeVisible()
      await expect(layer(page)).not.toContainText(/\$[\d,]+/)
    }
    if (name === 'budget') {
      const budget = layer(page)
      await expect(budget.locator('figcaption', { hasText: 'Progress hidden' })).toHaveCount(1)
      const fixedEstimateThreshold = 'at least $25'
      const personalAmounts = (await budget.innerText()).replace(fixedEstimateThreshold, '')
      expect(personalAmounts).not.toMatch(/\$[\d,]+/)
      await expect(budget.locator('.console-orb-progress, .console-meter, [data-meter]')).toHaveCount(0)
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
    if (name === 'ledger') await expect(layer(page)).not.toContainText('$')
    if (name === 'ingestion') {
      await layer(page).getByLabel('Import into').selectOption(workflow.expected.everyday)
      await page.locator('input[type=file]').setInputFiles({
        name: 'review-statement.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('Date,Description,Amount,Category\n2026-11-18,Corner market,-23.45,Food & drink\n2026-11-19,Bus fare,-5.50,Transport\n'),
      })
      await layer(page).getByRole('button', { name: 'Stage 2 rows' }).click()
      await expect(layer(page).getByText('2 ready', { exact: true })).toBeVisible()
      await expect(layer(page)).not.toContainText(/\$[\d,]+/)
    }
    if (name === 'transfers') {
      const group = layer(page).getByRole('button', { name: /Everyday.*High-interest|High-interest.*Everyday/ })
      await group.click()
      await expect(group).toHaveAttribute('aria-expanded', 'true')
      await expect(layer(page)).not.toContainText(/\$[\d,]+/)
    }
    const selector = requestedRegion ? regions[requestedRegion] : undefined
    await capture(page, directory, selector ? `1440-${requestedRegion}-redacted` : '1440-redacted', { selector })
    if (['home', 'overview', 'accounts', 'income', 'projections', 'expenses', 'recurring', 'goals', 'bills', 'ledger', 'ingestion', 'transfers', 'settings'].includes(name) && !requestedRegion) {
      await page.setViewportSize({ width: 390, height })
      await capture(page, directory, '390-redacted')
    }
    // After the captures, so the drawer's focus return leaves no focus ring in them.
    if (name === 'ledger') {
      for (const width of [390, 1440]) {
        await page.setViewportSize({ width, height })
        await expectLedgerHidden(page)
      }
    }
  })
}
