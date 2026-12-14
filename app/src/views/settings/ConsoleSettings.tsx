import {
  useAccountData,
  useActiveSessions,
  useEmailChange,
  usePasswordRotation,
} from '../../components/AccountSecurity'
import { useAuditLog } from '../../components/AuditLogCard'
import { Screen } from '../../components/Screen'
import { InlineActivity } from '../../components/OperationStatus'
import { ConsoleButton, ConsoleDialogButton } from '../../components/console/ConsoleControls'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleEmpty, ConsoleWarning } from '../../components/console/ConsoleParts'
import { ConsoleSettingsControls } from '../../components/console/ConsolePreferences'
import { formatSettingsTimestamp, useSettingsWorkspace } from './useSettingsWorkspace'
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
      <div className="console-settings-stack">
        <ConsoleModule title="Profile">
          <div className="console-settings-profile">
            <div className="console-settings-identity">
              <div aria-hidden="true" className="console-settings-avatar">
                {initials}
              </div>
              <div className="console-settings-profile-copy">
                {editingCallsign ? (
                  <div className="console-settings-callsign-edit">
                    <input
                      type="text"
                      aria-label="Callsign"
                      value={newCallsign}
                      onChange={(e) => setNewCallsign(e.target.value)}
                      className="console-control console-settings-input"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void saveCallsign()
                        if (e.key === 'Escape') cancelEditingCallsign()
                      }}
                      disabled={isSaving}
                    />
                    <ConsoleDialogButton variant="primary" onClick={() => void saveCallsign()} disabled={isSaving}>
                      Save
                    </ConsoleDialogButton>
                    <ConsoleButton onClick={cancelEditingCallsign} disabled={isSaving}>
                      Cancel
                    </ConsoleButton>
                  </div>
                ) : (
                  <div className="console-settings-callsign-row">
                    <span className="console-settings-callsign" data-console-record-label>
                      {profile.callsign}
                    </span>
                    <ConsoleButton
                      variant="plain"
                      onClick={startEditingCallsign}
                      className="console-settings-icon-button"
                      aria-label="Edit callsign"
                    >
                      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                        <path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" />
                      </svg>
                    </ConsoleButton>
                  </div>
                )}
                <div className="console-settings-meta">
                  <span data-console-record-label>{user?.email ?? 'Private wealth'}</span>
                  {' · '}
                  <span>{isAdmin ? 'Admin' : 'Member tier'}</span>
                </div>
              </div>
            </div>
            <ConsoleButton onClick={signOut}>Sign out</ConsoleButton>
          </div>
        </ConsoleModule>

        <div className="console-settings-pair">
          <ConsolePasswordModule />
          <ConsoleEmailModule />
        </div>
        <ConsoleSessionsModule />
        {isAdmin && <ConsoleAuditLogModule />}
        <ConsoleDataModule />
      </div>
    </Screen>
  )
}

function ConsolePasswordModule() {
  const {
    hasPassword,
    current,
    setCurrent,
    next,
    setNext,
    confirm,
    setConfirm,
    saving,
    problems,
    mismatch,
    canSubmit,
    submit,
  } = usePasswordRotation()

  if (!hasPassword) {
    return (
      <ConsoleModule title="Password" order={1}>
        <ConsoleEmpty as="p">
          This account signs in with a linked provider, so there is no password to change.
        </ConsoleEmpty>
      </ConsoleModule>
    )
  }

  return (
    <ConsoleModule title="Password" order={1}>
      <form onSubmit={submit} className="console-settings-form">
        <label className="console-dialog-field">
          <span>Current password</span>
          <input
            type="password"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            autoComplete="current-password"
            className="console-control console-settings-input"
          />
        </label>
        <label className="console-dialog-field">
          <span>New password</span>
          <input
            type="password"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            autoComplete="new-password"
            className="console-control console-settings-input"
          />
        </label>
        <label className="console-dialog-field">
          <span>Confirm new password</span>
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            className="console-control console-settings-input"
          />
        </label>

        {next.length > 0 && problems.length > 0 && (
          <ul className="console-settings-problems">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        {mismatch && <ConsoleWarning>Passwords do not match.</ConsoleWarning>}

        <div className="console-settings-actions">
          <ConsoleDialogButton type="submit" variant="primary" disabled={!canSubmit}>
            {saving && <InlineActivity label="Changing password" size="compact" />}
            {saving ? 'Changing password…' : 'Change password'}
          </ConsoleDialogButton>
        </div>
      </form>
    </ConsoleModule>
  )
}

function ConsoleEmailModule() {
  const { currentEmail, email, setEmail, saving, submit } = useEmailChange()

  return (
    <ConsoleModule title="Email" order={2}>
      <p className="console-settings-meta">
        Currently <span className="console-settings-strong" data-console-record-label>{currentEmail}</span>
      </p>
      <form onSubmit={submit} className="console-settings-form console-settings-form-spaced">
        <label className="console-dialog-field">
          <span>New email address</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            className="console-control console-settings-input"
          />
        </label>
        <p className="console-dialog-note">
          Confirmation links go to both your current and new address; the change only takes effect once both are followed.
        </p>
        <div className="console-settings-actions">
          <ConsoleDialogButton type="submit" variant="primary" disabled={saving || !email}>
            {saving && <InlineActivity label="Sending email confirmation" size="compact" />}
            {saving ? 'Sending confirmation…' : 'Change email'}
          </ConsoleDialogButton>
        </div>
      </form>
    </ConsoleModule>
  )
}

function ConsoleSessionsModule() {
  const { rows, loading, revokeOthers } = useActiveSessions()

  return (
    <ConsoleModule title="Active sessions" order={3}>
      {loading ? (
        <p className="console-dialog-note" role="status">Loading…</p>
      ) : rows.length === 0 ? (
        <ConsoleEmpty as="p">
          No other devices recorded. Session records appear here as you sign in.
        </ConsoleEmpty>
      ) : (
        <ul className="console-settings-list">
          {rows.map((s) => (
            <li key={s.id} className="console-settings-list-item">
              <div className="console-settings-row-main">
                <div className="console-settings-row-title" data-console-record-label>
                  {s.user_agent ?? 'Unknown device'}
                </div>
                <div className="console-settings-row-meta">
                  <span data-console-record-label>{s.ip ?? 'unknown IP'}</span>
                  {' · last seen '}
                  <span>{formatSettingsTimestamp(s.last_seen_at)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="console-settings-actions">
        <ConsoleButton onClick={() => void revokeOthers()}>Sign out all other devices</ConsoleButton>
      </div>
    </ConsoleModule>
  )
}

function ConsoleAuditLogModule() {
  const { rows, loading } = useAuditLog()

  return (
    <ConsoleModule title="Security log" order={4}>
      {loading ? (
        <div className="console-settings-loading" role="status">
          <InlineActivity label="Loading security log" size="compact" />
          Loading security log…
        </div>
      ) : rows.length === 0 ? (
        <ConsoleEmpty as="p">No events recorded yet.</ConsoleEmpty>
      ) : (
        <div className="console-settings-log-scroll">
          <ul className="console-settings-list">
            {rows.map((r) => (
              <li key={r.id} className="console-settings-list-item console-settings-log-item">
                <div className="console-settings-row-main">
                  <span className="console-settings-code" data-console-record-label>{r.action}</span>
                  {r.target_type && (
                    <span className="console-settings-row-meta" data-console-record-label>
                      {r.target_type}
                      {r.target_id ? ` · ${r.target_id.slice(0, 8)}` : ''}
                    </span>
                  )}
                </div>
                <div className="console-settings-row-meta console-settings-log-time">
                  {r.ip && <><span data-console-record-label>{r.ip}</span>{' · '}</>}
                  <span>{formatSettingsTimestamp(r.occurred_at)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ConsoleModule>
  )
}

function ConsoleDataModule() {
  const { email, confirmText, setConfirmText, busy, exportData, deleteAccount } = useAccountData()

  return (
    <ConsoleModule title="Your data" order={5}>
      <div className="console-settings-data">
        <div className="console-settings-data-block">
          <p className="console-dialog-note">
            Download accounts, transactions and profile details as JSON.
          </p>
          <div className="console-settings-actions">
            <ConsoleButton onClick={() => void exportData()} disabled={busy}>Export my data</ConsoleButton>
          </div>
        </div>

        <div className="console-settings-data-block console-settings-data-danger">
          <p className="console-settings-subheading">Delete account</p>
          <p className="console-dialog-note">
            Permanently removes <span data-console-record-label>{email}</span> and all its financial records
            after a 30-day grace period. Sign in during that window to cancel.
            Type <kbd className="console-settings-kbd">DELETE</kbd> to confirm.
          </p>
          <div className="console-settings-danger-row">
            <input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              aria-label="Type DELETE to confirm"
              className="console-control console-settings-input console-settings-confirm-input"
            />
            <ConsoleButton onClick={() => void deleteAccount()} disabled={busy || confirmText !== 'DELETE'}>
              Delete my account
            </ConsoleButton>
          </div>
        </div>
      </div>
    </ConsoleModule>
  )
}
