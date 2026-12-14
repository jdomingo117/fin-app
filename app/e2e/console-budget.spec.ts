import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { auditConsoleChrome } from './fixtures/console-leftovers'
import { dashboard, signInForConsole } from './fixtures/console-review'
import { budgetLimitFixtures, withBudgetAttention, withBudgetForecast, withBudgetItems, withBudgetLimits, workflowReplies } from './fixtures/console-workflow-replies'

// The fictional fixture: a November plan on 22 November, with one account behind, with $950.00 for everyday spending,
// $372.20 spent and $577.80 left, and $3,550.00 of $4,500.00 expected pay not planned yet.
async function openBudget(page: Page, reply: Parameters<typeof signInForConsole>[3] = workflowReplies().reply) {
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

async function auditSheet(page: Page, dialog: Locator, state: string) {
  await expect(dialog).toHaveAttribute('data-console-surface', 'sheet')
  await expect.poll(() => dialog.evaluate(node => getComputedStyle(node).opacity)).toBe('1')
  await expect(dialog.locator('h2').first()).toHaveCSS('font-weight', '300')
  await auditConsoleChrome(dialog, state)
  const results = await new AxeBuilder({ page }).include('dialog[open][data-console-surface="sheet"]')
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

test('Needs attention lists each check as a row with its actions, reminders and review', async ({ page }) => {
  const workflow = workflowReplies()
  await openBudget(page, withBudgetAttention(withBudgetLimits(workflow.reply, budgetLimitFixtures), [
    { key: 'category:limit-dining', kind: 'overspend', label: 'Dining out', gap_cents: -1_240 },
    { key: 'bill:rent', kind: 'bill_unmatched', label: 'Rent', gap_cents: -180_000, due_date: '2026-11-28' },
  ]))
  page.on('dialog', dialog => void dialog.accept())
  const module = layer(page).getByRole('region', { name: 'Needs attention' })
  const rows = module.getByRole('list', { name: 'Things to check' }).getByRole('listitem')
  await expect(module).toContainText('2 to check.')
  // Missing activity, unplanned pay, then the priority check.
  await expect(rows).toHaveCount(3)
  await expect(rows.nth(0)).toContainText('Recent spending may be missing')
  await expect(rows.nth(1)).toContainText('Some of your pay isn’t planned yet')
  await expect(rows.nth(1)).toContainText('$3,550.00')
  const dining = rows.nth(2)
  await expect(dining).toContainText('Dining outNeeds a look · Plan shortfall')
  await expect(dining).toContainText('$12.40')

  // Review takes focus to the category's row.
  await dining.getByRole('button', { name: 'Review Dining out' }).click()
  await expect(layer(page).locator('[data-budget-category="limit-dining"]')).toBeFocused()

  await module.getByRole('button', { name: 'See all 2 budget checks' }).click()
  await expect(rows).toHaveCount(4)
  await expect(rows.nth(3)).toContainText('RentNeeds a look · Payment date 28 Nov · Still to match')

  // The review form opens on its heading, and leaving it returns focus to the row's button.
  await rows.nth(3).getByRole('button', { name: 'Review this check' }).click()
  const form = module.getByRole('form', { name: 'Review budget check' })
  await expect(form.getByRole('heading', { name: /Rent/ })).toBeFocused()
  await form.getByRole('button', { name: 'Leave review choice' }).click()
  await expect(form).toHaveCount(0)
  await expect(rows.nth(3).getByRole('button', { name: 'Review this check' })).toBeFocused()

  // A reminder goes through manage-budget, and the read that follows shows it snoozed.
  await rows.nth(2).getByRole('button', { name: 'Remind me on 29 Nov' }).click()
  await expect(module).toContainText('1 to check · 1 done or snoozed.')
  expect(workflow.writes.find(write => write.body.action === 'set_attention')?.body).toMatchObject(
    { issue_key: 'category:limit-dining', state: 'snoozed', until: '2026-11-29' })
  await expect(module.getByRole('list', { name: 'Gaps that remain' })).toContainText('Dining outShow again 29 Nov$12.40')

  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(module).not.toContainText('$')
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))
  await checkAxe(page)
})

test('The spending estimate reads as one sentence and keeps how it works', async ({ page }) => {
  await openBudget(page, withBudgetForecast(workflowReplies().reply))
  const module = layer(page).getByRole('region', { name: 'Spending estimate' })
  await expect(module.locator('.console-budget-estimate')).toHaveText(
    'At this pace, everyday spending reaches about $656.07 by 30 Nov, $293.93 under your $950.00 plan.')
  await expect(module.locator('.budget-forecast-comparison')).toHaveCount(0)
  await module.getByText('How this estimate works').click()
  await expect(module).toContainText('October 2026: $1,100.00 over 31 days · the middle month')
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(module.locator('.console-budget-estimate')).toHaveText('At this pace, everyday spending finishes under your plan by 30 Nov.')
  // The method's fixed "at least $25" rule is policy, not the owner's money.
  const money = /\$(?!25\b)\d/
  await expect(module).toContainText('October 2026: Hidden over 31 days · the middle month')
  for (const open of [true, false]) {
    if (!open) await module.getByText('How this estimate works').click()
    await expect(module.locator('details')).toHaveJSProperty('open', open)
    await expect(module).not.toHaveText(money)
    expect(await module.ariaSnapshot()).not.toMatch(money)
  }
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))
})

test('A spending estimate that is likely to go over reads as a warning', async ({ page }) => {
  await openBudget(page, withBudgetForecast(workflowReplies().reply, { status: 'likely_to_exceed', projected_cents: 120_000 }))
  const module = layer(page).getByRole('region', { name: 'Spending estimate' })
  await expect(module.locator('.console-warning')).toHaveText(
    'At this pace, everyday spending reaches about $1,200.00 by 30 Nov, $250.00 over your $950.00 plan.')
})

test('A Budget without an estimate says so and offers a refresh', async ({ page }) => {
  await openBudget(page)
  const module = layer(page).getByRole('region', { name: 'Spending estimate' })
  await expect(module).toContainText('The saved budget didn’t include an estimate. Refresh to check again.')
  await expect(module.getByRole('button', { name: 'Refresh budget' })).toBeVisible()
})

test('The period controls and views sit in the hub, and the views keep their place', async ({ page }) => {
  await openBudget(page)
  const controls = layer(page).getByRole('toolbar', { name: 'Budget period' })
  await expect(controls.getByRole('combobox', { name: 'Saved budget period' })).toHaveValue(/.+/)
  // The fixture has one saved period, so there is nothing either side of it.
  await expect(controls.getByRole('button', { name: 'Previous saved budget' })).toBeDisabled()
  await expect(controls.getByRole('button', { name: 'Next saved budget' })).toBeDisabled()
  const views = layer(page).getByRole('group', { name: 'Budget views' })
  await expect(views.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-pressed', 'true')
  await views.getByRole('button', { name: 'My plan' }).focus()
  await page.keyboard.press('Enter')
  await expect(views.getByRole('button', { name: 'My plan' })).toHaveAttribute('aria-pressed', 'true')
  await expect(views.getByRole('button', { name: 'My plan' })).toBeFocused()
  await expect(layer(page).getByRole('region', { name: 'Categories' })).toBeHidden()
  await views.getByRole('button', { name: 'Overview' }).click()
  await expect(layer(page).getByRole('region', { name: 'Categories' })).toBeVisible()

  // Keyboard opens it, as WebKit doesn't focus a clicked button, and focus return is for keyboard users.
  await controls.getByRole('button', { name: 'Accounts & settings' }).focus()
  await page.keyboard.press('Enter')
  const settings = page.getByRole('dialog')
  await expect(settings).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(settings).toHaveCount(0)
  await expect(controls.getByRole('button', { name: 'Accounts & settings' })).toBeFocused()
})

test('Income, the basis and the recorded figures are Console modules that hide amounts with balances', async ({ page }) => {
  await openBudget(page)
  const income = layer(page).getByRole('region', { name: 'Income & allocations' })
  await expect(income.locator('[data-budget-value="hero-expected"]')).toHaveText('$4,500.00')
  await expect(income.locator('[data-budget-value="hero-unallocated"]')).toHaveText('$3,550.00')
  const basis = layer(page).getByRole('region', { name: 'About this balance' })
  await expect(basis).toContainText('Monthly · 1 Nov 2026 – 30 Nov 2026 · Australia/Sydney · In progress')
  // Planned less spent is the hero's balance.
  await expect(basis.getByRole('definition')).toHaveText(['$950.00', '$372.20', '$577.80'])
  await basis.getByRole('button', { name: 'About these figures' }).click()
  await expect(layer(page).getByRole('region', { name: 'Recorded Budget figures' })).toBeFocused()
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  for (const name of ['Income & allocations', 'About this balance', 'What’s recorded so far'])
    await expect(layer(page).getByRole('region', { name })).not.toContainText('$')
  await expect(income.locator('[data-budget-value="hero-expected"]')).toHaveText('Hidden')
})

test('Bills, set-asides and goals are rows that open in place and keep focus with their tasks', async ({ page }) => {
  await openBudget(page, withBudgetItems(workflowReplies().reply))
  const bills = layer(page).getByRole('region', { name: 'Bills & commitments' })
  const rent = bills.locator('[data-budget-item="item-rent"]')
  await expect(rent.locator('summary')).toHaveText('Rent17 Nov · Still expected$1,200.00')
  await expect(bills.locator('[data-budget-item="item-car"] summary')).toContainText('Car service')
  await rent.locator('summary').click()
  await expect(rent.getByRole('listitem')).toHaveText(['3 Nov · $600.00 matched of $600.00 · $0.00 still expected', '17 Nov · $0.00 matched of $600.00 · $600.00 still expected'])
  const adjust = rent.getByRole('button', { name: 'Adjust Rent' })
  await adjust.focus()
  await page.keyboard.press('Enter')
  const task = page.getByRole('dialog', { name: 'Adjust your plan' })
  await expect(task).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(task).toHaveCount(0)
  await expect(adjust).toBeFocused()

  const goals = layer(page).getByRole('region', { name: 'Savings goals' })
  const trip = goals.locator('[data-budget-item="item-trip"]')
  // WebKit's en-AU short month is "Jun" and Chromium's is "June".
  await expect(trip.locator('summary')).toHaveText(/^Trip to JapanNeeded by 1 June? 2027\$450\.00 of \$1,200\.00$/)
  // $450.00 of $1,200.00 is 37.5%, rounded down like Home's cards.
  expect(await trip.locator('[data-meter="card"] > i').evaluate(node => node.style.inlineSize)).toBe('37%')
  await expect.poll(() => layer(page).locator('.console-designed-scroll').evaluate(node => node.scrollWidth <= node.clientWidth + 1)).toBe(true)
  await checkAxe(page)

  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  for (const module of [bills, goals]) await expect(module).not.toContainText('$')
  await expect(goals.locator('[data-meter]')).toHaveCount(0)
  await expect(trip.locator('summary')).toHaveText(/^Trip to JapanNeeded by 1 June? 2027Hidden of Hidden$/)
})

test('Pay without a plan offers its next steps as rows, and Needs attention leads to it', async ({ page }) => {
  await openBudget(page)
  await layer(page).getByRole('region', { name: 'Needs attention' }).getByRole('button', { name: /Some of your pay isn’t planned yet/ }).click()
  await expect(page.locator('#budget-unplanned')).toBeFocused()
  const unplanned = layer(page).getByRole('region', { name: 'Pay without a plan' })
  await expect(unplanned).toContainText('$3,550.00 of your pay isn’t planned yet. That’s 79% of the $4,500.00 you expect this budget.')
  await unplanned.getByRole('button', { name: 'That’s fine for now' }).click()
  await expect(unplanned).toContainText('$3,550.00 kept unplanned as a buffer.')
  await unplanned.getByRole('button', { name: 'Plan it' }).click()
  await expect(unplanned.getByRole('button', { name: 'Save for something' })).toBeVisible()
})

test('My plan reconciles with Overview and hides formulas, future allowances and progress', async ({ page }) => {
  await openBudget(page)
  const views = layer(page).getByRole('group', { name: 'Budget views' })
  const basis = layer(page).getByRole('region', { name: 'About this balance' })
  const everyday = await basis.getByRole('definition').allTextContents()
  await views.getByRole('button', { name: 'My plan' }).click()
  const plan = layer(page).getByRole('region', { name: 'Your allowances' })
  const row = plan.getByRole('list', { name: 'Everyday spending', exact: true }).getByRole('button', { name: /Everyday spending/ })
  const amounts = row.locator('[data-budget-amount]')
  await expect(amounts).toHaveText(everyday)
  await row.press('Enter')
  await expect(plan.getByRole('status')).toContainText('Left $577.80 = planned $950.00 − spent $372.20.')
  const future = layer(page).getByRole('region', { name: 'Future allowances' })
  const disclosure = future.getByText('See saved future allowances')
  await disclosure.click()
  await expect(future.locator('details')).toHaveJSProperty('open', true)

  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(amounts).toHaveText(['Hidden', 'Hidden', 'Hidden'])
  await expect(plan.locator('[data-meter]')).toHaveCount(0)
  for (const open of [true, false]) {
    if (!open) await disclosure.click()
    await expect(future.locator('details')).toHaveJSProperty('open', open)
    for (const region of [plan, future]) {
      await expect(region).not.toContainText(/\$\d/)
      expect(await region.ariaSnapshot()).not.toMatch(/\$\d/)
    }
  }
  await auditConsoleChrome(layer(page), 'my plan')
  await checkAxe(page)
  await plan.getByRole('button', { name: 'View allowance activity' }).click()
  await expect(views.getByRole('button', { name: 'Overview' })).toHaveAttribute('aria-pressed', 'true')
})

test('a throttled Budget refresh explains both the automatic and manual retry', async ({ page }) => {
  const fixture = workflowReplies()
  let workspaceReads = 0
  await signInForConsole(page, true, undefined, (resource, request, fallback) => {
    if (resource === 'query-budget' && request.postDataJSON()?.action === 'workspace' && ++workspaceReads <= 2) {
      return { status: 429, json: { code: 'rate_limited', retry_after: workspaceReads === 1 ? 3 : 12 } }
    }
    return fixture.reply(resource, request, fallback)
  }, 'fresh')
  await page.goto(new URL('/budget', dashboard).href)

  await expect(layer(page).getByText('Budget refresh is temporarily limited. Budget will retry automatically.')).toBeVisible()
  const error = layer(page).getByRole('alert').filter({ hasText: 'Budget refresh is temporarily limited.' })
  await expect(error).toContainText('Try again in about 12 seconds.')
  expect(workspaceReads).toBe(2)
  await error.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect(hero(page).locator('.console-hero-amount')).toContainText('$578')
  await expect(error).toHaveCount(0)
  expect(workspaceReads).toBe(3)
  expect(fixture.writes).toEqual([])
})

for (const outcome of ['updated figures', 'another stale response', 'history preparation required'] as const) {
  test(`Month by month retry reads the latest revision once: ${outcome}`, async ({ page }) => {
    const fixture = workflowReplies()
    const expectedSources: string[] = []
    const recoveryActions: string[] = []
    const nextSource = 'fixture-revision-after-import'
    const stale = { status: 409, json: { code: 'budget_stale_source' } }
    await openBudget(page, (resource, request, fallback) => {
      const reply = fixture.reply(resource, request, fallback)
      if (resource !== 'query-budget') return reply
      const body = request.postDataJSON()
      if (expectedSources.length && ['workspace', 'months', 'prepare_history'].includes(body.action)) recoveryActions.push(body.action)
      if (body.action === 'months') {
        expectedSources.push(body.expected_source)
        if (body.expected_source !== nextSource || outcome === 'another stale response') return stale
        return { json: { ...reply?.json, source_revision: nextSource } }
      }
      if (!expectedSources.length || body.action !== 'workspace') return reply
      const snapshot = reply?.json
      if (!snapshot || !('tenant_id' in snapshot)) return reply
      if (outcome === 'history preparation required') return { json: {
        state: 'preparing', tenant_id: snapshot.tenant_id,
        preparation: { plan_id: 'fixture-plan', period_id: 'fixture-period', source_revision: nextSource,
          plan_version: '1', completed: 0, total: 1, ready: false },
      } }
      return { json: { ...snapshot, source_revision: nextSource } }
    })

    await layer(page).getByRole('button', { name: 'Look back', exact: true }).click()
    const months = layer(page).getByRole('region', { name: 'Month by month', exact: true })
    const retry = months.getByRole('button', { name: 'Try again', exact: true })
    await expect(months.getByRole('alert')).toContainText('Account activity changed')
    await expect.poll(() => expectedSources).toEqual(['fixture-revision'])
    const historyNeeded = outcome === 'history preparation required'
    const retried = page.waitForResponse(response => response.url().endsWith('/query-budget') &&
      response.request().postDataJSON()?.action === (historyNeeded ? 'workspace' : 'months'))
    await retry.click()
    await retried
    if (outcome === 'updated figures') {
      await expect(months.getByRole('table')).toContainText('$372.20')
      await expect(months.getByRole('alert')).toHaveCount(0)
    } else {
      await expect(retry).toBeEnabled()
      await expect(months.getByRole('table')).toHaveCount(0)
    }
    expect(expectedSources).toEqual(historyNeeded ? ['fixture-revision'] : ['fixture-revision', nextSource])
    expect(recoveryActions).toEqual(historyNeeded ? ['workspace'] : ['workspace', 'months'])
    expect(fixture.writes).toEqual([])
  })
}

test('Look back mounts only the selected history and hides its comparison amounts', async ({ page }) => {
  await openBudget(page)
  const views = layer(page).getByRole('group', { name: 'Budget views' })
  const past = layer(page).locator('[aria-label="Budget periods and review"], [aria-label="Month by month"]')
  await expect(past).toHaveCount(0)
  const spent = await layer(page).getByRole('region', { name: 'About this balance' }).getByRole('definition').nth(1).innerText()
  await views.getByRole('button', { name: 'Look back' }).click()
  const months = layer(page).getByRole('region', { name: 'Month by month', exact: true })
  await expect(months.getByRole('row', { name: /Everyday spending.*used|Everyday spending.*spent/ })).toContainText(spent)
  await expect(months.locator('[data-meter]')).toHaveCount(1)
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(months.locator('[data-meter]')).toHaveCount(0)
  for (const region of [months, layer(page).getByRole('region', { name: 'Budget periods and review' })]) {
    await expect(region).not.toContainText(/\$\d/)
    expect(await region.ariaSnapshot()).not.toMatch(/\$\d/)
  }
  await auditConsoleChrome(layer(page), 'look back')
  await checkAxe(page)
  await views.getByRole('button', { name: 'Overview' }).click()
  await expect(past).toHaveCount(0)
})

test('Accounts & settings opens a Console sheet and restores focus from a nested task', async ({ page }) => {
  await openBudget(page)
  const opener = layer(page).getByRole('button', { name: 'Accounts & settings' })
  await opener.click()
  const settings = page.getByRole('dialog', { name: 'Budget settings' })
  await expect(settings).toHaveAttribute('data-console-surface', 'sheet')
  const coverage = settings.getByRole('button', { name: 'Review account history coverage' })
  await coverage.press('Enter')
  const task = page.getByRole('dialog', { name: 'Account history coverage' })
  await expect(task.getByRole('heading', { name: 'Account history dates' })).toBeFocused()
  await task.getByRole('button', { name: 'Back to budget settings' }).press('Enter')
  await expect(coverage).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(settings).toHaveCount(0)
  await expect(opener).toBeFocused()
})

test('Frequency preview keeps blank and edited inputs through refresh and changes to the preview', async ({ page }) => {
  const workflow = workflowReplies()
  let changedSource = false
  let reads = 0
  await openBudget(page, (resource, request, fallback) => {
    const response = workflow.reply(resource, request, fallback)
    if (resource === 'query-budget' && response?.json && 'future_template' in response.json) {
      reads++
      if (changedSource) response.json.source_revision = 'updated-fixture-revision'
    }
    return response
  })
  await layer(page).getByRole('button', { name: 'Accounts & settings' }).click()
  await page.getByRole('button', { name: 'Change budget frequency' }).click()
  const settings = page.getByRole('dialog', { name: 'Budget frequency' })
  const preview = settings.getByRole('form', { name: 'Change frequency preview' })
  const income = preview.getByLabel('First budget: expected income (AUD)', { exact: true })
  const everyday = preview.getByLabel('First budget: Everyday spending (AUD)', { exact: true })
  const review = preview.getByRole('button', { name: 'Review frequency change' })
  const save = preview.getByRole('button', { name: 'Save future frequency change' })
  const refresh = settings.getByRole('button', { name: 'Refresh settings data' })
  async function refreshSettings() {
    const previous = reads
    await refresh.click()
    await expect.poll(() => reads).toBeGreaterThan(previous)
    await expect(refresh).toBeEnabled()
  }
  await income.fill('60')
  await everyday.fill('')
  await expect(everyday).toHaveValue('')
  await expect(everyday).toHaveJSProperty('validationMessage', 'Enter a non-negative amount with up to two decimal places.')
  await refreshSettings()
  await expect(everyday).toHaveValue('')
  await expect(income).toHaveValue('60')
  await review.click()
  await expect(save).toHaveCount(0)
  await everyday.fill('80')
  await review.click()
  await expect(save).toBeDisabled()
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(everyday).toHaveAttribute('type', 'password')
  await expect(preview).toContainText('I accept the Hidden funding gap')
  await expect(preview).not.toContainText(/\$\d/)
  expect(await preview.ariaSnapshot()).not.toMatch(/\$\d|textbox[^\n]*: (?:60|80)\b/)
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))
  await expect(everyday).toHaveValue('80')
  await everyday.fill('81')
  await expect(save).toHaveCount(0)
  await expect(income).toHaveValue('60')
  changedSource = true
  await refreshSettings()
  await expect(preview.getByRole('alert')).toContainText('Your inputs are retained for reference')
  await expect(everyday).toHaveValue('81')
  await expect(income).toHaveValue('60')
  await expect(review).toBeDisabled()
  expect(workflow.writes).toEqual([])
})

test('Item, match, move and limits open Console sheets without revealing amounts', async ({ page }) => {
  await openBudget(page, withBudgetItems(withBudgetLimits(workflowReplies().reply, budgetLimitFixtures)))
  const active = layer(page)
  const rent = active.locator('[data-budget-item="item-rent"]')
  await rent.locator('summary').click()
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  for (const [opener, title] of [
    [rent.getByRole('button', { name: 'Adjust Rent' }), 'Adjust your plan'],
    [rent.getByRole('button', { name: 'Match activity' }), 'Match recorded activity'],
    [active.getByRole('button', { name: 'Move an allowance' }), 'Move an allowance'],
    [active.getByRole('button', { name: 'Category limits' }), 'Choose category limits'],
  ] as const) {
    await opener.press('Enter')
    const dialog = page.getByRole('dialog', { name: title })
    await expect(dialog).toHaveAttribute('data-console-surface', 'sheet')
    await expect(dialog.locator('input[inputmode="decimal"]').first()).toHaveAttribute('type', 'password')
    await expect(dialog).not.toContainText(/\$\d/)
    expect(await dialog.ariaSnapshot()).not.toMatch(/\$\d/)
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(opener).toBeFocused()
  }
})

test('Console setup keeps masked draft amounts through its editor and saved-draft review', async ({ page }) => {
  const fixture = workflowReplies()
  const draft = {
    currency: 'AUD', timezone: 'Australia/Sydney', frequency: 'monthly', start_date: '2026-11-01',
    anchor: null, account_ids: [], destination_account_ids: [], income_cents: 68_000, opening_drawdown_cents: 0,
    lines: [{ id: fixture.expected.lineId, kind: 'everyday', name: 'Fixture everyday', allocation_cents: 43_250, opening_cents: 0 }],
  }
  await signInForConsole(page, true, undefined, (resource, request, fallback) => {
    const response = fixture.reply(resource, request, fallback)
    if (resource !== 'query-budget') return response
    if (request.postDataJSON()?.action === 'draft') return { json: {
      draft, draft_version: '1', source_revision: 'fixture-revision', method: 'budget-foundation-v1', stale: false,
    } }
    return response?.json && 'future_template' in response.json
      ? { json: { ...response.json, plan: null, period: null, lines: [], actuals: null, details: null } }
      : response
  }, 'fresh')
  await page.goto(new URL('/budget', dashboard).href)
  const entry = layer(page).getByRole('region', { name: 'A plan that starts with you' })
  await expect(entry).toBeVisible()
  await page.evaluate(() => document.documentElement.classList.add('redacted'))

  const reviewOpener = layer(page).getByRole('button', { name: 'Review saved draft' })
  await reviewOpener.press('Enter')
  const review = page.getByRole('dialog', { name: 'Review saved setup draft' })
  await expect(review).toHaveAttribute('data-console-surface', 'sheet')
  await expect(review.getByRole('list', { name: 'Saved draft allowances' })).toContainText('Fixture everydayHidden')
  await expect(review).not.toContainText(/\$\d/)
  expect(await review.ariaSnapshot()).not.toMatch(/\$\d/)
  await page.keyboard.press('Escape')
  await expect(reviewOpener).toBeFocused()

  await entry.getByRole('button', { name: 'Continue saved draft' }).click()
  const editor = page.getByRole('dialog', { name: 'Build your budget' })
  const amount = editor.getByLabel('Planned for Fixture everyday (AUD)', { exact: true })
  await expect(amount).toHaveAttribute('type', 'password')
  await expect(editor).not.toContainText(/\$\d/)
  await page.keyboard.press('Escape')
  await expect(editor).toHaveCount(0)
  await layer(page).getByRole('button', { name: 'Continue setup' }).click()
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))
  await amount.focus()
  await expect(amount).toHaveValue('432.50')
  expect(fixture.writes).toEqual([])
})

test('Completed Look back reconciles saved amounts and redacts the recorded review and carry choice', async ({ page }) => {
  await openBudget(page, workflowReplies({ pastBudget: true }).reply)
  const budget = layer(page)
  const views = budget.getByRole('group', { name: 'Budget views' })
  const overviewRemaining = await budget.getByRole('region', { name: 'About this balance' }).getByRole('definition').last().innerText()
  await views.getByRole('button', { name: 'Look back' }).click()
  const review = budget.getByRole('region', { name: 'Budget periods and review' })
  await expect(review.locator('[data-history-value="latest-remainder"]')).toHaveText(overviewRemaining)
  const comparison = review.getByText('Compare allowances and recorded activity')
  await comparison.click()
  await expect(review.getByRole('region', { name: 'Historical allowance comparison' })).toContainText('$950.00')
  await review.getByRole('button', { name: 'Review updated results' }).click()
  await review.getByRole('radio', { name: /Carry the everyday remainder/ }).check()
  await expect(review).toContainText('Next opening carry: $577.80.')
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(review).toContainText('Next opening carry: Hidden.')
  for (const open of [true, false]) {
    if (!open) await comparison.click()
    await expect(review).not.toContainText(/\$\d/)
    expect(await review.ariaSnapshot()).not.toMatch(/\$\d/)
  }
  await review.getByRole('button', { name: 'Keep saved choice' }).click()
  await views.getByRole('button', { name: 'Overview' }).click()
  await expect(review).toHaveCount(0)
})

test('A Console plan save conflict keeps the draft for a fresh review', async ({ page }) => {
  const fixture = workflowReplies({ budgetConflict: true })
  await openBudget(page, fixture.reply)
  const budget = layer(page)
  await budget.getByRole('button', { name: 'Change my plan' }).click()
  const form = budget.getByRole('form', { name: 'Adjust allocation plan' })
  const amount = form.getByLabel('Planned for Everyday spending (AUD)')
  await amount.focus()
  await amount.fill('941.15')
  await expect(amount).toHaveValue('941.15')
  await form.getByRole('button', { name: 'Review my plan' }).click()
  await form.getByRole('button', { name: 'Save plan changes' }).click()
  const alert = form.getByRole('alert').filter({ hasText: 'Your edits are still here' })
  await expect(alert).toBeVisible()
  await expect(alert).toBeFocused()
  await expect(amount).toHaveValue('$941.15')
  await budget.getByRole('button', { name: 'Refresh saved data' }).click()
  await expect(form.getByRole('button', { name: 'Review my plan' })).toBeEnabled()
  await expect(amount).toHaveValue('$941.15')
  await form.getByRole('button', { name: 'Review my plan' }).click()
  await form.getByRole('button', { name: 'Save plan changes' }).click()
  await expect(budget.getByRole('status').filter({ hasText: 'Budget saved. No money was moved.' })).toBeVisible()
  expect(fixture.writes.map(write => write.body.expected_plan)).toEqual(['1', '2'])
  expect(fixture.writes[1].body.lines).toEqual([{ line_id: fixture.expected.lineId, amount_cents: 94_115 }])
})

test('Budget settings and task sheets pass the leftover audit and axe', async ({ page }) => {
  await openBudget(page, withBudgetItems(withBudgetLimits(workflowReplies().reply, budgetLimitFixtures)))
  const active = layer(page)

  await active.getByRole('button', { name: 'Accounts & settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Budget settings' })
  await auditSheet(page, settings, 'budget settings')

  await settings.getByRole('button', { name: 'Review account history coverage' }).click()
  const coverage = page.getByRole('dialog', { name: 'Account history coverage' })
  await expect(coverage.getByText('Account to confirm')).toBeVisible()
  await auditSheet(page, coverage, 'budget coverage')
  await coverage.getByRole('button', { name: 'Back to budget settings' }).click()
  await expect(settings).toBeVisible()

  for (const [buttonName, dialogTitle, leaveName] of [
    ['Change budget frequency', 'Budget frequency', 'Leave frequency preview'],
    ['Change budget accounts', 'Budget accounts', 'Leave account preview'],
    ['Change rollover rules', 'Rollover and categories', 'Leave rollover preview'],
    ['Manage budget and allowances', 'Budget and allowances', 'Leave lifecycle preview'],
  ] as const) {
    await settings.getByRole('button', { name: buttonName }).click()
    const nested = page.getByRole('dialog', { name: dialogTitle })
    await expect(nested).toBeVisible()
    await auditSheet(page, nested, dialogTitle.toLowerCase())
    page.once('dialog', prompt => prompt.accept())
    await nested.getByRole('button', { name: leaveName }).click()
    await expect(settings).toBeVisible()
  }
  await page.keyboard.press('Escape')
  await expect(settings).toHaveCount(0)

  const rent = active.locator('[data-budget-item="item-rent"]')
  await rent.locator('summary').click()
  for (const [opener, title] of [
    [rent.getByRole('button', { name: 'Adjust Rent' }), 'Adjust your plan'],
    [rent.getByRole('button', { name: 'Match activity' }), 'Match recorded activity'],
    [active.getByRole('button', { name: 'Move an allowance' }), 'Move an allowance'],
    [active.getByRole('button', { name: 'Category limits' }), 'Choose category limits'],
  ] as const) {
    await opener.click()
    const dialog = page.getByRole('dialog', { name: title })
    await auditSheet(page, dialog, title.toLowerCase())
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)
  }
})

test('Budget setup workflows pass the leftover audit and axe', async ({ page }) => {
  const fixture = workflowReplies()
  const draft = {
    currency: 'AUD', timezone: 'Australia/Sydney', frequency: 'monthly', start_date: '2026-11-01',
    anchor: null, account_ids: [], destination_account_ids: [], income_cents: 68_000, opening_drawdown_cents: 0,
    lines: [{ id: fixture.expected.lineId, kind: 'everyday', name: 'Fixture everyday', allocation_cents: 43_250, opening_cents: 0 }],
  }
  await signInForConsole(page, true, undefined, (resource, request, fallback) => {
    const response = fixture.reply(resource, request, fallback)
    if (resource !== 'query-budget') return response
    if (request.postDataJSON()?.action === 'draft') return { json: {
      draft, draft_version: '1', source_revision: 'fixture-revision', method: 'budget-foundation-v1', stale: false,
    } }
    return response?.json && 'future_template' in response.json
      ? { json: { ...response.json, plan: null, period: null, lines: [], actuals: null, details: null } }
      : response
  }, 'fresh')
  await page.goto(new URL('/budget', dashboard).href)
  const entry = layer(page).getByRole('region', { name: 'A plan that starts with you' })
  await expect(entry).toBeVisible()
  await auditConsoleChrome(layer(page), 'budget setup entry')
  await checkAxe(page)

  await layer(page).getByRole('button', { name: 'Review saved draft' }).click()
  const savedDraft = page.getByRole('dialog', { name: 'Review saved setup draft' })
  await auditSheet(page, savedDraft, 'saved setup draft')
  await page.keyboard.press('Escape')
  await expect(savedDraft).toHaveCount(0)

  await entry.getByRole('button', { name: 'Continue saved draft' }).click()
  const editor = page.getByRole('dialog', { name: 'Build your budget' })
  await auditSheet(page, editor, 'manual budget setup')
  await page.keyboard.press('Escape')
  await expect(editor).toHaveCount(0)
  await auditConsoleChrome(layer(page), 'budget setup resume')
  await checkAxe(page)

  page.once('dialog', prompt => prompt.accept())
  await layer(page).getByRole('button', { name: 'Discard unsaved setup' }).click()
  await expect(entry).toBeVisible()

  await entry.getByRole('button', { name: 'Help me build a budget' }).click()
  const assistance = page.getByRole('dialog', { name: 'Help me build a budget' })
  await auditSheet(page, assistance, 'assisted budget setup')
  await page.keyboard.press('Escape')
  await expect(assistance).toHaveCount(0)
  await expect(layer(page).getByRole('button', { name: 'Continue history review' })).toBeVisible()
  await auditConsoleChrome(layer(page), 'budget assistance resume')
  await checkAxe(page)
})
