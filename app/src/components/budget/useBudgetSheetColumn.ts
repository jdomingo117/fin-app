import { useState } from 'react'

type Column = 'planned' | 'spent' | 'third'
const COLUMN_KEY = 'halcyon.budget.sheet-column'

function readColumn(): Column {
  try {
    const value = localStorage.getItem(COLUMN_KEY)
    return value === 'planned' || value === 'spent' ? value : 'third'
  } catch {
    return 'third'
  }
}

export function useBudgetSheetColumn() {
  const [column, setColumn] = useState<Column>(readColumn)
  function choose(next: Column) {
    setColumn(next)
    try { localStorage.setItem(COLUMN_KEY, next) } catch { /* Per-browser preference. */ }
  }
  return [column, choose] as const
}
