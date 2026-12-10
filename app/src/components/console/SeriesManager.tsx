import { useState } from 'react'
import { useData } from '../../contexts/DataContext'
import type { Series } from '../../lib/recurring'
import { supabase } from '../../lib/supabaseClient'
import RecurringSeriesDialog from '../RecurringSeriesDialog'
import { ConsoleButton } from './ConsoleControls'
import { useConsolePreferences } from './ConsolePreferences'
import './console-plan.css'

/**
 * Manage a recurring series from a Console page: open the existing form, then
 * offer Undo for the last saved change. Writes go only through
 * manage-recurring-series.
 */
export function useSeriesManager(noun: string) {
  const { invalidateReports } = useData()
  const audio = useConsolePreferences()
  const [managing, setManaging] = useState<Series>()
  const [undoEventId, setUndoEventId] = useState<string | null>(null)
  const [undoError, setUndoError] = useState('')
  const [undoing, setUndoing] = useState(false)

  async function undo() {
    if (!undoEventId) return
    setUndoing(true); setUndoError('')
    const { error } = await supabase.functions.invoke('manage-recurring-series', { body: { action: 'undo', event_id: undoEventId } })
    setUndoing(false)
    if (error) { setUndoError(error.message || `Couldn’t undo this ${noun.toLowerCase()} change.`); return }
    setUndoEventId(null)
    invalidateReports()
  }

  function manage(series: Series) {
    audio?.play('select')
    setUndoError('')
    setManaging(series)
  }

  const status = <>
    {undoEventId && <p className="console-plan-status" role="status">
      {noun} updated. <ConsoleButton variant="link" disabled={undoing} onClick={undo}>{undoing ? 'Undoing…' : 'Undo'}</ConsoleButton>
    </p>}
    {undoError && <p className="console-plan-status" role="alert">{undoError}</p>}
  </>

  const dialog = managing && <div onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); setManaging(undefined) } }}>
    <RecurringSeriesDialog series={managing} onClose={() => setManaging(undefined)}
      onChanged={async () => invalidateReports()} onSaved={eventId => { setUndoEventId(eventId); setUndoError('') }} />
  </div>

  return { manage, status, dialog }
}
