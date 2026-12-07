/**
 * A monotone cubic (Fritsch-Carlson) through the points. Between two points the
 * curve stays within their values, so it never draws a balance that wasn't held.
 */
export function monotonePath(points: readonly (readonly [number, number])[]): string {
  const n = points.length
  if (!n) return ''
  const at = ([x, y]: readonly [number, number]) => `${+x.toFixed(2)} ${+y.toFixed(2)}`
  if (n === 1) return `M${at(points[0])}`
  const dx: number[] = []
  const slope: number[] = []
  for (let i = 0; i < n - 1; i++) {
    dx[i] = points[i + 1][0] - points[i][0]
    slope[i] = (points[i + 1][1] - points[i][1]) / dx[i]
  }
  const tangent = points.map((_, i) => i === 0 ? slope[0] : i === n - 1 ? slope[n - 2]
    : slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2)
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      tangent[i] = tangent[i + 1] = 0
      continue
    }
    const a = tangent[i] / slope[i]
    const b = tangent[i + 1] / slope[i]
    const h = a * a + b * b
    if (h > 9) {
      const k = 3 / Math.sqrt(h)
      tangent[i] = k * a * slope[i]
      tangent[i + 1] = k * b * slope[i]
    }
  }
  let d = `M${at(points[0])}`
  for (let i = 0; i < n - 1; i++) {
    const third = dx[i] / 3
    const [x0, y0] = points[i]
    const [x1, y1] = points[i + 1]
    d += ` C${at([x0 + third, y0 + tangent[i] * third])} ${at([x1 - third, y1 - tangent[i + 1] * third])} ${at([x1, y1])}`
  }
  return d
}

export type ChartMode = 'line' | 'bar'
export type ChartAxis = { min: number; max: number; ticks: number[] }

const mantissas = [1, 2, 2.5, 5, 10]
function niceStep(raw: number) {
  const decade = 10 ** Math.floor(Math.log10(Math.max(1, raw)))
  return Math.max(1, mantissas.find(mantissa => mantissa * decade >= raw)! * decade)
}

/**
 * The chart value axis, on evenly spaced round ticks. Bars start at zero so
 * their lengths compare. The line pads its own range so a small change stays
 * legible and keeps nonnegative series at or above zero.
 */
export function chartAxis(values: readonly number[], mode: ChartMode): ChartAxis {
  if (!values.length) return { min: 0, max: 0, ticks: [] }
  const low = Math.min(...values)
  const high = Math.max(...values)
  const span = high - low || Math.max(Math.abs(high) / 10, 10_000)
  const bar = mode === 'bar'
  const step = bar ? niceStep((Math.max(0, high) - Math.min(0, low) || 10_000) / 4) : niceStep(span * 1.3 / 4)
  let min = Math.floor((bar ? Math.min(0, low) : low - span * .15) / step) * step
  const max = Math.ceil((bar ? Math.max(0, high) : high + span * .15) / step) * step
  if (low >= 0 && min < 0) min = 0
  const ticks: number[] = []
  for (let tick = min; tick <= max; tick += step) ticks.push(tick)
  return { min, max, ticks }
}
