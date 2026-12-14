import { useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useData } from '../../contexts/DataContext'
import { useRedactBalances } from '../../hooks/useRedactBalances'
import { useUnsavedChanges } from '../../hooks/useUnsavedChanges'
import { supabase } from '../../lib/supabaseClient'
import { useView } from '../../router'

export function callsignInitials(callsign: string): string {
  return (
    callsign
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || '—'
  )
}

export function formatSettingsTimestamp(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date)
}

export function useSettingsWorkspace() {
  const { toast } = useView()
  const { profile, isAdmin, refreshProfile } = useData()
  const { user, signOut: doSignOut } = useAuth()
  const redact = useRedactBalances()

  const [editingCallsign, setEditingCallsign] = useState(false)
  const [newCallsign, setNewCallsign] = useState(profile.callsign)
  const [isSaving, setIsSaving] = useState(false)
  useUnsavedChanges(editingCallsign && newCallsign !== profile.callsign)

  const startEditingCallsign = () => {
    setNewCallsign(profile.callsign)
    setEditingCallsign(true)
  }

  const cancelEditingCallsign = () => {
    setEditingCallsign(false)
  }

  const saveCallsign = async () => {
    if (!newCallsign.trim() || newCallsign === profile.callsign) {
      setEditingCallsign(false)
      return
    }
    setIsSaving(true)
    try {
      const { error } = await supabase.functions.invoke('update-callsign', { body: { callsign: newCallsign } })
      if (error) throw error
      await refreshProfile()
      setEditingCallsign(false)
    } catch (error) {
      toast({
        title: 'Error updating callsign',
        sub: error instanceof Error ? error.message : 'Could not refresh your profile.',
        tone: 'error',
      })
    } finally {
      setIsSaving(false)
    }
  }

  const toggleRedact = () => {
    document.documentElement.classList.toggle('redacted', !redact)
  }

  // AuthContext revokes every refresh token for this user (scope: 'global')
  // and clears state; the route guards then redirect to /login.
  const signOut = () => doSignOut()

  return {
    profile,
    isAdmin,
    user,
    redact,
    toggleRedact,
    initials: callsignInitials(profile.callsign),
    editingCallsign,
    newCallsign,
    setNewCallsign,
    isSaving,
    startEditingCallsign,
    cancelEditingCallsign,
    saveCallsign,
    signOut,
  }
}
