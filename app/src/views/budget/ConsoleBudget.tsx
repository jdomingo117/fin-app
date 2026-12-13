import ConsoleBudgetEntry from './ConsoleBudgetEntry'
import { BudgetWorkflowConsole } from '../../components/budget/BudgetWorkflowUI'
import { useOutletContext } from 'react-router-dom'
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
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { ConsoleWarning } from '../../components/console/ConsoleParts'
import { ConsoleBudgetNotices } from './ConsoleBudgetNotices'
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
  const {budget,role,presentation,view,setView,setSettingsOpen,settingsOpen,coverageOpen,setCoverageOpen,root,outdated,editPlan,focusSection}=w
  const {snapshot:s,loading,error,canWrite}=budget
  const redacted = useRedactBalances()
  const unavailable = budget.errorKind!=='save' && (error || (!BUDGET_ENABLED && "Budget isn't available for this account yet."))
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
    <ConsoleBudgetNotices workspace={w} unavailable={unavailable}/>
    {hasSetupFlow(w)?<BudgetSetupFlow workspace={w}/>:s?.plan?<>
      {s.details?.controls?.paused && <div className="console-budget-actions">
        <ConsoleWarning>Budget paused · real bills and recorded activity can still change.</ConsoleWarning>
        <ConsoleButton onClick={event => { event.currentTarget.focus({ preventScroll: true }); setSettingsOpen(true) }}>Review budget settings</ConsoleButton>
      </div>}
      <div hidden={view!=='overview'}>
        <BudgetNeedsAttention presentation={presentation} behind={behind} redacted={redacted} onUnplanned={()=>focusSection('budget-unplanned')}/>
        <BudgetEstimate redacted={redacted}/>
        {items&&<BudgetCategories model={items} redacted={redacted}/>}
        <BudgetBasis presentation={presentation} transition={!!s.period?.transition} behindAccounts={behind.length} onFigures={()=>focusSection('budget-figures')}/>
        <BudgetIncome presentation={presentation} canEdit={canEdit} onEdit={editPlan}/>
        <BudgetRecorded presentation={presentation} snapshot={s}/>
        <BudgetGuide/>
      </div>{view==='plan'?<ConsoleBudgetPlan presentation={presentation} canEdit={canEdit} onEdit={editPlan} onActivity={()=>setView('overview')}/>:null}
      {s.details?.lifecycle?.state!=='current'&&<ConsoleWarning>Saved history is read-only here. Review and carry controls remain available. Correct recorded activity in Ledger.</ConsoleWarning>}
      <div hidden={view!=='overview'}>{items&&<BudgetItemsConsole model={items} redacted={redacted}/>}</div>
      <div id="budget-controls" tabIndex={-1}><BudgetLifecycle consoleStyle active={view==='history'} onOpen={()=>setView('history')}/></div>
    </>:s&&!loading?<ConsoleBudgetEntry workspace={w}/>:null}
  </div></div>
  </ConsoleHub></BudgetWorkflowConsole.Provider>
}
