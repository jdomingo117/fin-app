import { useConsoleDayLabel } from '../hooks/useConsoleDayLabel'
import {forecastReadProblem} from '../lib/budgetForecast'
import {Button,DateInput} from './Controls'
import {fmtCents} from '../data'
import {attentionMessage,validAttentionDate} from '../lib/budgetAttention'
import {useBudgetAttention,type BudgetAttentionModel} from './budget/useBudgetAttention'

const classicTargets={everyday:'.budget-hero-main',tools:'.budget-allowance-tools',fallback:'h3'}

/** Classic Budget's checks. Console renders the same state as rows in `views/budget/BudgetNeedsAttention.tsx`. */
export default function BudgetAttention(){
 const formatDay = useConsoleDayLabel()
 const m=useBudgetAttention<HTMLElement>(classicTargets)
 if(!m)return null
 const {b,s,a,root,selected,editable,active,shown,money,quickDate,canSnooze,all,setAll,open,snooze,inspect,showAgain,adjustPlan,undo}=m

 return <section ref={root} aria-label="Budget checks" className="budget-checks">
  <h3 tabIndex={-1} data-module-title className="font-display text-xl font-bold">{active.length?'Things to check':'Budget checks'}</h3>
  <p className="budget-checks-count">{a.active_count} to check{a.total-active.length>0?` · ${a.total-active.length} done or snoozed`:''}.</p>
  {s.details?.controls?.paused&&<p className="detail-copy">Your budget is paused, but real bills and recorded spending can still need attention.</p>}
  {active.length===0&&<p className="outcome-panel">{!a.forecast_available||forecastReadProblem(s,b.readState,!!b.pending)?'A complete spending estimate is unavailable. Review the estimate’s history and evidence in the overview; no overall Within plan conclusion is available.':a.total?'Nothing new to review right now. Earlier checks remain available below.':'No issues detected in the available information. This is not a guarantee that every payment is recorded or that money is available to spend.'}</p>}
  {money.length>0&&<div className="space-y-2"><h4 className="font-semibold">These gaps still remain</h4><p className="detail-copy">Reviewed or snoozed does not mean resolved. Parent and category amounts can overlap—do not add these together.</p><ul className="space-y-2 body-copy">{money.map(i=><li key={i.key} className="flex flex-wrap justify-between gap-2"><span>{i.label} · {i.state==='snoozed'?`show again ${formatDay(i.until)}`:'reviewed'}</span><strong className="tabular-nums">{fmtCents(-i.gap_cents!)}</strong></li>)}</ul></div>}
  <ul className="budget-check-list">{shown.map(i=><li key={i.key} className="budget-check-row" aria-label={`Budget check: ${i.label}`}>
   <div className="flex flex-wrap justify-between gap-2"><h4 className="font-semibold">{i.label}</h4><span className="detail-copy">{i.state==='active'?'Needs a look':i.state==='snoozed'?`Snoozed until ${formatDay(i.until)}`:'Reviewed'}{i.due_date?` · ${i.kind==='bill_unmatched'?'Payment date':'Target date'} ${formatDay(i.due_date)}`:''}</span></div>
   <p className="body-copy">{i.kind==='projected_overspend'?'Recorded spending and your recent spending history suggest this could go over plan by the end of the period.':attentionMessage(i)}</p>
   {i.gap_cents!==null&&(i.kind==='pending_overage'?<p className="body-copy">Pending charges could put you <strong className="tabular-nums">{fmtCents(i.gap_cents)}</strong> over your allowance.</p>:<p className="body-copy">{i.kind==='bill_unmatched'?'Still to match':['projected_overspend','fixed_projected_overspend'].includes(i.kind)?'Projected overage':'Plan shortfall'}: <strong className="tabular-nums">{fmtCents(-i.gap_cents)}</strong></p>)}
   {i.reopened&&<p className="detail-copy text-warn">{i.reopen_reason==='expired'?'Time to check again.':i.reopen_reason==='gap_worsened'?'This shortfall has grown enough to need another look.':i.reopen_reason==='due_date_changed'?'The date changed, so this needs another look.':'The relevant evidence changed, so this needs another look.'}</p>}
   <div className="budget-priority-actions">
    {i.kind==='pending_overage'?<a href="/ledger" className="inline-flex min-h-11 items-center">Review pending charges</a>:i.line_id||i.kind==='overspend'||i.kind==='projected_overspend'?<Button onClick={()=>inspect(i)}>{(i.kind==='overspend'||i.kind==='projected_overspend')&&!i.key.startsWith('category:')?'Review everyday spending':`Review ${i.label}`}</Button>:['changed_matches','unassigned_credits','uncategorized'].includes(i.kind)?<a href="/ledger" className="inline-flex min-h-11 items-center text-accent-ink underline">Review in Ledger</a>:i.kind==='check_data'?<a href="/accounts" className="inline-flex min-h-11 items-center text-accent-ink underline">Check accounts and imports</a>:<Button disabled={!editable||!s.details?.lifecycle?.is_latest} onClick={adjustPlan}>Adjust plan</Button>}
    <div className="budget-reminder-controls">
    {a.editable&&i.state==='active'&&canSnooze&&<button type="button" className="budget-text-action" disabled={!editable||!!selected} onClick={()=>void snooze(i)}>Remind me on {new Intl.DateTimeFormat('en-AU',{day:'numeric',month:'short',timeZone:'UTC'}).format(new Date(quickDate+'T00:00:00Z'))}</button>}
    <details className="budget-review-options"><summary>Reminder options</summary>
    {i.kind==='pending_overage'&&<Button variant="ghost" onClick={()=>inspect(i)}>Inspect allowance</Button>}
    {i.state!=='active'&&<Button variant="ghost" disabled={!editable} onClick={()=>showAgain(i)}>Show this again now</Button>}
    <button type="button" data-issue={i.key} disabled={!editable} className="min-h-11 rounded-lg border border-[var(--hair)] px-4 py-3 disabled:opacity-50" onClick={()=>open(i)}>Review this check</button>
    </details>
    {a.editable&&<p className="detail-copy text-muted">Reminders don’t change your plan or resolve this check.</p>}
    </div>
   </div>
  </li>)}</ul>
  {(all||a.total>shown.length)&&<Button variant="ghost" onClick={()=>setAll(!all)}>{all?'Show priority check':`See all ${a.total} budget checks`}</Button>}
  {!a.editable&&<p className="detail-copy">Earlier and future checks are read-only. Reminder preferences are available for the budget currently in progress.</p>}
  {selected&&<AttentionReviewForm model={m}/>}
  {a.undo_operation_id&&<Button variant="ghost" disabled={!editable||!!selected} onClick={undo}>Undo last review preference</Button>}
 </section>
}

/** The review choice for one check: reviewed, or a reminder date. */
export function AttentionReviewForm({model:m,redacted}:{model:BudgetAttentionModel;redacted?:boolean}){
 const formatDay = useConsoleDayLabel()
 const {b,a,period,heading,issue,stale,editable,choice,setChoice,date,setDate,accepted,setAccepted,save,leave,refreshToken}=m
  return <form aria-busy={b.busy} aria-label="Review budget check" className="outcome-panel space-y-4" onSubmit={e=>{e.preventDefault();void save()}}>
   <h4 ref={heading} tabIndex={-1} className="font-semibold">Choose when to look at this again · {issue?.label??'Check changed'}</h4>
   {stale&&<p role="alert" className="body-copy text-warn">The saved facts changed. Your choice is retained, but you need to review the latest check before saving.</p>}
   <fieldset disabled={!editable||stale} className="space-y-3">
    <label className="flex min-h-11 items-start gap-3"><input type="radio" name="attention-choice" checked={choice==='acknowledged'} onChange={()=>{setChoice('acknowledged');setAccepted(false)}}/><span>I’ve reviewed this · keep the reminder quiet until this budget ends, unless something important changes.</span></label>
    <label className="flex min-h-11 items-start gap-3"><input type="radio" name="attention-choice" checked={choice==='snoozed'} onChange={()=>{setChoice('snoozed');setAccepted(false)}}/><span>Remind me on a date I choose.</span></label>
    {choice==='snoozed'&&<label className="grid gap-2"><span className="field-label">Show this again on</span><DateInput ariaLabel="Show this again on" value={date} onChange={value=>{setDate(value);setAccepted(false)}}/><span className="detail-copy">Choose a date after {formatDay(a.as_of)}, no later than {formatDay(period.end_date)}.</span></label>}
    <p className="body-copy">This does not fix the issue or change money. {issue?.gap_cents!=null?<>A shortfall that grows by at least {redacted?'a set amount':fmtCents(issue.threshold_cents)}, a changed due date or a meaningful change in evidence brings the check back sooner. Small ordinary spending changes do not repeatedly reset it.</>:'A meaningful change in the relevant evidence brings this check back sooner.'}</p>
    <label className="flex min-h-11 items-start gap-3"><input type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>I understand the budget amounts and any shortfall stay unchanged.</span></label>
    <Button type="submit" disabled={!accepted||choice==='snoozed'&&!validAttentionDate(date,a.as_of,period.end_date)}>Save review preference</Button>
   </fieldset>
   {stale&&issue&&<Button variant="ghost" disabled={!editable} onClick={refreshToken}>Review latest check</Button>}
   <Button variant="ghost" disabled={b.busy||!!b.pending} onClick={leave}>Leave review choice</Button>
  </form>
}
