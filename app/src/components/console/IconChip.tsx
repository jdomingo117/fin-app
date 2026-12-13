import './icon-chip.css'
import type { CSSProperties } from 'react'
import { UNCATEGORIZED, type Account, type Txn } from '../../data'

const glyphs = {
  bag: 'M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0',
  cup: 'M5 8h12v5a6 6 0 0 1-12 0zM17 9h2a2 2 0 0 1 0 4h-2M8 3v2M12 3v2',
  home: 'M3 11l9-7 9 7M5 9.5V20h14V9.5',
  income: 'M12 19V5M6 11l6-6 6 6',
  goal: 'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l8-8M17 4h3v3',
  budget: 'M4 5h16v14H4zM4 10h16M8 15h3M15 15h1',
  bill: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  bus: 'M5 17h14V7a3 3 0 0 0-3-3H8a3 3 0 0 0-3 3zM5 12h14M8 20v-3M16 20v-3',
  transfer: 'M4 8h14l-4-4M20 16H6l4 4',
  card: 'M3 6h18v12H3zM3 10h18M7 15h4',
  save: 'M12 3v18M17 7H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  invest: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  heart: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z',
  plane: 'M3 12l18-7-7 18-3-8z',
  book: 'M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM5 16a4 4 0 0 1 4-4h10',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18',
  other: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12h8',
  alert: 'M12 8v4m0 4h.01M10.3 4.8l-8 13.2A1.9 1.9 0 0 0 4 21h16a1.9 1.9 0 0 0 1.7-3l-8-13.2a2 2 0 0 0-3.4 0Z',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6',
} as const

export type ChipLook = { glyph: keyof typeof glyphs; hue: number; muted?: boolean }

/** One glyph and hue per category, so a row reads at a glance. Unknown categories get a stable hue. */
const categoryLooks: Record<string, ChipLook> = {
  'Food & drink': { glyph: 'cup', hue: 150 }, Groceries: { glyph: 'bag', hue: 150 },
  Home: { glyph: 'home', hue: 255 }, Housing: { glyph: 'home', hue: 255 },
  Transport: { glyph: 'bus', hue: 200 },
  'Bills & utilities': { glyph: 'bill', hue: 60 }, Bills: { glyph: 'bill', hue: 60 },
  Shopping: { glyph: 'bag', hue: 320 },
  'Health & wellbeing': { glyph: 'heart', hue: 10 },
  Lifestyle: { glyph: 'spark', hue: 290 },
  Travel: { glyph: 'plane', hue: 230 },
  'Family & pets': { glyph: 'heart', hue: 340 },
  Education: { glyph: 'book', hue: 100 },
  'Financial & admin': { glyph: 'bill', hue: 40 },
  Giving: { glyph: 'heart', hue: 350 },
  Income: { glyph: 'income', hue: 152 },
  Transfer: { glyph: 'transfer', hue: 220 },
  Investing: { glyph: 'invest', hue: 170 },
  [UNCATEGORIZED]: { glyph: 'other', hue: 255, muted: true },
}

export const goalLook: ChipLook = { glyph: 'goal', hue: 340 }
export const billLook: ChipLook = { glyph: 'bill', hue: 60 }
export const alertLook: ChipLook = { glyph: 'alert', hue: 45 }
export const uploadLook: ChipLook = { glyph: 'doc', hue: 215 }
export const transferLook: ChipLook = { glyph: 'transfer', hue: 220 }

const accountLooks: Record<Account['type'], ChipLook> = {
  Liquid: { glyph: 'card', hue: 255 },
  Savings: { glyph: 'save', hue: 200 },
  Invest: { glyph: 'invest', hue: 150 },
  'Credit Card': { glyph: 'card', hue: 25 },
  Debt: { glyph: 'bill', hue: 25 },
  Loan: { glyph: 'bill', hue: 25 },
}

function stableHue(text: string) {
  let hash = 0
  for (const letter of text) hash = (hash * 31 + letter.charCodeAt(0)) % 360
  return hash
}

export function budgetCategoryLook(category: string): ChipLook {
  return categoryLooks[category] ?? { glyph: 'budget', hue: stableHue(category) }
}

export function transactionLook(transaction: Pick<Txn, 'cat' | 'amount' | 'isTransfer'>): ChipLook {
  if (transaction.isTransfer) return categoryLooks.Transfer
  return categoryLooks[transaction.cat] ?? (transaction.amount > 0 ? categoryLooks.Income : { glyph: 'other', hue: stableHue(transaction.cat) })
}

export const accountLook = (type: Account['type']) => accountLooks[type]

export function IconChip({ look }: { look: ChipLook }) {
  return <span aria-hidden="true" className="console-icon-chip" data-muted={look.muted || undefined}
    style={{ '--chip-hue': look.hue } as CSSProperties}>
    <svg viewBox="0 0 24 24"><path d={glyphs[look.glyph]} /></svg>
  </span>
}
