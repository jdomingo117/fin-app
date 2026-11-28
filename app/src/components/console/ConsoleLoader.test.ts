import { describe, expect, it } from 'vitest'
import { loaderProgress } from './ConsoleLoader'

const samples = (from: number, to: number, step = 10) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)

describe('loaderProgress', () => {
  it('holds at or under 90% while the accounts are loading, however long that takes', () => {
    for (const elapsed of [...samples(0, 3000), 10_000, 600_000]) {
      expect(loaderProgress(elapsed, null)).toBeLessThanOrEqual(0.9)
    }
    expect(loaderProgress(10_000, null)).toBe(0.9)
  })

  it('finishes on the 2.2 second run when the accounts arrive early', () => {
    expect(loaderProgress(2199, 400)).toBeLessThan(1)
    expect(loaderProgress(2200, 400)).toBe(1)
    expect(loaderProgress(2200, 0)).toBe(1)
  })

  it('finishes 300ms after the accounts arrive late', () => {
    expect(loaderProgress(5000, 5000)).toBe(0.9)
    expect(loaderProgress(5150, 5000)).toBeCloseTo(0.95)
    expect(loaderProgress(5299, 5000)).toBeLessThan(1)
    expect(loaderProgress(5300, 5000)).toBe(1)
  })

  it('never moves backwards, including at the moment the accounts arrive', () => {
    for (const readyAt of [0, 900, 2100, 4000]) {
      let previous = 0
      for (const elapsed of samples(0, 5000, 5)) {
        const progress = loaderProgress(elapsed, elapsed < readyAt ? null : readyAt)
        expect(progress).toBeGreaterThanOrEqual(previous)
        previous = progress
      }
      expect(previous).toBe(1)
    }
  })
})
