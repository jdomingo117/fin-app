import { useEffect, useId, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useDialogFocus } from '../../hooks/useDialogFocus'
import { ConsoleDialogButton } from './ConsoleControls'
import './glass-surface.css'
import './console-parts.css'

export interface ConsoleConfirmDialogProps {
  open: boolean
  title: string
  description: ReactNode
  confirmLabel: string
  cancelLabel?: string
  busy?: boolean
  restoreSelector?: string
  onConfirm: () => void | Promise<void>
  onCancel: () => void
}

export function ConsoleConfirmDialog(props: ConsoleConfirmDialogProps) {
  if (!props.open) return null
  return <ConsoleConfirmDialogSheet {...props} />
}

function ConsoleConfirmDialogSheet({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  busy = false,
  restoreSelector,
  onConfirm,
  onCancel,
}: ConsoleConfirmDialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useDialogFocus({ active: open, restoreSelector })
  const submittingRef = useRef(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      if (!busy && !submittingRef.current) onCancel()
    }
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [busy, onCancel])

  const handleConfirm = () => {
    if (busy || submittingRef.current) return
    submittingRef.current = true
    const result = onConfirm()
    if (result && typeof result.then === 'function') {
      void Promise.resolve(result).finally(() => {
        submittingRef.current = false
      })
    } else {
      submittingRef.current = false
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy && !submittingRef.current) onCancel()
      }}
    >
      <section
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        data-console-surface="sheet"
        className="console-dialog max-h-[calc(100vh-2rem)] w-full max-w-[460px] overflow-y-auto p-6 outline-none"
      >
        <h2 id={titleId}>{title}</h2>
        <div id={descriptionId} className="console-dialog-note mt-3">
          {description}
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <ConsoleDialogButton variant="ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </ConsoleDialogButton>
          <ConsoleDialogButton variant="primary" onClick={handleConfirm} disabled={busy}>
            {confirmLabel}
          </ConsoleDialogButton>
        </div>
      </section>
    </div>,
    document.body,
  )
}
