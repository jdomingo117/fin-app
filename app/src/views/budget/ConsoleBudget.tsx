import ConsoleBudgetEntry from './ConsoleBudgetEntry'
import { BudgetWorkflowConsole } from '../../components/budget/BudgetWorkflowUI'
import { useOutletContext } from 'react-router-dom'
import { Button } from '../../components/Controls'
import { OperationStatusPanel,OperationProgress } from '../../components/OperationStatus'
import { BUDGET_ENABLED } from '../../lib/budgetWorkspace'
import '../budget.css'
import { useBudgetItems } from '../../components/BudgetItems'
import BudgetItemsConsole from './BudgetItemsConsole'
import BudgetCategories from './BudgetCategories'
import './console-budget.css'
import BudgetLifecycle from '../../components/BudgetLifecycle'
import { BudgetPeriodControls, BudgetViewPills } from './BudgetPeriodControls'
import { BudgetBasis, BudgetGuide, BudgetIncome, BudgetRecorded } from './BudgetOverviewModules'
import BudgetNeedsAttention from './BudgetNeedsAttention'
import BudgetEstimate from './BudgetEstimate'
import { useBehindAccounts } from '../../components/budget/useBehindAccounts'
import BudgetSettings from '../../components/budget/BudgetSettings'
import BudgetTaskPanel from '../../components/BudgetTaskPanel'
import ConsoleBudgetPlan from './ConsoleBudgetPlan'
import BudgetHistoryCoverage from '../../components/budget/BudgetHistoryCoverage'
import { WorkflowSkeleton } from '../../components/console/WorkflowHub'
import ConsoleHub, { type ConsoleArt, type ConsoleFigure } from '../../components/console/ConsoleHub'
import type { ConsoleOutlet } from '../../components/console/ConsoleViewport'
import { heroFigures, periodLine, type DailyAllowance } from '../../lib/budgetConsole'
import { everydayBudgetUsed } from '../../lib/consoleHome'
import { fmtCents } from '../../data'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { BudgetSetupFlow, hasSetupFlow } from './BudgetSetup'
import { useBudgetWorkspace } from './useBudgetWorkspace'

/** The daily allowance as a hero figure. Text states read as text, never as a zero. */
function dailyFigure(daily: DailyAllowance): ConsoleFigure {
  const label = 'Daily allowance'
  switch (daily.kind) {
    case 'per-day': return { label, cents: daily.cents, note: 'per day for the rest of the period' }
    case 'last-day': return { label, placeholder: 'Last day of the period' }
    case 'over': return { label, placeholder: 'Over plan' }
    case 'none': return { label, placeholder: daily.text }
  }
}

/** Console's Budget page. Classic renders `ClassicBudget` in `views/Budget.tsx`. */
export default function ConsoleBudget() {
  const route = useOutletContext<ConsoleOutlet | null>()
  const w=useBudgetWorkspace('.console-budget-save-result')
  const {budget,role,tenantId,refreshMembership,presentation,view,setView,setSettingsOpen,settingsOpen,coverageOpen,setCoverageOpen,root,outdated,editPlan,focusSection}=w
  const {snapshot:s,loading,busy,error,notice,pending,canWrite}=budget
  const redacted = useRedactBalances()
  const unavailable = budget.errorKind!=='save' && (error || (!BUDGET_ENABLED && "Budget isn't available for this account yet."))
  const editorSaveFailed = !!budget.editing && budget.errorKind==='save' && !pending
  const items = useBudgetItems()
  const behind = useBehindAccounts(presentation.phase === 'current', presentation.period?.asOf)
  const hero = heroFigures(presentation, behind.length)
  const figure: ConsoleFigure = s?.plan
    ? { label: hero.label, ...hero.remaining === undefined ? { placeholder: 'Unavailable' } : { cents: hero.remaining } }
    : { label: 'Spending plan', placeholder: loading ? 'Loading…' : s ? 'No active plan' : 'Unavailable' }
  const strip: ConsoleFigure[] = s?.plan ? [
    { label: behind.length ? 'Recorded so far' : 'Spent', ...hero.spent === undefined ? { placeholder: 'Unavailable' } : { cents: hero.spent } },
    dailyFigure(hero.daily),
  ] : []
  const canEdit = canWrite && !outdated
  // The same percent as Overview's Everyday budget used.
  const used = s?.plan ? everydayBudgetUsed(presentation) : undefined
  const { planned, spent } = presentation.everyday
  const art: ConsoleArt | undefined = used === undefined || planned.availability !== 'known' || spent.availability !== 'known' ? undefined
    : { label: `Everyday plan used, ${fmtCents(spent.cents)} of ${fmtCents(planned.cents)}`, percent: used, caption: 'plan used' }
  return <BudgetWorkflowConsole.Provider value={true}><ConsoleHub id="budget" title="Budget" compactLabel={s?.plan ? hero.shortLabel : figure.label} period={periodLine(presentation)} figure={figure} strip={strip} art={art}
    tabs={s?.plan ? <BudgetViewPills view={view} onView={setView}/> : undefined}
    filters={s ? <BudgetPeriodControls presentation={presentation} onSettings={() => setSettingsOpen(true)}/> : undefined}
    entry={route?.entry?.id === 'budget' ? route.entry : undefined} onBack={() => route?.back()} redacted={redacted}>
  {/* Setup, My plan, Look back and the save banners keep their workflow-hub look in console-budget-workflows until 6B-2. */}
  <div className="console-budget-workflows"><div ref={root} className="budget-workspace console-budget-workspace">
    {settingsOpen&&s?.plan&&<BudgetSettings consoleStyle onClose={()=>setSettingsOpen(false)}/>}
    {coverageOpen&&s&&!s.plan&&role==='owner'&&<BudgetTaskPanel consoleStyle title="Account history coverage" onClose={()=>setCoverageOpen(false)} resetKey={s.source_revision} completion="recovery"><BudgetHistoryCoverage/></BudgetTaskPanel>}
    {!tenantId&&<OperationStatusPanel state="failed" title="Your workspace isn’t available yet" description="We haven’t loaded a workspace membership, so no Budget information has been read or changed." action={<Button variant="ghost" onClick={()=>void refreshMembership()}>Retry workspace connection</Button>} className="mt-4"/>}
        {loading&&!budget.preparation&&(!s ? <WorkflowSkeleton label="Loading your saved budget"/> : <OperationStatusPanel state="working" title="Loading your saved budget" description="Reading your saved plan and account scope." className="mt-4"/>)}
    {budget.preparation&&<section aria-label="Preparing budget history" className="outcome-panel mt-4 space-y-3" aria-busy={loading}>
      <h3 className="font-semibold">Checking your budget history</h3><p className="body-copy" role="status">{budget.preparation.completed} of {budget.preparation.total} saved budgets checked. We’ll show updated balances when the full history is ready. Your plan and transactions are unchanged.</p>
      <OperationProgress label="Saved budgets checked" progress={{kind:'determinate',current:budget.preparation.completed,total:budget.preparation.total}}/>
      {!loading&&<Button onClick={()=>void budget.refresh()}>Continue loading history</Button>}
      {s&&<p className="body-copy text-warn">Previously loaded figures below may be out of date. Changes are paused until this check finishes.</p>}
    </section>}
    {unavailable ? <div role="alert" className="outcome-panel mt-4 flex flex-wrap items-center gap-3">
      <div className="min-w-0 grow"><p>{unavailable}</p>{s&&<p className="detail-copy mt-1 text-muted">Previously loaded figures may be out of date.</p>}</div>
      <Button disabled={loading||busy} onClick={()=>void budget.refresh()}>Refresh</Button>
    </div> : error&&!editorSaveFailed&&<div role="alert" className="outcome-panel mt-4 text-neg">
      {budget.errorKind==='save'&&<p className="font-semibold">Budget changes could not be saved.</p>}
      <p>{error}</p>
      {budget.errorKind==='read'&&<p className="detail-copy mt-1">{s?'Previously loaded figures may be out of date.':'No Budget figures could be loaded.'}</p>}
    </div>}
    {budget.impactPreparation&&<section aria-label="Preparing budget effects" aria-busy="true" className="outcome-panel mt-4 space-y-3">
      <h2 className="font-display text-xl font-bold">Checking the budget effects</h2>
      <p role="status" className="body-copy">We’re checking the complete budget before and after your choices. No budget change has been saved.</p>
      <OperationProgress label="Complete checks saved" progress={{kind:'determinate',current:budget.impactPreparation.completed,total:budget.impactPreparation.total}}/>
      <p className="detail-copy text-muted">If interrupted, reopen your choices and review the effects again. Completed checks will resume while your budget and activity are unchanged.</p>
    </section>}
    {notice&&!editorSaveFailed&&<OperationStatusPanel state={busy?'working':'idle'} title={busy?'Saving your budget':'Budget update'} description={notice} className="mt-4 console-budget-save-result"/>}
    {pending&&<div className="outcome-panel mt-4"><h3 className="font-semibold">Let’s check that save first</h3><p className="body-copy my-2">The connection ended before we could confirm the result. Your original request is kept in this tab, including after a reload. We’ll check the saved result, then retry that same request only if needed.</p><Button disabled={busy} onClick={()=>void budget.recover()}>Check saved result</Button></div>}
    {s&&!s.write_enabled&&<p className="outcome-panel mt-4">Budget changes are currently paused. Saved information and result checks are still available.</p>}
    {role&&role!=='owner'&&<p className="outcome-panel mt-4">You can view this budget. Only its owner can change the plan or view setup drafts.</p>}
    {hasSetupFlow(w)?<BudgetSetupFlow workspace={w}/>:s?.plan?<>
      {s.details?.controls?.paused&&<p className="budget-state-strip">Budget paused · real bills and recorded activity can still change. <button type="button" className="budget-text-action" onClick={()=>setSettingsOpen(true)}>Review budget settings</button></p>}
      <div hidden={view!=='overview'}>
        <BudgetNeedsAttention presentation={presentation} behind={behind} redacted={redacted} onUnplanned={()=>focusSection('budget-unplanned')}/>
        <BudgetEstimate redacted={redacted}/>
        {items&&<BudgetCategories model={items} redacted={redacted}/>}
        <BudgetBasis presentation={presentation} transition={!!s.period?.transition} behindAccounts={behind.length} onFigures={()=>focusSection('budget-figures')}/>
        <BudgetIncome presentation={presentation} canEdit={canEdit} onEdit={editPlan}/>
        <BudgetRecorded presentation={presentation} snapshot={s}/>
        <BudgetGuide/>
      </div>{view==='plan'?<ConsoleBudgetPlan presentation={presentation} canEdit={canEdit} onEdit={editPlan} onActivity={()=>setView('overview')}/>:null}
      {s.details?.lifecycle?.state!=='current'&&<p className="outcome-panel mt-4">Saved history is read-only here. Review and carry controls remain available; correct recorded activity in Ledger. Changing past plans and account settings is not available in this preview.</p>}
      <div hidden={view!=='overview'}>{items&&<BudgetItemsConsole model={items} redacted={redacted}/>}</div>
      <div id="budget-controls" tabIndex={-1}><BudgetLifecycle consoleStyle active={view==='history'} onOpen={()=>setView('history')}/></div>
    </>:s&&!loading?<ConsoleBudgetEntry workspace={w}/>:null}
  </div></div>
  </ConsoleHub></BudgetWorkflowConsole.Provider>
}
