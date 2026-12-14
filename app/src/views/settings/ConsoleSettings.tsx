import { Screen, Grid } from '../../components/Screen'
import Tile from '../../components/Tile'
import { Button } from '../../components/Controls'
import {
  PasswordCard, EmailCard, SessionsCard, DangerZoneCard,
} from '../../components/AccountSecurity'
import AuditLogCard from '../../components/AuditLogCard'
import { ConsoleSettingsControls } from '../../components/console/ConsolePreferences'
import { useSettingsWorkspace } from './useSettingsWorkspace'
import '../console-settings.css'

export default function ConsoleSettings() {
  const {
    profile,
    isAdmin,
    user,
    redact,
    toggleRedact,
    initials,
    editingCallsign,
    newCallsign,
    setNewCallsign,
    isSaving,
    startEditingCallsign,
    cancelEditingCallsign,
    saveCallsign,
    signOut,
  } = useSettingsWorkspace()

  return (
    <Screen>
      <ConsoleSettingsControls redact={redact} toggleRedact={toggleRedact} />
      <Grid>
        <Tile title="Profile" span={3}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="grid h-14 w-14 flex-shrink-0 place-items-center rounded-2xl bg-ink text-lg font-semibold text-surface">
                {initials}
              </div>
              <div className="flex min-w-0 flex-col gap-1">
                {editingCallsign ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label="Callsign"
                      value={newCallsign}
                      onChange={(e) => setNewCallsign(e.target.value)}
                      className="bg-[var(--input-bg)] border border-[var(--hair)] rounded px-2 py-1 text-[16px] font-semibold text-ink outline-none focus:border-accent flex-1"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void saveCallsign()
                        if (e.key === 'Escape') cancelEditingCallsign()
                      }}
                      disabled={isSaving}
                    />
                    <button
                      onClick={() => void saveCallsign()}
                      disabled={isSaving}
                      className="text-[12px] font-bold text-accent hover:opacity-80 disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 group">
                    <div className="text-[16px] font-semibold">{profile.callsign}</div>
                    <button
                      onClick={startEditingCallsign}
                      className="min-h-11 min-w-11 grid place-items-center text-muted hover:text-ink"
                      aria-label="Edit callsign"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                    </button>
                  </div>
                )}
                <div className="detail-copy break-all">
                  {user?.email ?? 'Private Wealth'} · {isAdmin ? <span className="font-medium text-accent">Admin</span> : 'Member tier'}
                </div>
              </div>
            </div>
            <Button variant="ghost" onClick={signOut}>
              Sign out
            </Button>
          </div>
        </Tile>

        <PasswordCard />
        <EmailCard />
        <SessionsCard />
        {isAdmin && <AuditLogCard />}
        <DangerZoneCard />
      </Grid>
    </Screen>
  )
}
