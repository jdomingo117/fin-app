import { fmtCents } from '../../data'
import { useRedactBalances } from '../../hooks/useRedactBalances'

const hiddenMoney = () => 'Hidden'

export function budgetMoney(redacted: boolean) {
  return redacted ? hiddenMoney : fmtCents
}

export function useMoney() {
  return budgetMoney(useRedactBalances())
}
