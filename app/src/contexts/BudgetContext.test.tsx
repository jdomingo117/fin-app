// @vitest-environment jsdom

import { act, useLayoutEffect } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BudgetProvider, useBudget, type Workspace } from './BudgetContext'
import { useAccountActivity } from '../components/budget/useAccountActivity'

const { invoke } = vi.hoisted(() => ({ invoke: vi.fn() }))

vi.mock('./AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-a' }, tenantId: 'tenant-a', role: 'owner' }) }))
vi.mock('../lib/supabaseClient', () => ({ supabase: { functions: { invoke } } }))
vi.mock('../hooks/useBudgetNavigationGuard', () => ({ useBudgetNavigationGuard: () => () => {} }))

type Body = { action: string }
type Reply = { data: unknown; error: null } | { data: null; error: Error }
type Pending = { body: Body; resolve: (reply: Reply) => void }

let root: Root
let budget: Workspace
let pending: Pending[]
let seen: unknown[][]

const reads = (action: string) => pending.filter(p => p.body.action === action)
const activity = (label: string) => ({ accounts: [{ account_id: label, last_activity: '2026-01-01' }] })

function Probe() {
  const value = useBudget()
  useLayoutEffect(() => { budget = value }, [value])
  return null
}

function ActivityReader({ index }: { index: number }) {
  const accounts = useAccountActivity()
  useLayoutEffect(() => { seen[index].push(accounts) }, [accounts, index])
  return null
}

async function reply(request: Pending, data: unknown) {
  await act(async () => { request.resolve({ data, error: null }) })
}

/** Loads a snapshot at a fictional source revision through the real refresh path. */
async function loadSnapshot(sourceRevision: string) {
  const before = pending.length
  await act(async () => { void budget.refresh() })
  const [workspace, draft] = pending.slice(before)
  await act(async () => {
    workspace.resolve({ data: { tenant_id: 'tenant-a', source_revision: sourceRevision, plan: null, write_enabled: true, accounts: [] }, error: null })
    draft.resolve({ data: { draft: null, draft_version: '0' }, error: null })
  })
  expect(budget.snapshot?.source_revision).toBe(sourceRevision)
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  pending = []
  seen = [[], []]
  invoke.mockReset().mockImplementation((_name: string, { body }: { body: Body }) =>
    new Promise<Reply>(resolve => { pending.push({ body, resolve }) }))
  root = createRoot(document.createElement('div'))
})

afterEach(() => {
  act(() => root.unmount())
  vi.unstubAllGlobals()
})

describe('Budget refresh after a refused read', () => {
  const refused = (status: number, body: object) => ({ data: null, error: Object.assign(new Error('refused'), { context: new Response(JSON.stringify(body), { status }) }) })
  const throttled = () => refused(429, { error: 'Too many requests', code: 'rate_limited', retry_after: 1 })

  async function startRefresh() {
    await act(async () => { root.render(<BudgetProvider><Probe /></BudgetProvider>) })
    await act(async () => { void budget.refresh() })
    expect(budget.loading).toBe(true)
  }
  async function answer(workspace: Reply, draft: Reply) {
    const [w, d] = pending.slice(-2)
    await act(async () => { w.resolve(workspace); d.resolve(draft) })
  }
  const ok = (data: unknown): Reply => ({ data, error: null })
  const snapshot = ok({ tenant_id: 'tenant-a', source_revision: '7', plan: null, write_enabled: true, accounts: [] })
  const draft = ok({ draft: null, draft_version: '0' })

  it('waits out one rate limit, reads again and shows the saved budget', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    await startRefresh()
    await answer(throttled() as Reply, throttled() as Reply)
    expect(budget.loading).toBe(true)
    expect(budget.refreshRateLimit).toEqual({ retryAfter: 1 })
    await act(async () => { await vi.advanceTimersByTimeAsync(1250) })
    expect(pending).toHaveLength(4)
    await answer(snapshot, draft)
    expect([budget.loading, budget.readState, budget.error, budget.snapshot?.source_revision]).toEqual([false, 'ready', '', '7'])
    expect(budget.refreshRateLimit).toBeUndefined()
    vi.useRealTimers()
  })

  it('leaves loading with the rate-limit message when the second read is refused too', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] })
    await startRefresh()
    await answer(throttled() as Reply, throttled() as Reply)
    await act(async () => { await vi.advanceTimersByTimeAsync(1250) })
    await answer(refused(429, { retry_after: 12 }) as Reply, throttled() as Reply)
    expect(budget.refreshRateLimit).toEqual({ retryAfter: 12 })
    expect([budget.loading, budget.readState, budget.errorKind, budget.error]).toEqual([false, 'failed', 'read', 'Budget had too many requests in the last minute. Wait a minute, then refresh.'])
    vi.useRealTimers()
  })

  it('leaves loading with the read error when the server fails', async () => {
    await startRefresh()
    await answer(refused(500, { message: 'Budget could not load. Please refresh.' }) as Reply, draft)
    expect([budget.loading, budget.readState, budget.errorKind, budget.error]).toEqual([false, 'failed', 'read', 'Budget could not load. Please refresh.'])
  })
})

describe('Budget account activity reads', () => {
  it('sends one request when two readers ask at the same time, and both get its result', async () => {
    await act(async () => { root.render(<BudgetProvider><Probe /><ActivityReader index={0} /><ActivityReader index={1} /></BudgetProvider>) })
    expect(reads('account_activity')).toHaveLength(1)
    await reply(reads('account_activity')[0], activity('shared'))
    expect(seen.map(s => s.at(-1))).toEqual([activity('shared').accounts, activity('shared').accounts])
  })

  it('reads again once the earlier request has finished', async () => {
    await act(async () => { root.render(<BudgetProvider><Probe /></BudgetProvider>) })
    const first = budget.accountActivity()
    await reply(reads('account_activity')[0], activity('first'))
    await expect(first).resolves.toEqual(activity('first'))
    const second = budget.accountActivity()
    expect(reads('account_activity')).toHaveLength(2)
    await reply(reads('account_activity')[1], activity('second'))
    await expect(second).resolves.toEqual(activity('second'))
  })

  it('reads again after a failed request instead of repeating its failure', async () => {
    await act(async () => { root.render(<BudgetProvider><Probe /></BudgetProvider>) })
    const failed = expect(budget.accountActivity()).rejects.toThrow()
    const joined = expect(budget.accountActivity()).rejects.toThrow()
    expect(reads('account_activity')).toHaveLength(1)
    await act(async () => { reads('account_activity')[0].resolve({ data: null, error: new Error('offline') }) })
    await failed
    await joined
    const retry = budget.accountActivity()
    expect(reads('account_activity')).toHaveLength(2)
    await reply(reads('account_activity')[1], activity('retry'))
    await expect(retry).resolves.toEqual(activity('retry'))
  })

  it('does not hand a read from an older source revision to a reader of a newer one', async () => {
    await act(async () => { root.render(<BudgetProvider><Probe /></BudgetProvider>) })
    await loadSnapshot('1')
    const older = budget.accountActivity()
    await loadSnapshot('2')
    const newer = budget.accountActivity()
    expect(reads('account_activity')).toHaveLength(2)
    await reply(reads('account_activity')[0], activity('revision 1'))
    await reply(reads('account_activity')[1], activity('revision 2'))
    await expect(older).resolves.toEqual(activity('revision 1'))
    await expect(newer).resolves.toEqual(activity('revision 2'))
  })
})
