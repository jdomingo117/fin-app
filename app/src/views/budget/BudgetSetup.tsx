import { BudgetWorkflowInput, useBudgetWorkflowUI } from '../../components/budget/BudgetWorkflowUI'
import { ConsoleRow, ConsoleWarning } from '../../components/console/ConsoleParts'
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges'
import { useConsoleDayLabel } from '../../hooks/useConsoleDayLabel'
import BudgetSetupInputSummary from '../../components/BudgetSetupInputSummary'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useBudget } from '../../contexts/BudgetContext'
import { addDays } from '../../lib/budget'
import { blankSetup, readSavedSetup, setupPeriod, setupSummary, validateSetup, type Setup } from '../../lib/budgetWorkspace'
import BudgetAssistance from '../../components/BudgetAssistance'
import {BUDGET_ASSIST_METHOD,assistedLineSources,convertAssistanceToManual} from '../../lib/budgetAssistance'
import {budgetDate} from '../../lib/budgetConsole'
import BudgetTaskPanel from '../../components/BudgetTaskPanel'
import {assistanceSteps,AssistanceStepIcon} from '../../components/budget/BudgetAssistanceSteps'
import BudgetEditTable from '../../components/budget/BudgetEditTable'
import BudgetAmountInput from '../../components/budget/BudgetAmountInput'
import type { BudgetWorkspace } from './useBudgetWorkspace'

/* Budget setup, editing and the empty-workspace entry, shared by the Classic and Console pages. */

const purposeNames={everyday:'Everyday spending',fixed:'Regular bills',reserve:'Set money aside',contribution:'Planned transfer'}
function Field({label,children,hint}:{label:string;children:ReactNode;hint?:string}) {
  const {fieldLabel}=useBudgetWorkflowUI()
  return <label className="grid min-w-0 gap-2"><span className={fieldLabel}>{label}</span>{children}{hint&&<span className="detail-copy text-muted">{hint}</span>}</label>
}
function MoneyField({label,value,onChange,hint}:{label:string;value:number;onChange:(v:number)=>void;hint?:string}) {
  return <Field label={label} hint={hint}><BudgetAmountInput label={label} value={value} onChange={onChange}/></Field>
}
function Balance({setup,both}:{setup:Setup;both:boolean}) {
  const b=useBudget()
  const {consoleStyle,money,review:reviewClass}=useBudgetWorkflowUI()
  try {
    const summary=setupSummary(setup,b.snapshot?.details?.controls?.archives.map(a=>a.line_id))
    return <div className={`${reviewClass} space-y-2`} aria-live="polite">{consoleStyle&&<h3 className="console-module-title" data-module-title>Funding summary</h3>}<p>Expected income: <strong>{money(setup.income_cents)}</strong></p><p>Existing cash to use once: <strong>{money(setup.opening_drawdown_cents)}</strong></p><p>Total to plan with this period: <strong>{money(summary.current.resources)}</strong></p>
      <p>Planned across your allowances: <strong>{money(summary.current.allocated)}</strong></p>
      <p className={summary.current.fundingGap?'text-warn':'text-ink'}>{summary.current.fundingGap?'More planned than available':'Not yet given a job'}: <strong>{money(summary.current.fundingGap||summary.current.unallocated)}</strong></p>
      {both&&<p className={summary.future.fundingGap?'text-warn':'text-muted'}>Future periods use income only; archived allowances stay at zero. {summary.future.fundingGap?`Funding gap: ${money(summary.future.fundingGap)}`:`Not yet allocated: ${money(summary.future.unallocated)}`}</p>}
      <p className="detail-copy text-muted">These are planning amounts, not your bank balance or a promise of money you can spend.</p></div>
  }catch{return <p role="alert">These amounts are too large to total safely. Please reduce them.</p>}
}

/** Whether a setup, assistance or plan editor replaces the page's content. */
export function hasSetupFlow({budget:{snapshot:s,editing},assisting}:BudgetWorkspace){return !!s&&((assisting&&!s.plan)||!!editing)}

/** The assistance, setup or plan editor that replaces the page's content while it is open. */
export function BudgetSetupFlow({workspace:w}:{workspace:BudgetWorkspace}){
  const {Button,consoleStyle}=useBudgetWorkflowUI()
  const resumeClass=consoleStyle?'console-budget-setup-card':'budget-setup-resume'
  const titleClass=consoleStyle?'console-module-title':'font-semibold'
  const {snapshot:s,editing,setEditing,loading,busy,pending}=w.budget
  const {assisting,setAssisting,assistanceBase,assistanceOpen,setAssistanceOpen,setupOpen,setSetupOpen,root,assist}=w
  const budget=w.budget
  return <>{assisting&&s&&!s.plan?<><section className={resumeClass}><h3 className={titleClass}>Your history review is in progress</h3><p className="body-copy">Your account scope, inputs and optional change stay here in this session. Nothing is saved until you save a draft.</p><Button disabled={loading||busy} className="budget-assistance-resume" onClick={()=>setAssistanceOpen(true)}>Continue history review</Button></section><BudgetTaskPanel consoleStyle={consoleStyle} title="Help me build a budget" returnFocus={()=>root.current?.querySelector<HTMLElement>('.budget-assistance-resume')??null} open={assistanceOpen} retainOnClose onClose={()=>setAssistanceOpen(false)} description="You can close this at any time. Your choices are kept until you leave Budget."><Button variant="ghost" disabled={loading||busy} onClick={()=>void budget.refresh()}>Refresh setup data</Button><BudgetAssistance baseSetup={assistanceBase??undefined} onUse={setup=>{setAssisting(false);setEditing(setup);setSetupOpen(true)}} onManual={setup=>{setAssisting(false);setEditing(setup);setSetupOpen(true)}} onClose={()=>{setAssisting(false);setSetupOpen(true)}}/></BudgetTaskPanel></>:editing&&s?(s.plan?<BudgetEditor key={s.plan.id} setup={editing} active/>:<><section className={resumeClass}><h3 className={titleClass}>Your setup is in progress</h3><p className="body-copy">Your choices stay here while you move around the app. Save a draft to keep them after a reload.</p><Button disabled={loading||busy} onClick={()=>setSetupOpen(true)}>Continue setup</Button><Button variant="ghost" disabled={busy||!!pending} onClick={()=>{if(window.confirm('Discard this unsaved setup? Your last saved draft stays unchanged.'))setEditing(null)}}>Discard unsaved setup</Button></section><BudgetTaskPanel consoleStyle={consoleStyle} title="Build your budget" returnFocus={()=>root.current?.querySelector<HTMLElement>('.budget-review-saved-draft:not(:disabled)')??null} open={setupOpen} retainOnClose onClose={()=>setSetupOpen(false)} description="Close to keep your choices in this session. Save a draft to keep them after a reload; saving does not start a budget."><Button variant="ghost" disabled={loading||busy} onClick={()=>void budget.refresh()}>Refresh setup data</Button>{loading&&<p role="status">Refreshing setup data. Your choices stay here.</p>}<BudgetEditor key="setup" setup={editing} active={false} onAssistance={()=>assist(editing)}/></BudgetTaskPanel></>):null}</>
}

/** The empty-workspace entry: guided or manual setup, a saved draft and account history coverage. */
export function BudgetEntry({workspace:w}:{workspace:BudgetWorkspace}){
  const {snapshot:s,draft,busy,pending,canWrite,setEditing}=w.budget
  const {role,savedSetup,assist,setCoverageOpen}=w
  if(!s)return null
  return <><SavedDraftReview/><section className="budget-entry" aria-labelledby="budget-entry-title">
      <div className="budget-entry-main">
        <div>
          <h3 id="budget-entry-title">A plan that starts with you</h3>
          <p className="budget-entry-lead">Use the history you have, or start with your own numbers. No bank connection needed.</p>
          <div className="budget-entry-actions">
            <button type="button" className="budget-entry-guided" disabled={!canWrite} onClick={()=>assist(savedSetup??blankSetup())}>Help me build a budget <span className="budget-entry-arrow" aria-hidden="true">↗</span></button>
            <button type="button" className="budget-text-action" disabled={!canWrite} onClick={()=>{if(!draft?.draft||window.confirm('Start a new setup? Your saved draft stays unchanged until you explicitly save a replacement.'))setEditing(blankSetup())}}>Enter my own amounts <span className="budget-entry-arrow" aria-hidden="true">→</span></button>
            {savedSetup&&<button type="button" className="budget-text-action" disabled={!canWrite} onClick={()=>setEditing(savedSetup)}>Continue saved draft <span className="budget-entry-arrow" aria-hidden="true">→</span></button>}
          </div>
        </div>
        <ol className="budget-entry-track" role="list" aria-label="Guided setup steps">
          {assistanceSteps.map(({part,label,icon})=><li key={part}>
            <span className="budget-entry-node"><AssistanceStepIcon path={icon}/></span>
            <div><span className="budget-entry-step-number" aria-hidden="true">0{part}</span>{label}</div>
          </li>)}
        </ol>
      </div>
      {role==='owner'&&s.accounts.some(a=>a.currency==='AUD')&&<button type="button" className="budget-text-action budget-entry-coverage" disabled={busy||!!pending} onClick={()=>setCoverageOpen(true)}>Review account history coverage <span className="budget-entry-arrow" aria-hidden="true">↗</span></button>}
      {!!draft?.draft&&!savedSetup&&<p className="detail-copy mt-3 text-warn">A partial or older setup is saved safely, but this preview cannot open its format yet. It has not been replaced or activated. You can start a new setup explicitly.</p>}
      {draft?.stale&&<p className="detail-copy mt-3 text-warn">Your account information changed since this draft was saved. Review it before starting your budget.</p>}
    </section></>
}

export function AccountScope() {
  const formatDay = useConsoleDayLabel()
  const {snapshot:s}=useBudget();if(!s?.period)return null
  const scope=s.account_scope.filter(m=>m.start_date<s.period!.end_date&&(!m.end_date||m.end_date>s.period!.start_date))
  return scope.length?<ul className="space-y-2 body-copy">{scope.map(m=><li key={`${m.original_account_id}:${m.role}:${m.start_date}`}>{s.accounts.find(a=>a.id===m.account_id)?.name??'Account no longer available'} · {m.role==='activity'?'Activity included':'Savings destination only'} · from {formatDay(m.start_date)}{m.end_date?` until ${formatDay(addDays(m.end_date,-1))}`:''}</li>)}</ul>:<p className="body-copy">No accounts selected. Your plan works without linked activity.</p>
}

function SetupProgress({current}:{current:0|1}) {
  const {consoleStyle}=useBudgetWorkflowUI()
  return <ol role="list" className={consoleStyle ? "console-budget-setup-progress" : "budget-setup-progress"} aria-label="Budget setup progress">
    {['Set up','Review saved draft','Start budget'].map((label,index)=><li key={label} aria-current={index===current?'step':undefined}><span>{index+1}.</span> {label}</li>)}
  </ol>
}

function BudgetEditor({setup,active,onAssistance}:{setup:Setup;active:boolean;onAssistance?:()=>void}) {
  const formatDay = useConsoleDayLabel()
  const b=useBudget(),s=b.snapshot!,form=useRef<HTMLFormElement>(null)
  const { guardTaskNavigation, setEditing } = b
  const {Button,DateInput,Select,consoleStyle,fieldLabel,money,review:reviewClass}=useBudgetWorkflowUI()
  const moduleClass = consoleStyle ? 'console-budget-setup-card' : 'glass p-5'
  const cardSpacing = `${moduleClass} space-y-4`
  const surface = consoleStyle ? 'hub' : undefined
  const [changed, setChanged] = useState(false)
  const protect = consoleStyle && active && changed
  useUnsavedChanges(protect)
  useEffect(() => {
    if (!protect) return
    return guardTaskNavigation(proceed => {
      if (!window.confirm('Leave Budget and discard unsaved allocation changes?')) return
      setEditing(null)
      proceed()
    })
  }, [protect, guardTaskNavigation, setEditing])
  const [review,setReview]=useState(false),[accepted,setAccepted]=useState(false),[scope,setScope]=useState<'period'|'period-and-future'>('period')
  const [localError,setLocalError]=useState('')
  useEffect(()=>{if(active){const heading=form.current?.querySelector<HTMLElement>('h3');if(heading){heading.tabIndex=-1;heading.focus()}}},[active])
  useEffect(()=>{setReview(false);setAccepted(false)},[s,b.draft?.draft_version])
  function change(next:Setup){setChanged(true);b.setEditing(next.assistance?convertAssistanceToManual(next,setup):next);setAccepted(false);setReview(false)}
  function lineChange(id:string,patch:Partial<Setup['lines'][number]>) {change({...setup,lines:setup.lines.map(l=>l.id===id?{...l,...patch}:l)})}
  let period:ReturnType<typeof setupPeriod>|null=null,gap=false
  try{period=setupPeriod(setup);const sums=setupSummary(setup,s.details?.controls?.archives.map(a=>a.line_id));gap=sums.current.fundingGap>0||((!active||scope==='period-and-future')&&sums.future.fundingGap>0)}catch{}
  const unavailable=setup.account_ids.some(id=>!s.accounts.some(a=>a.id===id&&a.currency==='AUD'))
  const staleAssistance=!!setup.assistance&&!setup.assistance.manual&&(setup.assistance.source_revision!==s.source_revision||setup.assistance.method!==BUDGET_ASSIST_METHOD)
  const disabled=!b.canWrite||unavailable||staleAssistance
  const saveDisabled=disabled||(gap&&!accepted)
  const saveFailed=consoleStyle&&b.errorKind==='save'&&!b.pending
  function preview(){
    if(!form.current?.reportValidity())return
    try{validateSetup(setup);setReview(true);setLocalError('')}catch(e){setLocalError(e instanceof Error?e.message:'Check your plan.')}
  }
  async function save(){
    if(!form.current?.reportValidity()||!review||saveDisabled)return
    if(active)await b.run({action:'revise',plan_id:s.plan!.id,period_id:s.period!.id,expected_plan:s.plan!.version,scope,income_cents:setup.income_cents,opening_drawdown_cents:setup.opening_drawdown_cents,accept_gap:accepted,lines:setup.lines.map(l=>({line_id:l.id,amount_cents:l.allocation_cents}))})
    else await b.run({action:'save_draft',expected_draft:b.draft?.draft_version??'0',payload:setup})
  }
  const Heading=active?'h3':'h4'
  const moduleTitle = consoleStyle ? 'console-module-title' : 'font-semibold'
  // Review validates the draft; activation remains a separate saved-draft action.
  return <form ref={form} onSubmit={e=>e.preventDefault()} onInvalidCapture={e=>{for(let node=(e.target as HTMLElement).parentElement;node&&node!==form.current;node=node.parentElement)if(node instanceof HTMLDetailsElement)node.open=true}} className={`${active?'mt-5':'budget-setup'} space-y-4`} aria-label={active?'Adjust allocation plan':'Manual budget setup'} aria-busy={b.busy}>
    {!consoleStyle&&changed&&b.errorKind==='save'&&<p role="status" className="body-copy">Your edits are still here.</p>}
    {!active&&<SetupProgress current={0}/>}
    <fieldset disabled={!b.canWrite} className="space-y-4 min-w-0">
    {staleAssistance&&<div className={`${reviewClass} text-warn space-y-2`}><p>The account history behind these suggestions changed. Review the suggestions again or save your amounts and goal as your own estimates.</p><Button variant="ghost" onClick={()=>change(convertAssistanceToManual(setup))}>Keep as manual estimates</Button></div>}
    {active&&<div className={moduleClass} data-console-surface={surface}><Heading data-module-title className={consoleStyle ? moduleTitle : 'font-display text-xl font-bold'}>Adjust your plan</Heading><p className="body-copy mt-2">Change the amounts, then review exactly which periods they apply to.</p></div>}
    {!active&&<div className={cardSpacing} data-console-surface={surface}><Heading data-module-title className={moduleTitle}>Budget dates</Heading><div className="grid gap-4 md:grid-cols-2">
      <Field label="Budget rhythm"><Select ariaLabel="Budget rhythm" value={setup.frequency} onChange={frequency=>change({...setup,frequency:frequency as Setup['frequency']})}><option value="monthly">Monthly · calendar months</option><option value="fortnightly">Every two weeks · 14 days</option></Select></Field>
      <Field label="Start with the period containing" hint="Monthly budgets include the whole calendar month, including earlier recorded activity."><DateInput ariaLabel="Start with the period containing" value={setup.start_date} onChange={start_date=>change({...setup,start_date})}/></Field>
      {setup.frequency==='fortnightly'&&<Field label="A two-week cycle start date" hint="Choose a date such as payday. It anchors the repeating 14-day periods."><DateInput ariaLabel="A two-week cycle start date" value={setup.anchor??''} onChange={anchor=>change({...setup,anchor})}/></Field>}
    </div><details className="budget-setup-option"><summary>Accounts & timezone · {setup.account_ids.length} selected</summary><div className="space-y-4">
      <Field label="Budget timezone" hint="Dates and period boundaries follow this timezone."><BudgetWorkflowInput aria-label="Budget timezone" className="budget-input" required value={setup.timezone} onChange={e=>change({...setup,timezone:e.target.value})}/></Field>
    <p className="body-copy">Currency: AUD. This initial version does not combine currencies.</p>
    <fieldset><legend className={`${fieldLabel} mb-2`}>Include account activity (optional)</legend><p className="detail-copy text-muted mb-2">Choose the accounts that pay for this budget. Savings-only accounts can stay out. Selecting an account does not prove its history is complete.</p>
      {s.accounts.length?s.accounts.map(a=><label key={a.id} className="flex min-h-11 items-center gap-3 py-2"><BudgetWorkflowInput type="checkbox" disabled={a.currency!=='AUD'} checked={setup.account_ids.includes(a.id)} onChange={e=>change({...setup,account_ids:e.target.checked?[...setup.account_ids,a.id]:setup.account_ids.filter(id=>id!==a.id)})}/><span>{a.name} · {a.currency}{a.currency!=='AUD'?' · Not supported yet':''}</span></label>):<p>No accounts yet? You can still make a manual plan.</p>}
    </fieldset></div></details>{unavailable&&<p role="alert" className="text-warn">A draft account is unavailable. Start a new draft or restore the account before activating.</p>}</div>}
    <div className={cardSpacing} data-console-surface={surface}><Heading data-module-title className={moduleTitle}>{active?'Amounts to plan with':'Money to plan with'}</Heading><div className="grid gap-4 md:grid-cols-2">
      <MoneyField label="Expected income this period (AUD)" value={setup.income_cents} onChange={income_cents=>change({...setup,income_cents})} hint="Your estimate, not income already received. Zero is okay."/>
      {active?<MoneyField label="Existing cash to use this period (AUD)" value={setup.opening_drawdown_cents} onChange={opening_drawdown_cents=>change({...setup,opening_drawdown_cents})} hint="An optional, one-off top-up. Do not include money already set aside in a reserve. This will not repeat in future periods."/>:<details className="budget-setup-option"><summary>Use existing cash (optional){setup.opening_drawdown_cents>0&&` · ${money(setup.opening_drawdown_cents)}`}</summary><MoneyField label="Existing cash to use this period (AUD)" value={setup.opening_drawdown_cents} onChange={opening_drawdown_cents=>change({...setup,opening_drawdown_cents})} hint="An optional, one-off top-up. Do not include money already set aside in a reserve. This will not repeat in future periods."/></details>}
    </div></div>
    <div className={cardSpacing} data-console-surface={surface}><Heading data-module-title className={moduleTitle}>{active?'Your allowances':'Give the money a job'}</Heading><p className="body-copy">Everyday spending is for flexible costs. Add a separate allowance if you want to plan for bills or put money aside. These amounts do not move money.</p>
      <BudgetEditTable setup={setup} active={active} saved={new Map((active?s.lines??[]:[]).map(l=>[l.id,l.allocation_cents]))}
        goals={new Set((s.details?.items??[]).filter(i=>i.config?.type==='goal').map(i=>i.line_id))}
        sources={assistedLineSources(setup,s.source_revision)}
        onLine={lineChange} onRemove={id=>change({...setup,lines:setup.lines.filter(l=>l.id!==id)})}/>
      {!active&&setup.lines.some(l=>l.kind==='reserve')&&<p className="detail-copy text-muted">“Already set aside” is existing money at the start date, not new income or verified savings progress.</p>}
      <p className="detail-copy text-muted">Press Enter to move to the next amount. Nothing is saved until you review and save.</p>
      {!active&&setup.lines.length<100&&<div className="flex flex-wrap gap-2">{(['fixed','reserve','contribution'] as const).map(kind=><Button key={kind} variant="ghost" onClick={()=>change({...setup,lines:[...setup.lines,{id:crypto.randomUUID(),kind,name:purposeNames[kind],allocation_cents:0,opening_cents:0}]})}>Add {purposeNames[kind].toLowerCase()}</Button>)}</div>}
      {!active&&<p className="detail-copy text-muted">Start with simple allowances here. After activation, add goal targets and dates—or finish setting up an allowance in Bills and things you’re saving for. No funding is confirmed automatically.</p>}
    </div>
    {active&&<fieldset className={`${moduleClass} space-y-2`} data-console-surface={surface}><legend className={fieldLabel}>Apply this change to</legend>{(['period','period-and-future'] as const).map(option=><label key={option} className="flex min-h-11 items-center gap-3"><BudgetWorkflowInput type="radio" name="budget-scope" checked={scope===option} onChange={()=>{setScope(option);setAccepted(false);setReview(false)}}/>{option==='period'?'This saved period only':'This period and future periods'}</label>)}<p className="detail-copy text-muted">Future periods never repeat your existing-cash top-up. Past periods are not changed.</p></fieldset>}
    {!active&&<BudgetSetupInputSummary setup={setup}/>}
    <Balance setup={setup} both={!active||scope==='period-and-future'}/>
    {localError&&<p role="alert" className="text-neg">{localError}</p>}
    {!review?<Button disabled={disabled} onClick={preview}>Review my plan</Button>:<div className={cardSpacing} data-console-surface={surface}><Heading data-module-title className={moduleTitle}>Check before saving</Heading>
      <p className="body-copy">{period?`${formatDay(period.start)} – ${formatDay(addDays(period.end,-1))} · ${period.timezone}`:'Choose valid dates and timezone.'} · {setup.account_ids.length} activity accounts · {active?(scope==='period'?'This period only':'This period and future periods'):'This period and future plan'}</p>
      {gap&&<label className="flex items-start gap-3 py-3"><BudgetWorkflowInput type="checkbox" className="mt-1" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>I understand I have planned more than the expected resources shown above. I’ll need to adjust the plan or find extra money. This is not an affordability check.</span></label>}
      <p className="body-copy">{active?'Saving changes your allocation plan, not your bank accounts.':'Next you’ll review the saved draft and choose whether to start your budget.'}</p>
      {saveFailed ? <div role="alert" className="outcome-panel console-budget-save-result flex flex-wrap items-center gap-3">
        <p className="grow">Budget changes couldn't be saved. Your edits are still here.</p>
        <Button disabled={saveDisabled} onClick={()=>void save()}>Try again</Button>
      </div> : <Button disabled={saveDisabled} onClick={()=>void save()}>{active?'Save plan changes':'Save setup draft'}</Button>}
    </div>}
    </fieldset>
    {!active&&onAssistance&&<Button variant="ghost" disabled={b.busy||!!b.pending} onClick={onAssistance}>Check history for this draft</Button>}
    <Button variant="ghost" disabled={b.busy||!!b.pending} onClick={()=>{if(window.confirm('Leave these unsaved edits? Your last saved budget or draft will stay unchanged.'))b.setEditing(null)}}>Leave editor</Button>
  </form>
}

/** Only saved setup is eligible to activate. The separate review survives neither edits nor refresh. */
export function SavedDraftReview() {
  const {Button,consoleStyle,money}=useBudgetWorkflowUI()
  const b=useBudget(),[review,setReview]=useState(false),[accepted,setAccepted]=useState(false)
  useEffect(()=>{setReview(false);setAccepted(false)},[b.draft,b.snapshot])
  const setup=readSavedSetup(b.draft?.draft)
  if(b.snapshot?.plan||b.editing||!setup)return null
  let valid=true,gap=true
  try{validateSetup(setup);const sums=setupSummary(setup);gap=sums.current.fundingGap>0||sums.future.fundingGap>0}catch{valid=false}
  const legacy=!!setup.assistance&&!setup.assistance.manual&&(!setup.assistance.reviewed_inputs||setup.assistance.method!==BUDGET_ASSIST_METHOD)
  const stale=b.draft?.stale||b.draft?.source_revision!==b.snapshot?.source_revision
  return <section className={consoleStyle ? "console-budget-setup-card space-y-3" : "budget-saved-draft space-y-3"} data-console-surface={consoleStyle ? 'hub' : undefined} aria-label="Saved setup draft"><SetupProgress current={1}/><h3 className={consoleStyle ? "console-module-title" : "font-display text-xl font-semibold"}>Your draft is saved</h3><p className="body-copy">Your budget isn’t active yet. Review the saved amounts to start it.</p><Button className="budget-review-saved-draft" disabled={!valid||!b.canWrite} onClick={()=>setReview(!review)}>Review saved draft</Button>
    {review&&<BudgetTaskPanel consoleStyle={consoleStyle} title="Review saved setup draft" onClose={()=>{setReview(false);setAccepted(false)}} description="Check your dates and amounts before starting."><div className="space-y-4"><SetupProgress current={1}/><Balance setup={setup} both/><BudgetSetupInputSummary setup={setup}/><p className="body-copy">{budgetDate(setupPeriod(setup).start)} – {budgetDate(addDays(setupPeriod(setup).end,-1))} · {setup.timezone} · {setup.frequency==='monthly'?'Monthly':'Every two weeks'} · {setup.account_ids.length} activity accounts</p>
      {consoleStyle ? <ul className="console-rows" aria-label="Saved draft allowances">{setup.lines.map(line=>
        <ConsoleRow key={line.id} name={line.name} trailing={<span>{money(line.allocation_cents)}</span>}/>)}</ul>
        : <ul>{setup.lines.map(l=><li key={l.id} className="flex justify-between gap-3 py-2"><span>{l.name}</span><span>{money(l.allocation_cents)}</span></li>)}</ul>}
      {stale||legacy?<div className="space-y-2">{consoleStyle ? <ConsoleWarning>These suggestions need another review before you can save. Review them again or keep the amounts as your own estimates.</ConsoleWarning>
        : <p className="text-warn">These suggestions need another review before you can save. Review them again or keep the amounts as your own estimates.</p>}{setup.assistance&&!setup.assistance.manual&&<Button variant="ghost" onClick={()=>b.setEditing(convertAssistanceToManual(setup))}>Keep as manual estimates</Button>}</div>:<>{gap&&<label className="flex min-h-11 items-start gap-3 py-3"><BudgetWorkflowInput type="checkbox" checked={accepted} onChange={e=>setAccepted(e.target.checked)}/><span>I understand the current and future funding gaps shown above.</span></label>}<Button disabled={!b.canWrite||(gap&&!accepted)} onClick={()=>void b.run({action:'activate',expected_draft:b.draft!.draft_version,accept_gap:accepted})}>Start this budget</Button><p className="detail-copy text-muted">This activates your saved plan. It does not move money.</p></>}
    </div></BudgetTaskPanel>}
  </section>
}