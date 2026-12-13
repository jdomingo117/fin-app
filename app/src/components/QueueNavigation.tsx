import { useView } from '../router'
import { ConsoleButton } from './console/ConsoleControls'

interface Props<C> {
  label: string
  queue: { page: number; data: { next: C | null } | null; previous: () => void; next: (cursor: C) => void }
}

export function QueueNavigation<C>({ label, queue }: Props<C>) {
  const consoleStyle = useView().theme === 'console'
  if (!queue.data || (queue.page === 1 && !queue.data.next)) return null

  if (consoleStyle) {
    return (
      <nav aria-label={label} className="console-list-pager">
        <ConsoleButton disabled={queue.page === 1} onClick={queue.previous}>Previous</ConsoleButton>
        <span className="tabular-nums">Page {queue.page}</span>
        <ConsoleButton disabled={!queue.data.next} onClick={() => queue.data?.next && queue.next(queue.data.next)}>Next</ConsoleButton>
      </nav>
    )
  }

  return (
    <nav aria-label={label} className="flex items-center gap-3 text-sm">
      <button type="button" disabled={queue.page === 1} onClick={queue.previous}>Previous</button>
      <span>Page {queue.page}</span>
      <button type="button" disabled={!queue.data.next} onClick={() => queue.data?.next && queue.next(queue.data.next)}>Next</button>
    </nav>
  )
}
