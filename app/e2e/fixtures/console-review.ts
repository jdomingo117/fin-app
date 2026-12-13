import type { Page, Request } from '@playwright/test'

// Serve fictional replies at the local Auth and report boundaries.
const origin = process.env.CONSOLE_REVIEW_ORIGIN ?? 'http://127.0.0.1:5320'
const dataOrigin = 'http://127.0.0.1:54321'
export const dashboard = origin + '/dashboard'
const userId = '47800c24-353a-46d7-ba4f-3b28e367f51f'
const tenantId = 'cbd089c6-6885-4ff4-aa08-fd29478eaa76'
const accounts = [
  { id:'64ddbad1-3d5b-4840-a2c7-30192dc77993', name:'Everyday', type:'Liquid', balance:1288000, balance_source:'manual' },
  { id:'2b36ecb2-2ade-4b81-b26a-cb73d95d829b', name:'High-interest savings', type:'Savings', balance:7500000, balance_source:'manual' },
  { id:'c64afd81-a4c3-44ea-84a8-0bbc501042e3', name:'Investments', type:'Invest', balance:9644000, balance_source:'manual' },
]
type ScenarioRow = [index: number, merchant: string, category: string, amount: number, kind: 'income' | 'expense', account?: number]
const data: ScenarioRow[] = [
  [23,'Salary','Salary',438000,'income'], [9,'Contract work','Consulting',240000,'income'], [5,'Savings interest','Interest',30000,'income'],
  [8,'Market grocer','Groceries',-24000,'expense'], [11,'Transit','Transport',-62000,'expense'],
  [14,'Rent','Housing',-88500,'expense'], [17,'Platform fee','Bills',-33000,'expense',2],
  [25,'Rent','Housing',-75000,'expense'], [28,'Market grocer','Groceries',-31500,'expense'],
]
const day = (index: number) => new Date(Date.UTC(2026,9,24+index)).toISOString().slice(0,10)
const recent = data.map(([index,merchant,category,amount,kind,account = 0], n) => ({
  parent_id:`local-fixture-${n}`,account_id:accounts[account].id,date:day(index),merchant,merchant_key:merchant.toLowerCase(),
  category,amount,kind,kind_source:'manual',pending:false,is_transfer:false,needs_review:false,
})).sort((a,b) => b.date.localeCompare(a.date))
type Facet = {
  period: string; category: string; subcategory: string | null; earned_cents: number; gross_cents: number
  expense_count: number; deposit_count: number; largest_deposit_cents: number; latest_deposit: string | null
}
function currentFacets(rows: typeof recent) {
  const facets = new Map<string, Facet>()
  for (const tx of rows) {
    const facet: Facet = facets.get(tx.category) ?? {period:'current',category:tx.category,subcategory:null,earned_cents:0,gross_cents:0,expense_count:0,deposit_count:0,largest_deposit_cents:0,latest_deposit:null}
    if (tx.kind === 'income') {
      facet.earned_cents += tx.amount
      facet.deposit_count++
      facet.largest_deposit_cents = Math.max(facet.largest_deposit_cents,tx.amount)
      facet.latest_deposit ??= tx.date
    } else {
      facet.gross_cents -= tx.amount
      facet.expense_count++
    }
    facets.set(tx.category,facet)
  }
  return [...facets.values()]
}
const absoluteSum = (rows: typeof recent, kind: ScenarioRow[4]) => rows.filter(row => row.kind===kind).reduce((total,row) => total + Math.abs(row.amount),0)
function periodTotals(rows: typeof recent) {
  const expenses = absoluteSum(rows,'expense')
  return { earned_cents: absoluteSum(rows,'income'), gross_cents: expenses, expense_cents: expenses, expense_attention_count: 0 }
}
const priorSpending = [
  ['Housing', 163500], ['Transport', 55920], ['Groceries', 58000],
  ['Bills', 48000], ['Uncategorized', 24000],
] as const
const priorFacets: Facet[] = priorSpending.map(([category, amount]) => ({ period: 'prior', category, subcategory: null,
  earned_cents: 0, gross_cents: amount, expense_count: 1, deposit_count: 0, largest_deposit_cents: 0, latest_deposit: null }))
const priorExpenses = priorSpending.reduce((sum, [, amount]) => sum + amount, 0)
const prior = {earned_cents:684000,gross_cents:priorExpenses,expense_cents:priorExpenses,expense_attention_count:1}
const fixtureExpiry = Date.parse('2099-01-01T00:00:00Z') / 1000
const session = {
  access_token:[{alg:'HS256',typ:'JWT'},{sub:userId,role:'authenticated',exp:fixtureExpiry}].map(value=>Buffer.from(JSON.stringify(value)).toString('base64url')).join('.')+'.fictional', refresh_token:'console-fixture-refresh', token_type:'bearer', expires_in:3600,
  expires_at: fixtureExpiry, user:{ id:userId, aud:'authenticated', role:'authenticated', email:'console-review@example.invalid', app_metadata:{}, user_metadata:{} },
}
const fixtures: Record<string, unknown> = {
  tenant_members: { tenant_id: tenantId, role: 'owner' },
  profiles: { callsign: 'Reviewer', deletion_scheduled_at: null },
  accounts,
  account_connections: [{ id:'fixture-connection',account_id:accounts[0].id,connection_id:'fixture-up',provider:'up',provider_connections:{status:'disconnected'} }],
  portfolio_summary: { net_worth_cents: 18432000, cash_asset_cents: 8788000, investment_asset_cents: 9644000, net_movement_30d_cents: 394000, attention_count: 12, transfer_leg_count: 3 },
  reporting_transaction_lines: recent,
  recurrence_scope_summary: { groups: [], names: [], total_pressure_cents: 0 },
  net_worth_monthly: [18432000, 18100000, 18224000, 17739000, 17142000, 17358000, 16893000, 16245000].map((value_cents, index) => ({month: `2026-${String(11-index).padStart(2, '0')}-01`,value_cents})),
}

const cors = {
  'access-control-allow-origin':origin,
  'access-control-allow-methods':'GET, POST, HEAD, OPTIONS',
  'access-control-allow-headers':'authorization, apikey, content-type, x-client-info, x-supabase-api-version, prefer, range, range-unit, accept-profile, content-profile',
}
const fixtureEmail = 'console-review@example.invalid'
const fixturePassword = 'fictional-password-not-a-credential'

type FixtureResponse = { json: unknown; status?: number; headers?: Record<string, string> }

/**
 * `classic` saves an explicit Classic choice before the app loads, so a suite can exercise the
 * appearance switch into Console. `fresh` leaves the preference unset to load the Console default.
 */
export type FixtureAppearance = 'classic' | 'fresh'

/** Chooses an account in the Console Accounts picker by the start of its name. */
export async function chooseAccount(page: Page, name: string) {
  await page.getByRole('button', { name: /^Viewing account/ }).click()
  await page.getByRole('dialog', { name: 'Choose an account' }).getByRole('button', { name: new RegExp('^' + name) }).click()
}

/** Fills and submits the sign-in form with the fixture account. */
export async function submitSignIn(page: Page) {
  await page.locator('input[type="email"]').fill(fixtureEmail)
  await page.locator('input[type="password"]').fill(fixturePassword)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

export async function signInForConsole(page: Page, controlledClock = true, beforeRead?: (resource: string) => void | Promise<void>,
  override?: (resource: string, request: Request, body: unknown) => FixtureResponse | undefined,
  appearance: FixtureAppearance = 'classic', consolePreferences: 'baseline' | 'defaults' = 'baseline') {
  const context = page.context()
  // Suites were written with sound and the start screen off. Fill only keys a suite left unset.
  if (consolePreferences === 'baseline') await page.addInitScript(() => {
    try {
      const key = 'halcyon-console-preferences'
      const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
      localStorage.setItem(key, JSON.stringify({ sound: false, startScreen: false, ...saved }))
    } catch { /* Blocked storage leaves the app defaults. */ }
  })
  if (appearance === 'classic') await page.addInitScript(() => {
    // Seed only a missing preference so a switch made during the test survives reloads.
    try {
      if (localStorage.getItem('halcyon-appearance') === null) localStorage.setItem('halcyon-appearance', 'classic')
    } catch { /* Blocked storage leaves the app on its default appearance. */ }
  })
  await context.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin === origin) return route.continue()
    if (['fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname)) return route.continue()
    if (url.origin !== dataOrigin) return route.abort()

    if (request.method() === 'OPTIONS') return route.fulfill({
      status:204, headers:{...cors,'access-control-allow-headers':request.headers()['access-control-request-headers'] ?? cors['access-control-allow-headers']},
    })
    // Fulfil all fixture API requests inside this context. The real Supabase listener receives none.
    if (url.pathname === '/auth/v1/token') {
      const credentials = request.postDataJSON()
      if (credentials.email !== fixtureEmail || credentials.password !== fixturePassword) {
        return route.fulfill({ status:400, headers:cors, json:{ message:'Fictional review data only' } })
      }
      return route.fulfill({ headers:cors, json:session })
    }
    const key = url.pathname.split('/').at(-1) ?? ''
    await beforeRead?.(key)
    let body = fixtures[key] ?? []
    let responseHeaders: Record<string, string> = {}
    if (key === 'transactions' && url.searchParams.get('select') === 'date') {
      const account = url.searchParams.get('account_id')?.slice(3)
      const dates = recent.filter(row => row.account_id === account)
      const edge = url.searchParams.get('order')?.startsWith('date.asc') ? dates.at(-1) : dates[0]
      body = edge ? [{ date: edge.date }] : []
    }
    if (key === 'movement_history') {
      const account = accounts.find(item => item.id === request.postDataJSON().p_account_ids?.[0])
      const balance = account?.balance ?? 0
      body = { months: [0.67, 0.72, 0.70, 0.84, 0.91, 1].map((ratio, index) => ({
        month: `2026-${String(6 + index).padStart(2, '0')}-01`,
        account_balance_cents: Math.round(balance * ratio),
        // Every movement in and out, as the cash metric counts it. Zero for an unscoped read.
        observed_in_cents: Math.round(Math.abs(balance) * .1),
        observed_out_cents: -Math.round(Math.abs(balance) * .09 * ratio),
      })) }
    }
    if (key === 'cash_flow_report') {
      const { p_from, p_to, p_account_ids, p_categories } = request.postDataJSON()
      const rows = recent.filter(row => row.date >= p_from && row.date <= p_to
        && (!p_account_ids || p_account_ids.includes(row.account_id)))
      const selected = rows.filter(row => !p_categories?.length || p_categories.includes(row.category))
      const previous = !p_account_ids || p_account_ids.includes(accounts[0].id) ? priorFacets : []
      const matchingPrior = previous.filter(facet => !p_categories?.length || p_categories.includes(facet.category))
      const priorCents = matchingPrior.reduce((sum, facet) => sum + facet.gross_cents, 0)
      const comparison = { ...prior, gross_cents: priorCents, expense_cents: priorCents }
      body = p_to < day(0) ? {
        periods: { current: comparison, prior: comparison },
        categories: previous.map(facet => ({ ...facet, period: 'current' })), buckets: [], top_merchant: null,
      } : {
        periods: { current: periodTotals(selected), prior: comparison },
        categories: [...currentFacets(rows), ...previous],
        buckets: Array.from({length:30}, (_, index) => day(index)).filter(date => date >= p_from && date <= p_to)
          .map(bucket => ({ bucket, ...periodTotals(selected.filter(row => row.date === bucket)) })),
        top_merchant: null,
      }
    }
    if (key === 'account_activity_categories') body = [...new Set(recent.map(row => row.category))]
    if (key === 'ledger_page') {
      const params = request.postDataJSON()
      const rows = recent.filter(row =>
        (!params.p_ids || params.p_ids.includes(row.parent_id)) &&
        (!params.p_account_ids || params.p_account_ids.includes(row.account_id)) &&
        (!params.p_category || row.category === params.p_category) &&
        (!params.p_kind || row.kind === params.p_kind) &&
        (!params.p_from || row.date >= params.p_from) && (!params.p_to || row.date <= params.p_to) &&
        (!params.p_query || row.merchant.toLowerCase().includes(params.p_query.toLowerCase())) &&
        (!params.p_account_search || row.merchant.toLowerCase().includes(params.p_account_search.toLowerCase())) &&
        (!params.p_account_flow || (params.p_account_flow === 'income' ? row.amount > 0 && row.kind === 'income'
          : row.amount < 0 && row.kind === 'expense')))
      body = {
        rows: (override ? rows : rows.slice(0, params.p_limit)).map(row => ({ ...row, id: row.parent_id,
          account_name: accounts.find(account => account.id === row.account_id)?.name, allocations: [] })),
        before: null, matching_count: rows.length, attention_count: 0, has_more: false,
      }
    }
    if (key === 'reporting_transaction_lines') {
      const params = url.searchParams
      const matchesValue = (key: string, value: string) => {
        const filter = params.get(key)
        if (filter?.startsWith('in.(')) return filter.slice(4, -1).split(',').some(item => item.replace(/^"|"$/g, '') === value)
        return !filter?.startsWith('eq.') || filter.slice(3) === value
      }
      const merchant = params.get('merchant')?.slice(7, -1).replace(/\\([\\%_])/g, '$1').toLowerCase()
      const matchesRange = <T extends string | number>(key: string, value: T, parse: (input: string) => T) =>
        params.getAll(key).every(clause => {
          const [operator, ...parts] = clause.split('.')
          const boundary = parse(parts.join('.'))
          return operator === 'gte' ? value >= boundary : operator === 'lte' ? value <= boundary
            : operator === 'lt' ? value < boundary : operator === 'gt' ? value > boundary : true
        })
      const rows = recent.filter(row => matchesValue('account_id', row.account_id) && matchesValue('category', row.category)
        && matchesValue('subcategory', '') && matchesRange('date', row.date, String) && matchesRange('amount', row.amount, Number)
        && (!merchant || row.merchant.toLowerCase().includes(merchant)))
      // Spending reads its largest purchase as the most negative amount first.
      if (params.get('order')?.startsWith('amount')) rows.sort((a, b) => a.amount - b.amount)
      const limit = Number(params.get('limit') ?? rows.length)
      const result = rows.slice(0, limit)
      if (request.headers().prefer?.includes('count=exact')) {
        responseHeaders = { 'content-range': `${result.length ? `0-${result.length - 1}` : '*'}/${rows.length}` }
      }
      body = result
    }
    const response = override?.(key, request, body) ?? { json: body }
    return route.fulfill({ ...response, headers: { ...cors, 'access-control-expose-headers': 'content-range', ...responseHeaders, ...response.headers } })
  })
  if (controlledClock) await page.addInitScript(anchor => {
    // Shift calendar time while retaining the browser’s own frame and timer scheduler.
    const NativeDate = window.Date
    const delta = anchor - NativeDate.now()
    const now = () => NativeDate.now() + delta
    window.Date = new Proxy(NativeDate, {
      get(target, key, receiver) { return key === 'now' ? now : Reflect.get(target, key, receiver) },
      apply: () => new NativeDate(now()).toString(),
      construct(target, args, newTarget) {
        return Reflect.construct(target, args.length ? args : [now()], newTarget)
      },
    })
  }, Date.parse('2026-11-22T08:04:00Z'))
  await page.goto(dashboard)
  await submitSignIn(page)
  await page.waitForURL(dashboard)
  if (appearance === 'classic') await page.getByRole('button', { name: 'Console', exact: true }).waitFor()
  else await page.locator('.console-viewport').waitFor()
  await page.evaluate(() => document.fonts.ready)
}
