import { afterEach, describe, expect, it, vi } from 'vitest'

const RULE = { limit: 3, windowSec: 60, onError: 'closed' }
const SECOND = 1000

/** The Upstash REST pipeline over one in-memory sorted set per key. */
function fakeUpstash() {
  const sets = new Map()
  const set = key => sets.get(key) ?? sets.set(key, []).get(key)
  const index = (n, i) => (i < 0 ? n + i : i)
  const run = ([command, key, ...args]) => {
    const entries = set(key)
    if (command === 'ZREMRANGEBYSCORE') {
      const kept = entries.filter(e => e.score < Number(args[0]) || e.score > Number(args[1]))
      sets.set(key, kept)
      return entries.length - kept.length
    }
    if (command === 'ZADD') {
      entries.push({ score: Number(args[0]), member: args[1] })
      entries.sort((a, b) => a.score - b.score)
      return 1
    }
    if (command === 'ZCOUNT') return entries.filter(e => e.score >= Number(args[0]) && (args[1] === '+inf' || e.score <= Number(args[1]))).length
    if (command === 'PEXPIRE') return 1
    if (command === 'ZRANGE') {
      const start = index(entries.length, Number(args[0])), stop = index(entries.length, Number(args[1]))
      return entries.slice(Math.max(0, start), stop + 1).flatMap(e => [e.member, String(e.score)])
    }
    throw Error(`Unexpected command ${command}`)
  }
  return vi.fn(async (_url, init) => new Response(JSON.stringify(JSON.parse(init.body).map(c => ({ result: run(c) })))))
}

async function load(backend) {
  vi.resetModules()
  const env = backend === 'upstash' ? { UPSTASH_REDIS_REST_URL: 'https://upstash.test', UPSTASH_REDIS_REST_TOKEN: 'token' } : {}
  vi.stubGlobal('Deno', { env: { get: name => env[name] } })
  const upstash = fakeUpstash()
  if (backend === 'upstash') vi.stubGlobal('fetch', upstash)
  const module = await import('../../../supabase/functions/_shared/rateLimit.ts')
  expect(module.usingUpstash).toBe(backend === 'upstash')
  return { ...module, upstash }
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe.each(['memory', 'upstash'])('%s rate limiter', backend => {
  let rateLimit
  const at = async (ms, key = 'user-a') => { vi.setSystemTime(ms); return rateLimit(key, RULE) }
  /** Three allowed requests ten seconds apart, then a refused one at 30 s. */
  const staggeredBurst = async key => {
    for (const ms of [0, 10, 20]) expect((await at(ms * SECOND, key)).allowed).toBe(true)
    return at(30 * SECOND, key)
  }

  async function setup() {
    vi.useFakeTimers()
    ;({ rateLimit } = await load(backend))
  }

  it('allows the limit, then refuses with a retry time', async () => {
    await setup()
    const results = []
    for (let n = 0; n < 4; n++) results.push(await at(0))
    expect(results.map(r => r.allowed)).toEqual([true, true, true, false])
    expect(results.map(r => r.remaining)).toEqual([2, 1, 0, 0])
    expect(results[3].retryAfter).toBe(60)
  })

  it('reports when the window next has room, not when its oldest request expires', async () => {
    await setup()
    const refused = await staggeredBurst('user-a')
    expect(refused).toEqual({ allowed: false, remaining: 0, retryAfter: 40 })
    const retried = await at(30 * SECOND + refused.retryAfter * SECOND)
    expect(retried.allowed).toBe(true)
    expect(retried.remaining).toBe(0)
  })

  it('still refuses one millisecond before the reported retry time', async () => {
    await setup()
    const refused = await staggeredBurst('user-a')
    expect((await at(30 * SECOND + refused.retryAfter * SECOND - 1)).allowed).toBe(false)
  })

  it('counts refused requests, so retrying early pushes the retry time back', async () => {
    await setup()
    expect((await staggeredBurst('user-a')).retryAfter).toBe(40)
    const again = await at(35 * SECOND)
    expect(again).toEqual({ allowed: false, remaining: 0, retryAfter: 45 })
    expect((await at(70 * SECOND)).allowed).toBe(false)
  })

  it('allows a request once the reported time passes after a same-instant burst', async () => {
    await setup()
    let last
    for (let n = 0; n < 6; n++) last = await at(5 * SECOND)
    expect(last).toEqual({ allowed: false, remaining: 0, retryAfter: 60 })
    expect((await at(65 * SECOND)).allowed).toBe(true)
  })

  it('restores the full allowance after a quiet window', async () => {
    await setup()
    await staggeredBurst('user-a')
    const fresh = await at(91 * SECOND)
    expect(fresh).toEqual({ allowed: true, remaining: 2, retryAfter: 0 })
  })

  it('keeps each key separate', async () => {
    await setup()
    await staggeredBurst('user-a')
    expect(await at(30 * SECOND, 'user-b')).toEqual({ allowed: true, remaining: 2, retryAfter: 0 })
  })
})

describe('upstash rate limiter failures', () => {
  it('keeps the configured fail-closed and fail-open behaviour', async () => {
    vi.useFakeTimers()
    const { rateLimit } = await load('upstash')
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(await rateLimit('user-a', RULE)).toEqual({ allowed: false, remaining: 0, retryAfter: 60 })
    expect(await rateLimit('user-a', { ...RULE, onError: 'open' })).toEqual({ allowed: true, remaining: 0, retryAfter: 0 })
  })
})
