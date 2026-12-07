import type { ComponentPropsWithoutRef, ComponentProps } from 'react'
import { Select, Switch } from '../Controls'
import './console-parts.css'

export function ConsoleSelect({ inputClassName = '', ...props }: ComponentProps<typeof Select>) {
  return <Select {...props} inputClassName={`console-control ${inputClassName}`} />
}

export function ConsoleSwitch(props: ComponentProps<typeof Switch>) {
  return <Switch {...props} consoleStyle />
}

type ConsoleButtonProps = ComponentPropsWithoutRef<'button'> & { variant?: 'button' | 'link' | 'plain' }

export function ConsoleButton({ variant = 'button', type = 'button', className, ...props }: ConsoleButtonProps) {
  return <button {...props} type={type} data-control-variant="console"
    className={['console-control', 'console-' + variant, className].filter(Boolean).join(' ')} />
}

export function ConsoleLink({ className, ...props }: ComponentPropsWithoutRef<'a'>) {
  return <a {...props} data-control-variant="console" className={['console-control', 'console-link', className].filter(Boolean).join(' ')} />
}
