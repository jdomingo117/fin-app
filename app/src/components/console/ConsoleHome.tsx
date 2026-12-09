import { ConsoleEmpty } from './ConsoleParts'
import { motion } from 'framer-motion'
import type { Account, Txn } from '../../data'
import { ConsoleFigureStrip, ConsoleHeadline, ConsoleHeroArt, consoleMoney, type ConsoleArt, type ConsoleEntry, type ConsoleFigure } from './ConsoleHub'
import { homeRows, rowOf, type HomeRowId, type SectionId } from './sections'
import { HomeRowTabs, homeRowPanelId, homeRowTabId } from './HomeRowTabs'
import { FocusRow, SectionFocusRow } from './FocusRow'
import { consoleRise, useConsoleReducedMotion } from './motion'
import { FocusRing } from './FocusRing'
import { useConsolePreferences } from './ConsolePreferences'
import { GlassSurface } from './GlassSurface'
import ReportStatus from '../ReportStatus'
import type { BudgetHomeCards, ExpenseCategoryShare } from '../../lib/consoleHome'
import { BillHomeCards, BudgetCategoryCards, ConsoleKeyHints, ExpenseCategoriesCard, GoalHomeCards, ImportHomeCard } from './HomeCards'
import type { PlanBills, PlanGoals, PlanReadState } from '../../lib/consolePlan'
import './console-dashboard.css'

type Props = {
  figures: Partial<Record<SectionId, ConsoleFigure[]>>
  activity?: Txn[]
  activityReport: React.ComponentProps<typeof ReportStatus>['report']
  figureReport: React.ComponentProps<typeof ReportStatus>['report']
  accounts: Account[]
  period: string
  latestDate?: string
  trends: Partial<Record<SectionId, ConsoleArt>>
  /** Budget category limits from the session's loaded workspace. Home never starts a Budget read. */
  budgetCards: BudgetHomeCards
  /** Category shares from the Home cash-flow report, or undefined until it has figures. */
  expenseCategories?: ExpenseCategoryShare[]
  /** Goals and bills the session already holds. Home never starts either read. */
  goals: { state: PlanReadState; goals?: PlanGoals }
  bills: { state: PlanReadState; bills?: PlanBills; today: string }
  activeId: SectionId
  /** The tile each row last had selected. */
  rowTiles: Record<HomeRowId, SectionId>
  selectSection: (section: SectionId) => void
  restoreFocus: boolean
  covered: boolean
  redacted: boolean
  open: (section: SectionId, accountId?: string, origin?: ConsoleEntry['origin']) => void
  openTransaction: (transaction: Txn) => void
}

export default function ConsoleHome({
  figures, activity, activityReport, figureReport, accounts, period, latestDate, trends, budgetCards, expenseCategories,
  goals, bills, activeId, rowTiles, selectSection, restoreFocus, covered, redacted, open, openTransaction,
}: Props) {
  const reduce = useConsoleReducedMotion()
  const audio = useConsolePreferences()
  const row = rowOf(activeId)
  const section = row.sections.find(item => item.id === activeId) ?? row.sections[0]
  const money = row.id === 'money' && section.id !== 'budget'
  const [headline, ...secondary] = figures[section.id] ?? []
  const cards = activity?.slice(0, 4)
  const isFlow = section.id === 'income' || section.id === 'expenses'
  const categories = section.id === 'expenses' && expenseCategories?.length ? expenseCategories : undefined

  return (
    <section className="console-home" aria-label="Dashboard section previews" data-paused={covered}>
      <h1 className="sr-only">Home</h1>
      <HomeRowTabs rows={homeRows} activeRow={row.id} onSelect={next => selectSection(rowTiles[next])} />
      <div id={homeRowPanelId} role="tabpanel" aria-labelledby={homeRowTabId(row.id)} className="console-row-panel">
        <SectionFocusRow label={`${row.name} sections`} items={row.sections} activeId={section.id} restoreFocus={restoreFocus}
          onPreview={selectSection} onActivate={open} />
      </div>
      <motion.div
        key={section.id}
        className="console-preview"
        data-section={section.id}
        {...consoleRise(reduce)}
      >
        <div className="console-hero">
          <div className="console-summary">
            <ConsoleHeadline home id={section.id} label={`${section.name}${headline ? ` · ${headline.label}` : ''}`}
              figure={headline} reduced={!!reduce} period={isFlow ? period : undefined} redacted={redacted} />
            {secondary.length > 0 && <ConsoleFigureStrip figures={secondary} redacted={redacted} />}
            {isFlow && <p className="console-asof">{latestDate ? `Latest transaction · ${latestDate}` : '\u00a0'}</p>}
            {money && headline && figureReport.error && <div className="console-preview-report">
              <ReportStatus report={figureReport} label={headline.label} />
            </div>}
          </div>
          <ConsoleHeroArt home id={section.id} art={trends[section.id]} reduced={!!reduce} redacted={redacted && !!headline} />
        </div>
        {section.id === 'accounts' && <div className="console-activity console-home-activity">
          <h2>Accounts</h2>
          {accounts.length ? <FocusRow label="Account cards" className="console-activity-row">
            {accounts.map(account => <GlassSurface as="button" material="activity" key={account.id} className="console-activity-card"
              data-console-row-item onClick={event => open('accounts', account.id, cardOrigin(event.currentTarget))}>
              <FocusRing layer="sweep" />
              <span className="console-card-emblem"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6h18v12H3zM3 10h18M7 15h4" /></svg></span>
              <span className="console-card-category">{account.type}{account.institution ? ` · ${account.institution}` : ''}</span>
              {redacted ? <strong>Balance hidden</strong> :
                <strong className="tabular-nums" data-sign={account.balance < 0 ? 'negative' : undefined}>{consoleMoney(account.balance)}</strong>}
              <span className="console-card-title">{account.name}</span>
            </GlassSurface>)}
          </FocusRow> : <ConsoleEmpty as="p" className="console-activity-placeholder">No accounts to show.</ConsoleEmpty>}
        </div>}
        {(section.id === 'dashboard' || isFlow) ? <div className="console-activity console-home-activity">
          <h2>{isFlow ? 'Activity in this period' : 'Recent activity'}</h2>
          {cards?.length || categories ? <FocusRow label={categories ? 'Category and transaction cards' : 'Transaction cards'} className="console-activity-row">
            {categories && <ExpenseCategoriesCard categories={categories} redacted={redacted} onOpen={() => {
              audio?.play('select')
              open('expenses')
            }} />}
            {cards?.map(transaction => {
              const category = transaction.cat || 'Transaction'
              const merchant = transaction.merchant || 'Transaction details'
              const amount = consoleMoney(transaction.amount, true)
              return (
                <GlassSurface as="button" material="activity" className="console-activity-card" key={transaction.id}
                  data-console-row-item data-dashboard-activity={transaction.id}
                  onClick={() => { audio?.play('select'); openTransaction(transaction) }}>
                  <FocusRing layer="sweep" />
                  <span className="console-card-emblem"><ActivityIcon transaction={transaction} /></span>
                  <span className="console-card-category">{category}</span>
                  {redacted ? <strong>Amount hidden</strong> :
                    <strong className="tabular-nums" data-sign={transaction.amount > 0 ? 'positive' : transaction.amount < 0 ? 'negative' : undefined}>{amount}</strong>}
                  <span className="console-card-title">{merchant}</span>
                </GlassSurface>
              )
            })}
          </FocusRow> : <ConsoleEmpty className="console-activity-placeholder">
            <ReportStatus report={activityReport} label="Recent activity" />
            {!activityReport.pending && !activityReport.error && <p>
              {isFlow ? 'No matching transactions in the recent preview.' : 'No recent transactions yet.'}
            </p>}
          </ConsoleEmpty>}
          {categories && !cards?.length && !activityReport.pending && !activityReport.error && <p className="console-asof">
            No matching transactions in the recent preview.
          </p>}
          {(!!cards?.length || categories) && activityReport.error && <div className="console-preview-report">
            <ReportStatus report={activityReport} label="Recent activity" />
          </div>}
        </div> : section.id === 'budget' ? <BudgetCategoryCards budget={budgetCards} redacted={redacted} onOpen={() => {
          audio?.play('select')
          open('budget')
        }} /> : section.id === 'goals' ? <GoalHomeCards state={goals.state} goals={goals.goals} redacted={redacted} onOpen={() => {
          audio?.play('select')
          open('goals')
        }} /> : section.id === 'bills' ? <BillHomeCards state={bills.state} bills={bills.bills} today={bills.today} redacted={redacted} onOpen={() => {
          audio?.play('select')
          open('bills')
        }} /> : section.id === 'ingestion' ? <ImportHomeCard onOpen={() => {
          audio?.play('select')
          open('ingestion')
        }} /> : null}
      </motion.div>
      <ConsoleKeyHints centreShortcut={audio?.preferences.centreShortcut ?? true} />
    </section>
  )
}

/** The clicked account card's name and balance, so they fly into the hub's label and figure. */
function cardOrigin(card: HTMLElement): ConsoleEntry['origin'] {
  const box = (selector: string) => {
    const node = card.querySelector(selector)
    if (!node) return undefined
    const { x, y, width, height } = node.getBoundingClientRect()
    return width && height ? { x, y, width, height } : undefined
  }
  return { label: box('.console-card-title'), figure: box('strong') }
}

function ActivityIcon({ transaction }: { transaction: Txn }) {
  const path = transaction.amount > 0 ? 'M4 16l6-6 4 4 6-8m-5 0h5v5'
    : transaction.cat?.toLowerCase().includes('grocer') ? 'M3 4h2l2 10h11l2-7H6m2 11h.01m9 0h.01'
    : transaction.cat?.toLowerCase().includes('transport') ? 'M4 14l2-6h12l2 6v5h-2v-2H6v2H4zm0 0h16'
    : 'M6 3h12v18l-3-2-3 2-3-2-3 2zm3 6h6m-6 4h6'
  return <svg aria-hidden="true" viewBox="0 0 24 24"><path d={path} /></svg>
}
