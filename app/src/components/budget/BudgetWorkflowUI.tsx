import { createContext, useContext, type ComponentProps, type ComponentPropsWithoutRef } from 'react'
import { fmtCents } from '../../data'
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
}
const consoleUI = {
  Button: ConsoleDialogButton, Select: ConsoleSelect, DateInput: ConsoleDateInput,
  fieldLabel: 'console-budget-field-label', review: 'console-dialog-group',
  table: 'console-budget-table', tableScroll: 'console-budget-table-scroll',
}

export function useBudgetWorkflowUI() {
  const consoleStyle = useContext(BudgetWorkflowConsole)
  const redacted = useRedactBalances() && consoleStyle
  return {
    ...(consoleStyle ? consoleUI : classic),
    consoleStyle, redacted,
    money: redacted ? () => 'Hidden' : fmtCents,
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
