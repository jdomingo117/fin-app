import { describe, expect, it } from 'vitest'
import { chartAxis, monotonePath } from './consoleChart'

function segments(path: string) {
  const numbers = path.match(/-?[\d.]+/g)!.map(Number)
  const result: { from: number[]; to: number[]; ys: number[] }[] = []
  for (let i = 2; i + 5 < numbers.length + 1; i += 6) {
    const [x0, y0] = [numbers[i - 2], numbers[i - 1]]
    const [, c1y, , c2y, x1, y1] = numbers.slice(i, i + 6)
    const ys = Array.from({ length: 21 }, (_, step) => {
      const t = step / 20
      return (1 - t) ** 3 * y0 + 3 * (1 - t) ** 2 * t * c1y + 3 * (1 - t) * t ** 2 * c2y + t ** 3 * y1
    })
    result.push({ from: [x0, y0], to: [x1, y1], ys })
  }
  return result
}

describe('monotonePath', () => {
  it('passes through every point', () => {
    const points = [[0, 50], [40, 10], [80, 60], [120, 55]] as const
    const ends = segments(monotonePath(points)).map(segment => segment.to)
    expect(ends).toEqual(points.slice(1).map(point => [...point]))
  })

  it('never leaves the range of the two points a segment joins, even across a dip', () => {
    const points = [[0, 20], [30, 22], [60, 90], [90, 24], [120, 21], [150, 21], [180, 5]] as const
    for (const { from, to, ys } of segments(monotonePath(points))) {
      const [low, high] = [Math.min(from[1], to[1]), Math.max(from[1], to[1])]
      for (const y of ys) {
        expect(y).toBeGreaterThanOrEqual(low - 1e-6)
        expect(y).toBeLessThanOrEqual(high + 1e-6)
      }
    }
  })

  it('draws a lone point as a move', () => {
    expect(monotonePath([[4, 8]])).toBe('M4 8')
    expect(monotonePath([])).toBe('')
  })
})

describe('chartAxis', () => {
  const values = [16_245_000, 16_893_000, 17_358_000, 18_432_000]

  it('starts bars at zero', () => {
    const axis = chartAxis(values, 'bar')
    expect(axis.min).toBe(0)
    expect(axis.max).toBeGreaterThanOrEqual(18_432_000)
    expect(axis.ticks[0]).toBe(0)
    expect(new Set(axis.ticks.slice(1).map((tick, i) => tick - axis.ticks[i])).size).toBe(1)
  })

  it('fits the line to the values on round steps', () => {
    const axis = chartAxis(values, 'line')
    expect(axis.min).toBeGreaterThan(0)
    expect(axis.min).toBeLessThan(16_245_000)
    expect(axis.max).toBeGreaterThan(18_432_000)
    const steps = new Set(axis.ticks.slice(1).map((tick, i) => tick - axis.ticks[i]))
    expect(steps.size).toBe(1)
    expect(axis.ticks.at(0)).toBe(axis.min)
    expect(axis.ticks.at(-1)).toBe(axis.max)
  })

  it('keeps a positive line above zero and a flat line visible', () => {
    expect(chartAxis([100, 2_000], 'line').min).toBe(0)
    const flat = chartAxis([500_000, 500_000], 'line')
    expect(flat.min).toBeLessThan(500_000)
    expect(flat.max).toBeGreaterThan(500_000)
  })
})

it('uses zero as the baseline when bars include both inflows and outflows', () => {
  const axis = chartAxis([-3500, 2800], 'bar')
  expect(axis.min).toBeLessThanOrEqual(-3500)
  expect(axis.max).toBeGreaterThanOrEqual(2800)
  expect(axis.ticks).toContain(0)
})
