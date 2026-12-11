import { useLayoutEffect, useRef, useState, type ComponentPropsWithoutRef, type ComponentProps, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button, Select, Switch } from '../Controls'
import './console-parts.css'

export function ConsoleSelect({ inputClassName = '', ...props }: ComponentProps<typeof Select>) {
  return <Select {...props} inputClassName={`console-control ${inputClassName}`} />
}

export function ConsoleSwitch(props: ComponentProps<typeof Switch>) {
  return <Switch {...props} consoleStyle />
}

type ConsoleButtonVariant = 'button' | 'link' | 'plain'
type ConsoleButtonProps = ComponentPropsWithoutRef<'button'> & { variant?: ConsoleButtonVariant }

/** The class list of a ConsoleButton, for a button that also renders in Classic. */
export function consoleButtonClass(variant: ConsoleButtonVariant = 'button', className?: string) {
  return ['console-control', 'console-' + variant, className].filter(Boolean).join(' ')
}

export function ConsoleButton({ variant = 'button', type = 'button', className, ...props }: ConsoleButtonProps) {
  return <button {...props} type={type} data-control-variant="console" className={consoleButtonClass(variant, className)} />
}

/** A Console button that takes the shared Button's props, for a form that renders either. Primary fills with ink. */
export function ConsoleDialogButton({ variant = 'primary', ariaLabel, className, ...props }: ComponentProps<typeof Button>) {
  return <ConsoleButton {...props} aria-label={ariaLabel} data-shared-button={variant}
    className={['inline-flex items-center gap-2', className].filter(Boolean).join(' ')} />
}

export function ConsoleLink({ className, ...props }: ComponentPropsWithoutRef<'a'>) {
  return <a {...props} data-control-variant="console" className={['console-control', 'console-link', className].filter(Boolean).join(' ')} />
}

/**
 * A filter trigger that names its setting and current value, with a popover
 * kept on screen beside it. Escape or a click outside closes it, and focus
 * returns to the trigger when the popover held it or a choice in it closed it.
 */
export function ConsoleMenu({ label, value, lead, trail, panelLabel, className, panelClassName, children }: {
  label: string; value: ReactNode; lead?: ReactNode; trail?: ReactNode; panelLabel: string
  className?: string; panelClassName?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  // A choice in the panel closes it. WebKit leaves a clicked button unfocused, so focus the trigger either way.
  const close = () => {
    trigger.current?.focus({ preventScroll: true })
    setOpen(false)
  }
  useLayoutEffect(() => {
    const button = trigger.current
    const popup = panel.current
    if (!open || !button || !popup) return
    const place = () => {
      const anchor = button.getBoundingClientRect()
      const margin = 8
      const lastTop = window.innerHeight - popup.offsetHeight - margin
      const above = anchor.top - popup.offsetHeight - 6
      const below = anchor.bottom + 6
      popup.style.left = `${Math.max(margin, Math.min(anchor.left, window.innerWidth - popup.offsetWidth - margin))}px`
      popup.style.top = `${Math.max(margin, Math.min(below <= lastTop || above < margin ? below : above, lastTop))}px`
    }
    const observer = new ResizeObserver(place)
    observer.observe(button)
    observer.observe(popup)
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    place()
    const start = popup.querySelector<HTMLElement>('[aria-current="true"]') ?? popup.querySelector<HTMLElement>('input:not(:disabled), button')
    start?.focus({ preventScroll: true })
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node
      if (!button.contains(target) && !popup.contains(target)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      if (popup.contains(document.activeElement)) button.focus({ preventScroll: true })
      setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey, true)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])
  return <>
    <button ref={trigger} type="button" className={['console-control console-menu-trigger', className].filter(Boolean).join(' ')} data-control-variant="console"
      aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      {lead}
      <span className="console-menu-text"><span>{label}</span><span>{value}</span></span>
      {trail}
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" data-open={open || undefined}><path d="m6 9 6 6 6-6" /></svg>
    </button>
    {open && createPortal(<div ref={panel} role="dialog" aria-label={panelLabel}
      className={['console-menu-panel', panelClassName].filter(Boolean).join(' ')}>
      {children(close)}
    </div>, document.body)}
  </>
}
