import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page, type Request } from '@playwright/test'
import { auditConsoleChrome } from './fixtures/console-leftovers'
import { planReplies } from './fixtures/console-plan'
import { dashboard, signInForConsole, submitSignIn } from './fixtures/console-review'
import { budgetLimitFixtures, withBudgetLimits, workflowReplies } from './fixtures/console-workflow-replies'

const layer = (page: Page) => page.locator('.console-route-layer:not([inert])')
const topbar = (page: Page) => page.locator('.console-topbar')
const home = (page: Page) => layer(page).locator('.console-home')
const settingsBtn = (page: Page) => topbar(page).getByRole('button', { name: 'Settings', exact: true })
const centreTrigger = (page: Page) => topbar(page).getByRole('button', { name: 'Control Centre', exact: true })
const centre = (page: Page) => page.getByRole('dialog', { name: 'Control Centre' })

async function settle(root: Locator) {
  await root.evaluate(node => Promise.all(
    node.getAnimations({ subtree: true })
      .filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity)
      .map(animation => animation.finished.catch(() => undefined)),
  ))
}

async function axe(page: Page, label: string) {
  const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  expect(result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), label).toEqual([])
}

async function selectSection(page: Page, toolbarName: string, order: readonly string[], target: string) {
  const toolbar = home(page).getByRole('toolbar', { name: toolbarName })
  const active = toolbar.locator('.console-section[data-active="true"]')
  const from = order.indexOf((await active.getAttribute('aria-label'))!)
  const to = order.indexOf(target)
  await active.focus()
  for (let i = from; i !== to; i += to > from ? 1 : -1) {
    await page.keyboard.press(to > from ? 'ArrowRight' : 'ArrowLeft')
  }
  await expect(toolbar.getByRole('button', { name: target, exact: true })).toHaveAttribute('aria-pressed', 'true')
  await settle(home(page))
}

function settingsReplies({ failCallsign = false }: { failCallsign?: boolean } = {}) {
  const workflow = workflowReplies()
  let callsign = 'Reviewer'
  return (resource: string, request: Request, fallback: unknown) => {
    if (resource === 'profiles') return { json: { callsign, deletion_scheduled_at: null } }
    if (resource === 'update-callsign') {
      if (failCallsign) return { status: 500, json: { error: 'Fixture callsign failure' } }
      const body = request.postDataJSON() as { callsign?: string } | null
      if (body?.callsign) callsign = body.callsign
      return { json: { ok: true } }
    }
    if (resource === 'user_sessions') {
      return {
        json: [{
          id: 'session-1',
          user_agent: 'Halcyon Desktop Browser',
          ip: '198.51.100.14',
          created_at: '2026-11-20T01:00:00Z',
          last_seen_at: '2026-11-22T03:30:00Z',
          revoked_at: null,
        }],
      }
    }
    if (resource === 'audit_log') {
      return {
        json: [{
          id: 42,
          occurred_at: '2026-11-22T03:15:00Z',
          action: 'profile.callsign_updated',
          target_type: 'profile',
          target_id: '47800c24-353a-46d7-ba4f-3b28e367f51f',
          ip: '198.51.100.14',
          metadata: {},
        }],
      }
    }
    return workflow.reply(resource, request, fallback)
  }
}

test('Settings cards render in Console glass with ConsolePills appearance, controls, audits and Classic round-trip', async ({ page }) => {
  await signInForConsole(page, true, undefined, settingsReplies(), 'fresh')
  await settingsBtn(page).click()

  const view = layer(page)
  await expect(view.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible()
  await expect(view.locator('.glass')).toHaveCount(0)

  // Every visible Settings card renders on a ConsoleModule glass surface, and admin-only Security log stays hidden for non-admin sessions.
  for (const title of ['Appearance', 'Effects and navigation', 'Sound', 'Profile', 'Password', 'Email', 'Active sessions', 'Your data']) {
    const region = view.getByRole('region', { name: title })
    await expect(region).toBeVisible()
    await expect(region).toHaveAttribute('data-console-surface', 'hub')
  }
  await expect(view.getByRole('region', { name: 'Security log' })).toHaveCount(0)

  // Appearance renders as ConsolePills with Console selected and Classic available.
  const appearanceGroup = view.getByRole('group', { name: 'Appearance' })
  await expect(appearanceGroup).toHaveClass(/console-pills/)
  await expect(appearanceGroup.getByRole('button', { name: 'Console', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(appearanceGroup.getByRole('button', { name: 'Classic', exact: true })).toHaveAttribute('aria-pressed', 'false')

  // Active sessions renders formatted day-first timestamps without ISO/US dates.
  await expect(view.getByRole('region', { name: 'Active sessions' })).toContainText('Halcyon Desktop Browser')
  await expect(view.getByRole('region', { name: 'Active sessions' })).toContainText('22 Nov 2026')

  await settle(view)
  await auditConsoleChrome(view, 'Settings Console glass')
  await axe(page, 'Settings Console glass')

  // Callsign edit preserves save and cancel behaviour.
  await view.getByRole('button', { name: 'Edit callsign' }).click()
  const callsignInput = view.getByRole('textbox', { name: 'Callsign' })
  await expect(callsignInput).toBeFocused()
  await callsignInput.fill('Navigator')
  await view.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(view.getByRole('region', { name: 'Profile' })).toContainText('Navigator')

  // Delete confirmation stays disabled until DELETE is entered.
  const deleteBtn = view.getByRole('button', { name: 'Delete my account' })
  await expect(deleteBtn).toBeDisabled()
  await view.getByRole('textbox', { name: 'Type DELETE to confirm' }).fill('DELETE')
  await expect(deleteBtn).toBeEnabled()
  await view.getByRole('textbox', { name: 'Type DELETE to confirm' }).fill('')

  // Switch to Classic via ConsolePills, verify persistence across reload, Classic dark mode, and return to Console.
  await appearanceGroup.getByRole('button', { name: 'Classic', exact: true }).click()
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'console')
  await expect(page.getByRole('switch', { name: 'Dark mode' })).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('halcyon-appearance'))).toBe('classic')
  await page.getByRole('switch', { name: 'Dark mode' }).click()
  await expect(page.locator('html')).toHaveClass(/\bdark\b/)

  await page.reload()
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'console')
  await expect(page.locator('html')).toHaveClass(/\bdark\b/)
  await expect(page.getByRole('switch', { name: 'Dark mode' })).toHaveAttribute('aria-checked', 'true')

  await page.getByRole('button', { name: 'Switch to Console' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'console')
  expect(await page.evaluate(() => localStorage.getItem('halcyon-appearance'))).toBe('console')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'console')
})

test('Control Centre renders glass notice and status cards, preserves quiet alerts with errors, and restores focus', async ({ page }) => {
  await signInForConsole(page, true, undefined, settingsReplies({ failCallsign: true }), 'fresh')

  await centreTrigger(page).click()
  const dialog = centre(page)
  await expect(dialog).toBeVisible()
  const notices = dialog.getByRole('group', { name: 'Notices' })
  await expect(notices.getByRole('button')).toHaveCount(2)

  // Every notice card uses Console glass (data-console-surface="hub").
  for (const notice of await notices.getByRole('button').all()) {
    await expect(notice).toHaveAttribute('data-console-surface', 'hub')
  }
  await settle(dialog)
  await auditConsoleChrome(dialog, 'Control Centre glass notices')
  await axe(page, 'Control Centre glass notices')

  // Enable Quiet alerts and close with Escape; focus returns to the trigger.
  const quietBtn = dialog.getByRole('button', { name: 'Quiet alerts', exact: true })
  await quietBtn.click()
  await expect(quietBtn).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(centreTrigger(page)).toBeFocused()

  // Quiet alerts suppresses routine toasts but still surfaces genuine error toasts.
  await settingsBtn(page).click()
  await layer(page).getByRole('button', { name: 'Edit callsign' }).click()
  await layer(page).getByRole('textbox', { name: 'Callsign' }).fill('Failed update')
  await layer(page).getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByText('Error updating callsign')).toBeVisible()
})

test('Home Budget, Goals and Bills cards show IconChip treatments and reconcile with destination hubs', async ({ page }) => {
  const plan = planReplies({ goals: true, bills: true })
  const budget = withBudgetLimits(workflowReplies().reply, budgetLimitFixtures)
  await signInForConsole(page, true, undefined, (resource, request, fallback) => {
    if (resource === 'query-budget') return budget(resource, request, fallback)
    return plan.reply(resource, request, fallback)
  }, 'fresh')

  // Reconcile Overview net worth between Home and Overview hub.
  const overviewNetWorth = await home(page).locator('.console-hero-amount').textContent()
  await selectSection(page, 'Money sections', ['Overview', 'Accounts', 'Income', 'Spending', 'Budget'], 'Overview')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/dashboard\?hub=overview$/)
  await expect(layer(page).locator('.console-expanded-hero .console-hero-amount')).toHaveText(overviewNetWorth!)
  await layer(page).getByRole('button', { name: 'Back to Home' }).click()

  // Open Budget to populate session workspace, then verify Home Budget IconChip cards.
  await selectSection(page, 'Money sections', ['Overview', 'Accounts', 'Income', 'Spending', 'Budget'], 'Budget')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/budget$/)
  await expect(layer(page).getByRole('region', { name: 'Categories' })).toContainText('Groceries')
  await layer(page).getByRole('button', { name: 'Back to Home' }).click()

  const budgetCards = home(page).locator('[data-budget-home-card]')
  await expect(budgetCards).toHaveCount(4)
  await expect(budgetCards.first().locator('.console-icon-chip')).toHaveCount(1)
  await expect(budgetCards.first()).toContainText('Groceries')
  await expect(budgetCards.first()).toContainText('69%')
  await settle(home(page))
  await auditConsoleChrome(home(page), 'Home Budget IconChip cards')
  await axe(page, 'Home Budget IconChip cards')

  // Switch to Plan row, open Goals to populate and reconcile, then inspect Goal Home cards with IconChip.
  await home(page).getByRole('tab', { name: 'Plan', exact: true }).click()
  await selectSection(page, 'Plan sections', ['Goals', 'Bills'], 'Goals')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/goals$/)
  const goalsAmount = layer(page).locator('.console-expanded-hero .console-hero-amount')
  await expect(goalsAmount).toContainText('$')
  const goalsHero = await goalsAmount.textContent()
  await layer(page).getByRole('button', { name: 'Back to Home' }).click()

  await expect(home(page).locator('.console-hero-amount')).toHaveText(goalsHero!)
  const goalCards = home(page).locator('[data-goal-home-card]')
  await expect(goalCards.first()).toBeVisible()
  await expect(goalCards.first().locator('.console-icon-chip')).toHaveCount(1)
  await settle(home(page))
  await auditConsoleChrome(home(page), 'Home Goals IconChip cards')
  await axe(page, 'Home Goals IconChip cards')

  // Open Bills to populate and reconcile, then inspect Bill Home cards with IconChip.
  await selectSection(page, 'Plan sections', ['Goals', 'Bills'], 'Bills')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/bills$/)
  const billsAmount = layer(page).locator('.console-expanded-hero .console-hero-amount')
  await expect(billsAmount).toContainText('$')
  const billsHero = await billsAmount.textContent()
  await layer(page).getByRole('button', { name: 'Back to Home' }).click()

  await expect(home(page).locator('.console-hero-amount')).toHaveText(billsHero!)
  const billCards = home(page).locator('[data-bill-home-card]')
  await expect(billCards.first()).toBeVisible()
  await expect(billCards.first().locator('.console-icon-chip')).toHaveCount(1)
  await expect(billCards.first().locator('.console-card-emblem')).toHaveCount(0)
  await settle(home(page))
  await auditConsoleChrome(home(page), 'Home Bills IconChip cards')
  await axe(page, 'Home Bills IconChip cards')
})

test('balance redaction persists before first paint across reloads, reopen, themes and sign-out until disabled', async ({ page }) => {
  // Record on every document load whether `.redacted` was already present before React mounts `#root`.
  await page.addInitScript(() => {
    const win = window as unknown as { __redactedBeforeMount?: boolean; __sawUnredactedDollar?: boolean }
    let checkedMount = false
    const observer = new MutationObserver(() => {
      const root = document.getElementById('root')
      if (!checkedMount && root && root.childNodes.length > 0) {
        checkedMount = true
        win.__redactedBeforeMount = document.documentElement.classList.contains('redacted')
      }
      if (localStorage.getItem('halcyon-redact-balances') === 'true' && root && /\$[\d,]+/.test(root.textContent ?? '')) {
        win.__sawUnredactedDollar = true
      }
    })
    observer.observe(document, { childList: true, subtree: true })
  })

  await signInForConsole(page, true, undefined, settingsReplies(), 'fresh')

  // Default when unset: balances are visible.
  expect(await page.evaluate(() => localStorage.getItem('halcyon-redact-balances'))).toBeNull()
  await expect(home(page).locator('.console-hero-amount')).toContainText('$')

  // Enable balance redaction in Settings.
  await settingsBtn(page).click()
  const redactSwitch = layer(page).getByRole('switch', { name: 'Redact balances' })
  await expect(redactSwitch).toHaveAttribute('aria-checked', 'false')
  await redactSwitch.click()
  await expect(redactSwitch).toHaveAttribute('aria-checked', 'true')
  expect(await page.evaluate(() => localStorage.getItem('halcyon-redact-balances'))).toBe('true')

  // Hard reload Overview hub: `.redacted` is applied pre-paint with zero unredacted flash, charts/meters/a11y tree hidden.
  await page.goto(new URL('/dashboard?hub=overview', dashboard).href)
  await expect(layer(page).getByText('Net worth values are hidden.')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { __redactedBeforeMount?: boolean }).__redactedBeforeMount)).toBe(true)
  expect(await page.evaluate(() => (window as unknown as { __sawUnredactedDollar?: boolean }).__sawUnredactedDollar)).toBeUndefined()
  await expect(layer(page)).not.toContainText(/\$[\d,]+/)
  await expect(layer(page).locator('.console-plot-scrubber, .console-chart-values, .console-ring svg, .console-meter')).toHaveCount(0)

  // Open transaction drawer under persisted redaction and confirm it hides amounts too.
  await layer(page).locator('.console-overview-secondary button.console-row').first().click()
  const drawer = page.getByRole('dialog')
  await expect(drawer).toBeVisible()
  await expect(drawer).toContainText('Hidden')
  await expect(drawer).not.toContainText(/\$[\d,]+/)
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)

  // Reopen in a second tab of the same browser profile: preference persists before first paint
  // and synchronises live when toggled in the first tab.
  const secondTab = await page.context().newPage()
  await secondTab.goto(new URL('/dashboard', dashboard).href)
  await expect(secondTab.locator('.console-home .console-hero-amount')).toHaveText('Hidden')
  await expect(secondTab.locator('.console-home')).not.toContainText(/\$[\d,]+/)

  // Toggle redaction OFF in Tab 1 while Tab 2 stays open -> Tab 2 updates live via storage event.
  await settingsBtn(page).click()
  await layer(page).getByRole('switch', { name: 'Redact balances' }).click()
  await expect(secondTab.locator('.console-home .console-hero-amount')).toContainText('$')

  // Toggle redaction back ON in Tab 1 -> Tab 2 hides balances live again.
  await layer(page).getByRole('switch', { name: 'Redact balances' }).click()
  await expect(secondTab.locator('.console-home .console-hero-amount')).toHaveText('Hidden')
  await expect(secondTab.locator('.console-home')).not.toContainText(/\$[\d,]+/)
  await secondTab.close()

  // Theme switch (Console -> Classic -> reload -> Console) preserves hidden-balances preference.
  await layer(page).getByRole('group', { name: 'Appearance' }).getByRole('button', { name: 'Classic', exact: true }).click()
  await expect(page.locator('html')).toHaveClass(/\bredacted\b/)
  await expect(page.getByRole('switch', { name: 'Redact balances' })).toHaveAttribute('aria-checked', 'true')
  await page.reload()
  await expect(page.locator('html')).toHaveClass(/\bredacted\b/)
  await expect(page.getByRole('switch', { name: 'Redact balances' })).toHaveAttribute('aria-checked', 'true')
  await page.getByRole('button', { name: 'Switch to Console' }).click()
  await expect(page.locator('html')).toHaveClass(/\bredacted\b/)

  // Sign out and sign back in: preference remains active until explicitly disabled.
  await layer(page).getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  await submitSignIn(page)
  await expect(page.locator('html')).toHaveClass(/\bredacted\b/)
  await expect(layer(page).getByRole('switch', { name: 'Redact balances' })).toHaveAttribute('aria-checked', 'true')

  // Explicitly disable redaction and confirm balances return and stay visible after reload.
  await layer(page).getByRole('switch', { name: 'Redact balances' }).click()
  await expect(layer(page).getByRole('switch', { name: 'Redact balances' })).toHaveAttribute('aria-checked', 'false')
  expect(await page.evaluate(() => localStorage.getItem('halcyon-redact-balances'))).toBe('false')
  await page.goto(new URL('/dashboard', dashboard).href)
  await expect(home(page).locator('.console-hero-amount')).toContainText('$')
})

test('Console Settings preserves password, email, active sessions, admin audit log, data export and delete-account workflows', async ({ page }) => {
  const origin = process.env.CONSOLE_REVIEW_ORIGIN ?? 'http://127.0.0.1:5320'
  const cors = {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, PUT, HEAD, OPTIONS',
    'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info, x-supabase-api-version, prefer, range, range-unit, accept-profile, content-profile',
  }
  const calls = {
    passwordUpdates: 0,
    emailUpdates: 0,
    logoutOthers: 0,
    revokeRecords: 0,
    deleteAccount: 0,
  }
  let failRevokeRecords = false
  let failDeleteAccount = true
  let failEmailUpdate = false
  let delayNextUserUpdate = false

  // Provide an isolated fictional admin session with an email identity so Password rotation and Security log both mount.
  const fixtureExpiry = Date.parse('2099-01-01T00:00:00Z') / 1000
  const adminUser = {
    id: '47800c24-353a-46d7-ba4f-3b28e367f51f',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'console-review@example.invalid',
    app_metadata: { admin: true },
    user_metadata: {},
    identities: [{ id: 'id-email', user_id: '47800c24-353a-46d7-ba4f-3b28e367f51f', identity_data: {}, provider: 'email', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' }],
  }
  const adminSession = {
    access_token: [{ alg: 'HS256', typ: 'JWT' }, { sub: adminUser.id, role: 'authenticated', exp: fixtureExpiry }]
      .map(value => Buffer.from(JSON.stringify(value)).toString('base64url')).join('.') + '.fictional',
    refresh_token: 'console-fixture-refresh',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: fixtureExpiry,
    user: adminUser,
  }

  await page.route('http://127.0.0.1:54321/auth/v1/**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'OPTIONS') {
      return route.fulfill({ status: 204, headers: { ...cors, 'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? cors['access-control-allow-headers'] } })
    }
    if (url.pathname === '/auth/v1/token') {
      const credentials = request.postDataJSON() as { email?: string; password?: string } | null
      if (credentials?.email === 'console-review@example.invalid' && credentials?.password === 'fictional-password-not-a-credential') {
        return route.fulfill({ headers: cors, json: adminSession })
      }
      return route.fulfill({ status: 400, headers: cors, json: { message: 'Invalid login credentials' } })
    }
    if (url.pathname === '/auth/v1/user' && request.method() === 'PUT') {
      const body = request.postDataJSON() as { password?: string; email?: string } | null
      if (delayNextUserUpdate) {
        delayNextUserUpdate = false
        await new Promise(resolve => setTimeout(resolve, 250))
      }
      if (body?.password) {
        calls.passwordUpdates++
        return route.fulfill({ headers: cors, json: adminUser })
      }
      if (body?.email) {
        calls.emailUpdates++
        if (failEmailUpdate) return route.fulfill({ status: 429, headers: cors, json: { message: 'Too many requests' } })
        return route.fulfill({ headers: cors, json: adminUser })
      }
    }
    if (url.pathname === '/auth/v1/logout') {
      if (url.searchParams.get('scope') === 'others') calls.logoutOthers++
      return route.fulfill({ status: 204, headers: cors })
    }
    return route.fallback()
  })

  const baseReplies = settingsReplies()
  await signInForConsole(page, true, undefined, (resource, request, fallback) => {
    if (resource === 'revoke-other-session-records') {
      calls.revokeRecords++
      if (failRevokeRecords) return { status: 500, json: { error: 'Fixture revoke error' } }
      return { json: { ok: true } }
    }
    if (resource === 'delete-user-account') {
      calls.deleteAccount++
      const body = request.postDataJSON() as { confirm?: string } | null
      if (body?.confirm !== 'DELETE') return { status: 400, json: { error: 'Missing confirmation' } }
      if (failDeleteAccount) return { status: 500, json: { error: 'Fixture delete error' } }
      return { json: { ok: true } }
    }
    return baseReplies(resource, request, fallback)
  }, 'fresh')

  await settingsBtn(page).click()
  const view = layer(page)

  // Admin-only Security log renders on ConsoleModule glass with formatted timestamps and passes leftover/axe audits.
  const securityLog = view.getByRole('region', { name: 'Security log' })
  await expect(securityLog).toBeVisible()
  await expect(securityLog).toHaveAttribute('data-console-surface', 'hub')
  await expect(securityLog).toContainText('profile.callsign_updated')
  await expect(securityLog).toContainText('22 Nov 2026')
  await settle(view)
  await auditConsoleChrome(view, 'Settings admin glass with Password form')
  await axe(page, 'Settings admin glass with Password form')

  // Password validation, mismatch warning, wrong current password error, and duplicate-guarded rotation.
  const passwordRegion = view.getByRole('region', { name: 'Password' })
  const changePwBtn = passwordRegion.getByRole('button', { name: 'Change password' })
  await expect(changePwBtn).toBeDisabled()
  await passwordRegion.getByLabel('Current password').fill('wrong-password')
  await passwordRegion.getByLabel('New password', { exact: true }).fill('short')
  await passwordRegion.getByLabel('Confirm new password').fill('different')
  await expect(passwordRegion).toContainText('Use at least 12 characters.')
  await expect(passwordRegion).toContainText('Passwords do not match.')
  await expect(changePwBtn).toBeDisabled()

  await passwordRegion.getByLabel('New password', { exact: true }).fill('new-fictional-passphrase-2026')
  await passwordRegion.getByLabel('Confirm new password').fill('new-fictional-passphrase-2026')
  await expect(changePwBtn).toBeEnabled()
  await changePwBtn.click()
  await expect(page.getByText('Current password is incorrect.')).toBeVisible()
  expect(calls.passwordUpdates).toBe(0)

  await passwordRegion.getByLabel('Current password').fill('fictional-password-not-a-credential')
  delayNextUserUpdate = true
  await changePwBtn.click()
  await expect(passwordRegion.getByRole('button', { name: /Changing password/ })).toBeDisabled()
  await expect(page.getByText('Password updated')).toBeVisible()
  expect(calls.passwordUpdates).toBe(1)
  expect(calls.logoutOthers).toBe(1)
  await expect(passwordRegion.getByLabel('Current password')).toHaveValue('')

  // Email change: same-email no-op, error handling, and duplicate-guarded confirmation send.
  const emailRegion = view.getByRole('region', { name: 'Email' })
  const changeEmailBtn = emailRegion.getByRole('button', { name: 'Change email' })
  await expect(changeEmailBtn).toBeDisabled()
  await emailRegion.getByLabel('New email address').fill('console-review@example.invalid')
  await changeEmailBtn.click()
  expect(calls.emailUpdates).toBe(0)

  failEmailUpdate = true
  await emailRegion.getByLabel('New email address').fill('updated-review@example.invalid')
  await changeEmailBtn.click()
  await expect(page.getByText('Too many requests. Wait a moment and try again.')).toBeVisible()
  expect(calls.emailUpdates).toBe(1)

  failEmailUpdate = false
  delayNextUserUpdate = true
  await changeEmailBtn.click()
  await expect(emailRegion.getByRole('button', { name: /Sending confirmation/ })).toBeDisabled()
  await expect(page.getByText('Confirmation sent', { exact: true })).toBeVisible()
  expect(calls.emailUpdates).toBe(2)
  await expect(emailRegion.getByLabel('New email address')).toHaveValue('')

  // Active sessions: error handling on revoke-other-session-records, then success.
  const sessionsRegion = view.getByRole('region', { name: 'Active sessions' })
  failRevokeRecords = true
  await sessionsRegion.getByRole('button', { name: 'Sign out all other devices' }).click()
  await expect(page.getByText('Sessions were signed out, but the session list could not update')).toBeVisible()
  expect(calls.revokeRecords).toBe(1)

  failRevokeRecords = false
  await sessionsRegion.getByRole('button', { name: 'Sign out all other devices' }).click()
  await expect(page.getByText('Other devices signed out')).toBeVisible()
  expect(calls.revokeRecords).toBe(2)

  // Account-data actions: JSON export and DELETE-gated account deletion with error then sign-out on success.
  const dataRegion = view.getByRole('region', { name: 'Your data' })
  await dataRegion.getByRole('button', { name: 'Export my data' }).click()
  await expect(page.getByText('Export ready')).toBeVisible()

  const deleteBtn = dataRegion.getByRole('button', { name: 'Delete my account' })
  await expect(deleteBtn).toBeDisabled()
  await dataRegion.getByRole('textbox', { name: 'Type DELETE to confirm' }).fill('delete')
  await expect(deleteBtn).toBeDisabled()
  await dataRegion.getByRole('textbox', { name: 'Type DELETE to confirm' }).fill('DELETE')
  await expect(deleteBtn).toBeEnabled()
  await deleteBtn.click()
  await expect(page.getByText('Could not delete account')).toBeVisible()
  expect(calls.deleteAccount).toBe(1)

  failDeleteAccount = false
  await deleteBtn.click()
  await expect(page).toHaveURL(/\/login$/)
  expect(calls.deleteAccount).toBe(2)
})
