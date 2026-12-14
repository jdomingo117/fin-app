import { useSyncExternalStore } from 'react'

export const REDACT_BALANCES_KEY = 'halcyon-redact-balances'

/** Default off when unset or unrecognised; only an explicitly saved `'true'` hides balances. */
export function initialRedactBalances(saved: string | null): boolean {
  return saved === 'true'
}

function readSavedPreference(): string | null {
  try {
    return localStorage.getItem(REDACT_BALANCES_KEY)
  } catch {
    return null
  }
}

function writeSavedPreference(enabled: boolean) {
  try {
    localStorage.setItem(REDACT_BALANCES_KEY, enabled ? 'true' : 'false')
  } catch {
    // The selection still applies to this tab when storage is blocked.
  }
}

/**
 * Synchronously mirrors any saved hidden-balances preference onto the document
 * root before financial views render. Safe when storage is blocked.
 */
export function initRedactBalances(): boolean {
  if (typeof document === 'undefined') return false
  if (document.documentElement.classList.contains('redacted')) return true
  const enabled = initialRedactBalances(readSavedPreference())
  if (enabled) document.documentElement.classList.add('redacted')
  return enabled
}

export function setRedactBalances(enabled: boolean) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('redacted', enabled)
  }
  writeSavedPreference(enabled)
}

function subscribe(notify: () => void) {
  const observer = new MutationObserver(notify)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  const onStorage = (event: StorageEvent) => {
    if (event.key !== REDACT_BALANCES_KEY && event.key !== null) return
    document.documentElement.classList.toggle('redacted', initialRedactBalances(event.newValue))
    notify()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    observer.disconnect()
    window.removeEventListener('storage', onStorage)
  }
}

function read() {
  return document.documentElement.classList.contains('redacted')
}

export function useRedactBalances() {
  return useSyncExternalStore(subscribe, read, () => false)
}
