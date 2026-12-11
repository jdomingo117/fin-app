import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import { consoleMoney } from './ConsoleHub'
import { IconChip, type ChipLook } from './IconChip'
import './console-parts.css'

type AmountProps = {
  cents: number
  redacted?: boolean
  hiddenLabel?: string
  signed?: boolean
  whole?: boolean
  colour?: 'signed' | 'positive' | 'negative' | 'neutral'
  className?: string
  children?: ReactNode
}

export function SignedAmount({ cents, redacted, hiddenLabel = 'Amount hidden', signed = true,
  whole, colour = 'signed', className, children }: AmountProps) {
  const sign = cents > 0 ? 'positive' : cents < 0 ? 'negative' : undefined
  const tint = colour === 'signed' || colour === sign ? sign : undefined
  return <span className={redacted ? className : ['tabular-nums', className].filter(Boolean).join(' ')}
    data-sign={redacted ? undefined : tint}>
    {redacted ? hiddenLabel : <>{consoleMoney(cents, signed, whole)}{children}</>}
  </span>
}

type RowContent = {
  lead?: { look: ChipLook } | { decoration: ReactNode }
  name: ReactNode
  nameClassName?: string
  metaClassName?: string
  meta?: ReactNode
  detail?: ReactNode
  amount?: AmountProps
  trailing?: ReactNode
  recordLabel?: boolean
}
type RowButton = Omit<ComponentPropsWithoutRef<'button'>, 'children' | 'name'> & {
  [attribute: `data-${string}`]: string | number | boolean | undefined
}
/** `control` sits beside the row button, inside the list item, for a control a button cannot hold, such as a checkbox. */
type RowProps = RowContent & ({ button: RowButton; action?: never; control?: ReactNode } | { button?: never; action?: ReactNode; control?: never })

export function ConsoleRow({ lead, name, nameClassName, meta, metaClassName, detail, amount, trailing, action, recordLabel, button, control }: RowProps) {
  const content = <>
    {lead && ('look' in lead ? <IconChip look={lead.look} /> : lead.decoration)}
    <span className="console-row-text">
      <span className={nameClassName}>{name}</span>
      {meta && <small className={metaClassName}>{meta}</small>}
      {detail}
    </span>
    {trailing}
    {amount && <SignedAmount {...amount} className={['console-row-amount', amount.className].filter(Boolean).join(' ')} />}
    {action}
  </>
  if (!button) return <li className="console-row" data-console-record-label={recordLabel || undefined}>{content}</li>
  const { className, type = 'button', ...props } = button
  return <li className={control ? 'console-row-with-control' : undefined}>{control}<button {...props} type={type}
    className={['console-row', className].filter(Boolean).join(' ')} data-console-record-label={recordLabel || undefined}>{content}</button></li>
}

export function ConsoleStat({ label, children, size = 'large' }: { label: ReactNode; children: ReactNode; size?: 'large' | 'small' }) {
  return <div className="console-stat" data-size={size}>
    <p className="console-stat-label">{label}</p>
    <p className="console-stat-value tabular-nums">{children}</p>
  </div>
}

function meterPercent(value: number) {
  return Math.max(0, Math.min(100, value))
}

export function ConsoleMeter({ percent, comparison, variant = 'progress', redacted, className }: {
  percent: number; comparison?: number; variant?: 'progress' | 'share' | 'comparison' | 'card'
  redacted?: boolean; className?: string
}) {
  if (redacted) return null
  return <span aria-hidden="true" className={['console-meter', className].filter(Boolean).join(' ')} data-meter={variant}>
    <i style={{ inlineSize: `${meterPercent(percent)}%` }} />
    {comparison !== undefined && <u style={{ insetInlineStart: `${meterPercent(comparison)}%` }} />}
  </span>
}

export function ConsoleEmpty({ as: Element = 'div', children, className, ...attributes }:
  ComponentPropsWithoutRef<'div'> & { as?: 'div' | 'p' }) {
  return <Element {...attributes} className={['console-empty-state', className].filter(Boolean).join(' ')} data-console-empty-state>
    {children}
  </Element>
}
