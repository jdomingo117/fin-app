import {useMemo} from 'react'
import {Button} from '../Controls'
import {fmtCents} from '../../data'
import {useReport} from '../../hooks/useReport'
import {recurrenceSummary,recurrenceKey} from '../../lib/recurrenceScope'
import ReportStatus from '../ReportStatus'
import {shortMerchant} from '../../lib/recurring'
import {IMPORT_GAP_NOTE,cadenceLabel,classifySuggestions,merchantLabel,rollForward,type Suggestion} from '../../lib/budgetBillSuggestions'
import type {BudgetItem,BudgetItemConfig,BudgetRecurringEvidence} from '../../lib/budgetItems'
import {useAccountActivity} from './useAccountActivity'

const cadenceMap:Record<string,BudgetItemConfig['cadence']>={Weekly:'weekly',Biweekly:'fortnightly',Monthly:'monthly',Quarterly:'quarterly',Annual:'annual'}
const dayFmt=new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
const at=(date:string)=>{try{return dayFmt.format(new Date(`${date}T00:00:00Z`))}catch{return date}}
type Override={id:string;account_id:string;merchant_key:string;state:string;amount_cents:number|null;cadence:string|null;next_date:string|null}

/** One regular payment found in recorded spending, with what reviewing it would propose. */
export type BillSuggestion={key:string;name:string;account:string;stopped:true}|{key:string;name:string;account:string;stopped:false
  cadence:string;next:string;fixed:boolean;expected:number;importGap:boolean;saved?:BudgetItem;changed:boolean
  review:{item:BudgetItem|undefined;proposal:Partial<BudgetItemConfig>}|null}
/** A pattern that doesn't look like a current bill, with the pause to review when it's still planned. */
export type QuietSuggestion={key:string;name:string;account:string;text:string;pause:BudgetItem|null}

/**
 * The workspace bill finder's suggestions, using the same rules and wording as assisted setup
 * (lib/budgetBillSuggestions). Suggestions only: reviewing one opens the existing bill
 * form with the values filled in; nothing is added until the owner saves it.
 */
export function useBillSuggestions(evidence:BudgetRecurringEvidence,items:BudgetItem[],recurring:Override[],accountName:(id:string)=>string){
  const activity=useAccountActivity()
  const proposals=evidence.proposals.map(g=>({account_id:g.account_id,merchant_key:g.merchant_key}))
  const namesReport=useReport(['bill names',proposals,evidence.as_of],tenant=>recurrenceSummary(tenant,evidence.as_of,[],'reporting',proposals))
  const names=namesReport.data?.names ?? new Map<string,string>()
  const nameFor=(account:string,key:string)=>merchantLabel(key,new Map([[key,shortMerchant(names.get(recurrenceKey(account,key)) ?? key)]]))
  const last=useMemo(()=>new Map((activity??[]).map(a=>[a.account_id,a.last_activity_date])),[activity])
  const today=evidence.as_of
  const all=classifySuggestions(evidence,last)
  const offer=all.filter(s=>s.kind==='current'||s.kind==='import-gap').sort((a,b)=>(b.signal?.expected??0)-(a.signal?.expected??0)).map((s):BillSuggestion=>{
    const key=`${s.account_id}:${s.merchant_key}`,name=nameFor(s.account_id,s.merchant_key),account=accountName(s.account_id)
    const saved=items.find(i=>i.config?.source_account_id===s.account_id&&i.config?.source_merchant_key===s.merchant_key)
    const override=recurring.find(r=>r.account_id===s.account_id&&r.merchant_key===s.merchant_key)
    if(override&&override.state!=='active')return {key,name,account,stopped:true}
    const sig=s.signal!
    const cadence=override?.cadence??sig.cadence,expected=Math.round(override?.amount_cents??sig.expected)
    const next=rollForward(override?.next_date??sig.nextExpected,cadence,today)
    const changed=!!saved&&(saved.config!.amount_cents!==expected||saved.config!.cadence!==cadenceMap[cadence])
    const review=(!saved||changed)&&!saved?.archived?{item:saved,proposal:{name:saved?.name??name.slice(0,60),amount_cents:expected,cadence:cadenceMap[cadence],anchor:saved?.config?.anchor??next,
      source_account_id:s.account_id,source_merchant_key:s.merchant_key,recurring_id:override?.id??null,state:saved?.config?.state??'saving'}}:null
    return {key,name,account,stopped:false,cadence,next,fixed:sig.kind==='fixed',expected,importGap:s.kind==='import-gap',saved,changed,review}
  })
  const quiet=all.filter(s=>s.kind!=='current'&&s.kind!=='import-gap').map((s):QuietSuggestion=>{
    const saved=s.kind==='stopped'?items.find(i=>i.config?.source_account_id===s.account_id&&i.config?.source_merchant_key===s.merchant_key&&!i.archived):undefined
    return {key:`${s.account_id}:${s.merchant_key}`,name:nameFor(s.account_id,s.merchant_key),account:accountName(s.account_id),text:quietText(s),pause:saved&&saved.config?.state!=='paused'?saved:null}
  })
  return {namesReport,offer,quiet}
}
const quietText=(s:Suggestion)=>s.kind==='stopped'?`No payment since around ${at(s.signal!.nextExpected)}, so it looks like this stopped.`:s.kind==='possible-annual'?'Seen twice, about a year apart. Add it yourself if it’s a yearly bill.':'Too many payments to check automatically. Add it yourself if it’s a bill.'
/** The amount a suggestion expects, with "about" when it varies. */
export const suggestionAmount=(s:Extract<BillSuggestion,{stopped:false}>,money:(cents:number)=>string=fmtCents)=>`${s.fixed?'':'about '}${money(s.expected)}`
/** Where and how often a suggestion is paid. */
export const suggestionMeta=(s:Extract<BillSuggestion,{stopped:false}>)=>`${s.account} · ${cadenceLabel[s.cadence]??s.cadence} · next due ${at(s.next)}${s.fixed?'':' · amount varies'}`
/** What a suggestion means for a bill that's already planned. */
export const suggestionSaved=(s:Extract<BillSuggestion,{stopped:false}>,money:(cents:number)=>string=fmtCents)=>s.saved?(s.changed?`In your plan at ${money(s.saved.config!.amount_cents)}. The latest charges suggest a new amount or timing.`:'Already in your plan.'):null

/** Classic Budget's bill finder. Console shows the same suggestions as rows in its Bill suggestions module. */
export default function BudgetBillFinder({evidence,items,recurring,accountName,canWrite,onReview}:{
  evidence:BudgetRecurringEvidence;items:BudgetItem[];recurring:Override[];accountName:(id:string)=>string;canWrite:boolean
  onReview:(item:BudgetItem|undefined,proposal:Partial<BudgetItemConfig>)=>void
}){
  const {namesReport,offer,quiet}=useBillSuggestions(evidence,items,recurring,accountName)
  function row(s:BillSuggestion){
    if(s.stopped)return <li key={s.key} className="budget-detected-bill"><div className="min-w-0"><strong>{s.name}</strong><span className="block detail-copy text-muted">{s.account} · you stopped tracking this, so it isn’t suggested.</span></div></li>
    const saved=suggestionSaved(s)
    return <li key={s.key} className="budget-detected-bill">
      <div className="min-w-0">
        <strong>{s.name}</strong>
        <span className="block detail-copy text-muted">{suggestionMeta(s)}</span>
        {s.importGap&&<span className="block detail-copy text-muted">{IMPORT_GAP_NOTE}</span>}
        {saved&&<span className="block detail-copy text-muted">{saved}</span>}
      </div>
      <span className="budget-detected-bill-amount">{suggestionAmount(s)}</span>
      {s.review&&<Button variant="ghost" disabled={!canWrite} ariaLabel={`${s.saved?'Review the update to':'Review'} ${s.name}`}
        onClick={()=>onReview(s.review!.item,s.review!.proposal)}>{s.saved?'Review update':'Review and add'}</Button>}
    </li>
  }

  if(namesReport.error||namesReport.pending||!namesReport.data)return <ReportStatus report={namesReport} label="Bill names"/>
  return <details id="budget-find-bills" className="glass p-5"><summary className="min-h-11 cursor-pointer py-3 font-semibold">Find bills from recorded spending</summary>
    <p className="body-copy text-muted">Regular payments we found in this budget’s accounts. Check each one before adding it. Nothing is added until you save it.</p>
    {offer.length?<ul className="budget-coverage-list mt-3">{offer.map(row)}</ul>:<p className="body-copy mt-3">No regular payments found yet. You can always add a bill yourself.</p>}
    {quiet.length>0&&<details className="mt-3"><summary className="min-h-11 cursor-pointer py-2 detail-copy">Other patterns we noticed ({quiet.length})</summary>
      <ul className="detail-copy space-y-2 pt-2">{quiet.map(s=><li key={s.key}><strong>{s.name}</strong> · {s.account} · {s.text}{s.pause&&<> It’s still in your plan. <Button variant="ghost" disabled={!canWrite} ariaLabel={`Review pausing ${s.name}`} onClick={()=>onReview(s.pause!,{...s.pause!.config,state:'paused'})}>Review pausing it</Button></>}</li>)}</ul></details>}
    {evidence.limited&&<p className="detail-copy text-muted mt-3">We checked the {evidence.group_limit} merchants that look most like regular bills, out of {evidence.group_count} you’ve paid. Add any others yourself.</p>}
  </details>
}
