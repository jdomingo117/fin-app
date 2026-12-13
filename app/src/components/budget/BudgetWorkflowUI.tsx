import { createContext, useContext, type ComponentProps, type ComponentPropsWithoutRef } from 'react'
import { budgetMoney } from './useBudgetMoney'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { Button, DateInput, Select } from '../Controls'
import { ConsoleDialogButton, ConsoleSelect } from '../console/ConsoleControls'

export const BudgetWorkflowConsole = createContext(false)

function ConsoleDateInput({ className = '', ...props }: ComponentProps<typeof DateInput>) {
  return <DateInput {...props} className={`console-control ${className}`} />
}

const classic = {
  Button, Select, DateInput, fieldLabel: 'field-label',
  review: 'outcome-panel', table: 'data-table', tableScroll: 'data-table-wrap',
  formatIdleAmount: false,
  sectionTitle: 'font-semibold', taskTitle: 'font-display text-xl font-bold',
  setup: {
    resumeClass: 'budget-setup-resume', progressClass: 'budget-setup-progress',
    heading: 'font-semibold', editorHeading: 'font-display text-xl font-bold',
    savedHeading: 'font-display text-xl font-semibold', card: 'glass p-5',
    savedCard: 'budget-saved-draft', surface: undefined,
    protectInlineEdits: false, retryInsideEditor: false, fundingHeading: false,
  },
}
const consoleUI = {
  Button: ConsoleDialogButton, Select: ConsoleSelect, DateInput: ConsoleDateInput,
  fieldLabel: 'console-budget-field-label', review: 'console-dialog-group',
  table: 'console-budget-table', tableScroll: 'console-budget-table-scroll',
  formatIdleAmount: true,
  sectionTitle: 'console-budget-subtitle', taskTitle: 'console-module-title',
  setup: {
    resumeClass: 'console-budget-setup-card', progressClass: 'console-budget-setup-progress',
    heading: 'console-module-title', editorHeading: 'console-module-title',
    savedHeading: 'console-module-title', card: 'console-budget-setup-card',
    savedCard: 'console-budget-setup-card', surface: 'hub',
    protectInlineEdits: true, retryInsideEditor: true, fundingHeading: true,
  },
}

export function useBudgetWorkflowUI() {
  const consoleStyle = useContext(BudgetWorkflowConsole)
  const redacted = useRedactBalances() && consoleStyle
  return {
    ...(consoleStyle ? consoleUI : classic),
    consoleStyle, redacted,
    money: budgetMoney(redacted),
  }
}

export function BudgetWorkflowInput(attributes: ComponentPropsWithoutRef<'input'>) {
  const { consoleStyle, redacted } = useBudgetWorkflowUI()
  if (!consoleStyle) return <input {...attributes} />
  const { className, type, inputMode, ...props } = attributes
  const textField = type !== 'checkbox' && type !== 'radio'
  const masked = redacted && inputMode === 'decimal'
  return <input {...props} inputMode={inputMode}
    type={masked ? 'password' : type}
    data-control-variant="console"
    className={textField
      ? ['console-control console-budget-input', className?.replace(/\bbudget-input\b/g, '')].filter(Boolean).join(' ').trim()
      : className} />
}
