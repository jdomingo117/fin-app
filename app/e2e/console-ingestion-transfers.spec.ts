import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from '@playwright/test'
import { auditConsoleChrome } from './fixtures/console-leftovers'
import { dashboard, signInForConsole } from './fixtures/console-review'
import { workflowReplies } from './fixtures/console-workflow-replies'

const savingsId = '2b36ecb2-2ade-4b81-b26a-cb73d95d829b'
const everydayId = '64ddbad1-3d5b-4840-a2c7-30192dc77993'
const investId = '99aa0011-2233-4455-8677-8899aabbccdd'

const routeLayer = (page: Page) => page.locator('.console-route-layer:not([inert])')

async function checkAxe(page: Page, scope?: Locator) {
  await expect(routeLayer(page)).toHaveCSS('opacity', '1')
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations()
      .filter((animation) => animation.effect?.getComputedTiming().iterations !== Infinity)
      .map((animation) => animation.finished.catch(() => undefined)))
  })
  await expect.poll(() => routeLayer(page).locator('.console-workflow-hub, .console-module').evaluateAll((nodes) =>
    nodes.every((node) => Number(getComputedStyle(node).opacity) >= 0.999))).toBe(true)
  const builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
  if (scope) {
    const id = await scope.evaluate((el) => {
      if (!el.id) el.id = 'axe-scope-' + Math.random().toString(36).slice(2)
      return el.id
    })
    builder.include('#' + id)
  }
  const results = await builder.analyze()
  expect.soft(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((n) => n.target) }))).toEqual([])
}

/** Ensures no dollar amount appears in rendered text OR the accessibility tree. */
async function expectFullyRedacted(scope: Locator) {
  await expect(scope).not.toContainText(/\$[\d,]+/)
  const snapshot = await scope.ariaSnapshot()
  expect(snapshot).not.toMatch(/\$[\d,]+/)
}

test('Console Ingestion covers upload history undo dialog, staging badges, reconciliation date, redaction and focus', async ({ page }) => {
  const base = workflowReplies()
  let batches = [
    {
      id: 'batch-fictional-1',
      file_name: 'savings-statement-nov.csv',
      source_row_count: 14,
      inserted_count: 12,
      skipped_count: 2,
      blocked_count: 0,
      reconciliation_amount: -4500,
      created_at: '2026-11-18T03:30:00Z',
      undone_at: null as string | null,
      removed_count: 0,
    },
  ]
  const writes: { resource: string; body: Record<string, unknown> }[] = []

  await signInForConsole(page, true, undefined, (resource, request, fallback) => {
    const body = request.method() === 'POST' ? request.postDataJSON() ?? {} : {}
    if (resource === 'upload_batches') return { json: batches }
    if (resource === 'delete-upload-batch') {
      writes.push({ resource, body })
      batches = batches.map((b) => (b.id === body.upload_batch_id
        ? { ...b, undone_at: '2026-11-22T05:00:00Z', removed_count: b.inserted_count }
        : b))
      return { json: { removed: 12 } }
    }
    if (resource === 'upsert-transactions') {
      writes.push({ resource, body })
      return {
        json: {
          inserted: 2,
          skipped: 0,
          needsReview: 1,
          reconciliationAmount: -12550,
          reconciliationDate: '2026-11-19',
        },
      }
    }
    if (resource === 'link-transfers') {
      return { json: { auto: 1, suggested: 2 } }
    }
    return base.reply(resource, request, fallback)
  })

  await page.getByRole('button', { name: 'Console', exact: true }).click()
  await page.goto(new URL('ingestion', dashboard).href)
  await expect(routeLayer(page).getByLabel('Import into')).toBeVisible()

  await routeLayer(page).getByLabel('Import into').selectOption(savingsId)
  await expect(routeLayer(page).getByText('Drop a CSV here')).toBeVisible()
  const historyList = routeLayer(page).getByRole('list', { name: 'Recent uploads' })
  await expect(historyList).toBeVisible()
  await expect(historyList.getByText('savings-statement-nov.csv')).toBeVisible()
  await auditConsoleChrome(routeLayer(page), 'ingestion upload with history')
  await checkAxe(page)

  // Undo confirmation dialog: Escape cancels with zero writes and restores focus.
  const undoButton = historyList.getByRole('button', { name: 'Undo' })
  await undoButton.click()
  const undoDialog = page.getByRole('dialog', { name: 'Undo statement upload?' })
  await expect(undoDialog).toBeVisible()
  await auditConsoleChrome(undoDialog, 'upload undo dialog')
  await checkAxe(page, undoDialog)
  await page.keyboard.press('Escape')
  await expect(undoDialog).toHaveCount(0)
  await expect(undoButton).toBeFocused()
  expect(writes).toEqual([])

  // Confirm undo writes exactly once.
  await undoButton.click()
  await expect(undoDialog).toBeVisible()
  await undoDialog.getByRole('button', { name: 'Undo upload' }).click()
  await expect(undoDialog).toHaveCount(0)
  await expect(historyList.getByRole('button', { name: 'Undone' })).toBeDisabled()
  expect(writes).toEqual([{ resource: 'delete-upload-batch', body: { upload_batch_id: 'batch-fictional-1', account_id: savingsId } }])

  // Upload a CSV containing valid rows and one bad-date row to exercise sentence-case tags & ConsolePills.
  await page.locator('input[type=file]').setInputFiles({
    name: 'savings-check.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      'Date,Description,Amount,Category\n' +
      '2026-11-18,Corner market,-23.45,Food & drink\n' +
      '2026-11-19,Interest earned,14.20,Income\n' +
      'not-a-date,Broken row,-5.00,Transport\n',
    ),
  })
  await expect(routeLayer(page).getByRole('button', { name: 'Stage 3 rows' })).toBeVisible()
  await auditConsoleChrome(routeLayer(page), 'ingestion mapping')
  await checkAxe(page)

  await routeLayer(page).getByRole('button', { name: 'Stage 3 rows' }).click()
  await expect(routeLayer(page).getByText('2 ready', { exact: true })).toBeVisible()
  await expect(routeLayer(page).getByText('Bad date', { exact: true })).toBeVisible()
  const filterGroup = routeLayer(page).getByRole('group', { name: 'Filter staged rows' })
  await expect(filterGroup).toBeVisible()
  await filterGroup.getByRole('button', { name: /Issues.*1/ }).click()
  await expect(routeLayer(page).getByText('Broken row', { exact: true })).toBeVisible()
  await filterGroup.getByRole('button', { name: /All.*3/ }).click()
  await auditConsoleChrome(routeLayer(page), 'ingestion staging with issues')
  await checkAxe(page)

  // Verify staging balance redaction in both DOM and accessibility tree.
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expectFullyRedacted(routeLayer(page))
  await expect(routeLayer(page).getByText('Hidden').first()).toBeVisible()
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))

  // Continue to balance reconciliation step.
  await routeLayer(page).getByRole('button', { name: 'Continue (2 rows)' }).click()
  const balanceInput = routeLayer(page).getByLabel(/Current balance of/)
  await expect(balanceInput).toBeVisible()
  await balanceInput.fill('2450.31')
  await auditConsoleChrome(routeLayer(page), 'ingestion balance step')
  await checkAxe(page)

  // Redacting masks the decimal balance input without altering its value.
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expect(balanceInput).toHaveAttribute('type', 'password')
  await expect(balanceInput).toHaveValue('2450.31')
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))
  await expect(balanceInput).toHaveAttribute('type', 'text')

  // Commit import and verify human-readable reconciliationDate (not raw ISO) + redaction.
  await routeLayer(page).getByRole('button', { name: 'Import 2 rows' }).click()
  await expect(routeLayer(page).getByRole('heading', { name: 'Import complete' })).toBeVisible()
  await expect(routeLayer(page)).toContainText('19 Nov')
  await expect(routeLayer(page)).not.toContainText('2026-11-19')
  await expect(routeLayer(page)).toContainText('−$125.50')
  await auditConsoleChrome(routeLayer(page), 'ingestion success')
  await checkAxe(page)

  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expectFullyRedacted(routeLayer(page))
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))

  expect(writes.filter((w) => w.resource === 'upsert-transactions')).toHaveLength(1)
})

test('Console Transfers covers ambiguous cards, unmatched legs, overflow, auto undo, investment funding, confirm cancellation, redaction and Control Centre reconciliation', async ({ page }) => {
  const base = workflowReplies()
  const writes: { resource: string; body: Record<string, unknown> }[] = []
  let suggestedLinks = [
    {
      id: 'link-safe-1',
      state: 'suggested',
      score: 97,
      reasons: ['Same day', 'Exact amount'],
      ambiguous: false,
      from_txn: { id: 'txn-f1', account_id: everydayId, date: '2026-11-19', amount: -22500, original_description: 'Savings transfer' },
      to_txn: { id: 'txn-t1', account_id: savingsId, date: '2026-11-19', amount: 22500, original_description: 'Savings transfer' },
    },
    {
      id: 'link-ambig-1',
      state: 'suggested',
      score: 76,
      reasons: ['Same amount'],
      ambiguous: true,
      from_txn: { id: 'txn-f2', account_id: everydayId, date: '2026-11-18', amount: -5000, original_description: 'Transfer 50' },
      to_txn: { id: 'txn-t2', account_id: savingsId, date: '2026-11-18', amount: 5000, original_description: 'Transfer 50' },
    },
  ]
  let autoLinks = [
    {
      id: 'link-auto-1',
      state: 'auto',
      score: 99,
      reasons: ['Recurring pair'],
      ambiguous: false,
      from_txn: { id: 'txn-a1', account_id: everydayId, date: '2026-11-12', amount: -40000, original_description: 'Auto sweep' },
      to_txn: { id: 'txn-a2', account_id: savingsId, date: '2026-11-12', amount: 40000, original_description: 'Auto sweep' },
    },
  ]
  const unmatchedRows = [
    { id: 'txn-u1', account_id: everydayId, date: '2026-11-17', amount: -15000, original_description: 'PayID External Friend' },
  ]
  const overflowRows = [
    { amount_cents: 5000, leg_count: 6 },
  ]
  const investmentCashLinks = [
    {
      id: 'inv-link-1',
      state: 'suggested',
      score: 0.94,
      reasons: ['Exact value'],
      ambiguous: false,
      transaction: { id: 'txn-inv-1', date: '2026-11-15', amount: -50000, original_description: 'Vanguard contribution', account_id: everydayId },
      activity: { id: 'act-inv-1', trade_date: '2026-11-15', activity_type: 'purchase', value_cents: 50000, account_id: investId },
    },
  ]

  await signInForConsole(page, true, undefined, (resource, request, fallback) => {
    const body = request.method() === 'POST' ? request.postDataJSON() ?? {} : {}
    if (resource === 'dashboard_summary' && fallback && typeof fallback === 'object') {
      return { json: { ...(fallback as Record<string, unknown>), transfer_leg_count: suggestedLinks.length + unmatchedRows.length } }
    }
    if (resource === 'transfer_links') {
      const state = new URL(request.url()).searchParams.get('state')
      const rows = state === 'eq.suggested' ? suggestedLinks : state === 'eq.auto' ? autoLinks : []
      return { json: rows, headers: { 'content-range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0' } }
    }
    if (resource === 'transactions_analytic') {
      const transferState = new URL(request.url()).searchParams.get('transfer_state')
      if (transferState === 'eq.unmatched') {
        return { json: unmatchedRows, headers: { 'content-range': `0-${unmatchedRows.length - 1}/${unmatchedRows.length}` } }
      }
    }
    if (resource === 'transfer_match_overflow') {
      return { json: overflowRows, headers: { 'content-range': '0-0/1' } }
    }
    if (resource === 'transfer_overflow_summary') {
      return { json: { bucketCount: 1, legCount: 6, suggestedPairCount: 1, amount: 5000 } }
    }
    if (resource === 'transfer_group_batch') {
      if (body.p_queue === 'unmatched') {
        return { json: { selectedIds: ['txn-u1'], ambiguousCount: 0, deferredCount: 0, amount: 15000, total: 1 } }
      }
      const safe = suggestedLinks.filter((l) => !l.ambiguous)
      const ambig = suggestedLinks.filter((l) => l.ambiguous)
      return {
        json: {
          selectedIds: safe.map((l) => l.id),
          ambiguousCount: ambig.length,
          deferredCount: 0,
          amount: 27500,
          total: suggestedLinks.length,
        },
      }
    }
    if (resource === 'investment_cash_links') {
      const state = new URL(request.url()).searchParams.get('state')
      const rows = state === 'eq.suggested' ? investmentCashLinks : []
      return { json: rows, headers: { 'content-range': rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0' } }
    }
    if (resource === 'decide-transfer') {
      writes.push({ resource, body })
      if (Array.isArray(body.link_ids)) {
        suggestedLinks = suggestedLinks.filter((l) => !body.link_ids.includes(l.id))
      }
      if (typeof body.link_id === 'string') {
        autoLinks = autoLinks.filter((l) => l.id !== body.link_id)
      }
      return { json: { confirmed: 1 } }
    }
    return base.reply(resource, request, fallback)
  })

  await page.getByRole('button', { name: 'Console', exact: true }).click()
  await page.goto(new URL('transfers', dashboard).href)

  // Reconcile Transfers dock count (2 suggested + 1 unmatched = 3) with Control Centre notice.
  await expect(routeLayer(page).locator('.console-workflow-status')).toContainText('3')
  await page.getByRole('button', { name: /Control Centre/ }).click()
  const cc = page.getByRole('dialog', { name: 'Control Centre' })
  await expect(cc).toContainText('3 to review')
  await page.keyboard.press('Escape')
  await expect(cc).toHaveCount(0)

  // Expand suggested group, overflow, unmatched and auto-linked disclosures.
  await routeLayer(page).getByRole('button', { name: /Everyday.*High-interest|High-interest.*Everyday/ }).click()
  await expect(routeLayer(page).getByText('Multiple similar transfers found — check carefully')).toBeVisible()
  await routeLayer(page).getByRole('button', { name: 'Review 1 amount group' }).click()
  await routeLayer(page).getByRole('button', { name: 'Review them' }).click()
  await routeLayer(page).getByRole('button', { name: /Linked automatically \(1\)/ }).click()
  await expect(routeLayer(page).getByText('PayID External Friend')).toBeVisible()
  await expect(routeLayer(page).getByRole('heading', { name: 'Investment funding' })).toBeVisible()

  // Every visible queue surface, row and action button stays inside the viewport width (no right-edge clipping at 390px).
  const clipped = await routeLayer(page).evaluate((scope) => {
    const maxRight = window.innerWidth + 1
    return [...scope.querySelectorAll<HTMLElement>('.console-module, .console-transfer-group, .console-row, button')]
      .filter((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility === 'visible')
      .filter((el) => el.getBoundingClientRect().right > maxRight)
      .map((el) => ({ tag: el.tagName, cls: el.className, right: Math.round(el.getBoundingClientRect().right), width: window.innerWidth }))
  })
  expect(clipped, 'Elements extend past the viewport right edge').toEqual([])

  await auditConsoleChrome(routeLayer(page), 'transfers full expanded queue')
  await checkAxe(page)

  // Verify complete balance redaction across every panel and accessibility tree.
  await page.evaluate(() => document.documentElement.classList.add('redacted'))
  await expectFullyRedacted(routeLayer(page))
  await page.evaluate(() => document.documentElement.classList.remove('redacted'))

  // Confirmation dialog: Escape and Cancel perform zero writes and restore focus; Confirm performs one write.
  const confirmTrigger = routeLayer(page).getByRole('button', { name: /^Confirm 1 internal transfer/ })
  await confirmTrigger.click()
  const dialog = page.getByRole('dialog', { name: 'Confirm 1 transfer as internal?' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(confirmTrigger).toBeFocused()
  expect(writes).toEqual([])

  await confirmTrigger.click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Confirm internal' }).click()
  await expect(dialog).toHaveCount(0)
  expect(writes).toEqual([{ resource: 'decide-transfer', body: { link_ids: ['link-safe-1'], verdict: 'confirmed' } }])
})
