import { fmtCents } from '../../data'
import { useRedactBalances } from '../../hooks/useRedactBalances'

export function useMoney() {
  const redacted = useRedactBalances()
  return (cents: number) => redacted ? 'Hidden' : fmtCents(cents)
}
