import { fmtCents } from '../data'
import { useRedactBalances } from '../hooks/useRedactBalances'
import { useView } from '../router'
import { budgetValueQualification, type BudgetValue as Value } from '../lib/budgetPresentation'

/** One display conversion; availability never falls through to zero. In Console, a known amount reads Hidden with balances hidden. */
export default function BudgetValue({value,name}:{value:Value;name?:string}) {
  const consoleTheme=useView().theme==="console",redacted=useRedactBalances()
  const qualification=budgetValueQualification(value)
  return <span data-budget-value={name} data-availability={value.availability}
    data-freshness={value.freshness} data-coverage={value.coverage} data-provisional={value.provisional}
    title={qualification||undefined}><span data-budget-amount>{value.availability!=='known'?'Unavailable':consoleTheme&&redacted?'Hidden':fmtCents(value.cents)}</span>
    {qualification&&<span className="sr-only"> · {qualification}</span>}</span>
}
