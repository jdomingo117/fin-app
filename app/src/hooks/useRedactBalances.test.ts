// @vitest-environment jsdom
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  REDACT_BALANCES_KEY,
  initRedactBalances,
  initialRedactBalances,
  setRedactBalances,
  useRedactBalances,
} from './useRedactBalances'

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.get(key) ?? null
    },
    key(index: number) {
      return [...store.keys()][index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, value)
    },
  }
}

describe('initialRedactBalances', () => {
  it('defaults to false when unset or unrecognised', () => {
    expect(initialRedactBalances(null)).toBe(false)
    expect(initialRedactBalances('false')).toBe(false)
    expect(initialRedactBalances('')).toBe(false)
    expect(initialRedactBalances('1')).toBe(false)
    expect(initialRedactBalances('yes')).toBe(false)
  })

  it('returns true only when explicitly saved as true', () => {
    expect(initialRedactBalances('true')).toBe(true)
  })
})

describe('balance redaction persistence', () => {
  let memoryStorage: Storage

  beforeEach(() => {
    memoryStorage = createMemoryStorage()
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal('localStorage', memoryStorage)
    document.documentElement.classList.remove('redacted')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    document.documentElement.classList.remove('redacted')
  })

  it('persists only the boolean preference and updates the root class', () => {
    setRedactBalances(true)
    expect(document.documentElement.classList.contains('redacted')).toBe(true)
    expect(memoryStorage.getItem(REDACT_BALANCES_KEY)).toBe('true')
    expect(memoryStorage.length).toBe(1)

    setRedactBalances(false)
    expect(document.documentElement.classList.contains('redacted')).toBe(false)
    expect(memoryStorage.getItem(REDACT_BALANCES_KEY)).toBe('false')
  })

  it('initialises from saved preference before render and keeps default off when unset', () => {
    expect(initRedactBalances()).toBe(false)
    expect(document.documentElement.classList.contains('redacted')).toBe(false)

    memoryStorage.setItem(REDACT_BALANCES_KEY, 'true')
    expect(initRedactBalances()).toBe(true)
    expect(document.documentElement.classList.contains('redacted')).toBe(true)
  })

  it('stays resilient when localStorage throws', () => {
    const blocked: Storage = {
      ...createMemoryStorage(),
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
    }
    vi.stubGlobal('localStorage', blocked)

    expect(initRedactBalances()).toBe(false)
    expect(() => setRedactBalances(true)).not.toThrow()
    expect(document.documentElement.classList.contains('redacted')).toBe(true)
    expect(initRedactBalances()).toBe(true)
  })

  it('synchronises across tabs via storage events and ignores unrelated keys', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    const root = createRoot(container)
    function Probe() {
      return createElement('span', { 'data-redacted': String(useRedactBalances()) })
    }

    act(() => {
      root.render(createElement(Probe))
    })
    expect(container.querySelector('[data-redacted="false"]')).not.toBeNull()

    // Unrelated storage key does not change redaction state.
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: 'other-key', newValue: 'true' }))
    })
    expect(document.documentElement.classList.contains('redacted')).toBe(false)
    expect(container.querySelector('[data-redacted="false"]')).not.toBeNull()

    // Enabling in another tab updates this tab immediately.
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: REDACT_BALANCES_KEY, newValue: 'true' }))
    })
    expect(document.documentElement.classList.contains('redacted')).toBe(true)
    expect(container.querySelector('[data-redacted="true"]')).not.toBeNull()

    // Disabling in another tab updates this tab immediately.
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: REDACT_BALANCES_KEY, newValue: 'false' }))
    })
    expect(document.documentElement.classList.contains('redacted')).toBe(false)
    expect(container.querySelector('[data-redacted="false"]')).not.toBeNull()

    // Clearing storage (key: null) resets back to default off.
    act(() => {
      setRedactBalances(true)
    })
    expect(document.documentElement.classList.contains('redacted')).toBe(true)
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: null, newValue: null }))
    })
    expect(document.documentElement.classList.contains('redacted')).toBe(false)
    expect(container.querySelector('[data-redacted="false"]')).not.toBeNull()

    act(() => {
      root.unmount()
    })
    container.remove()
  })
})
