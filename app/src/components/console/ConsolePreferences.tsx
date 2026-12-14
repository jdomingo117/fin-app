import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type SyntheticEvent } from 'react'
import { useView } from '../../router'
import { ConsoleSelect, ConsoleSwitch } from './ConsoleControls'
import { ConsoleModule } from './ConsoleHub'
import { ConsolePills } from './ConsolePills'
import { type ConsoleCue } from './SoundEngine'
import { useConsoleSound } from './ConsoleSound'
import { effectsTiers, useDefaultEffectsTier, type EffectsTier } from './effectsTier'
import { useSystemReducedMotion } from './systemMotion'
import { usePlanning } from '../../hooks/usePlanning'

type Preferences = {
  sound: boolean
  muted: boolean
  music: boolean
  volume: number
  reducedSound: boolean
  effectsTier: EffectsTier | null
  centreShortcut: boolean
  startScreen: boolean
  /** A planning goal ID for the Overview ring on this device, or null for the net worth trend. */
  overviewGoal: string | null
}

const defaults: Preferences = {
  sound: true, muted: false, music: false, volume: 55,
  reducedSound: false, effectsTier: null, centreShortcut: true, startScreen: true, overviewGoal: null,
}
const key = 'halcyon-console-preferences'

function readPreferences(): Preferences {
  try {
    const value: (Partial<Preferences> & { reduceEffects?: boolean }) | null = JSON.parse(localStorage.getItem(key) ?? 'null')
    return {
      sound: value?.sound !== false,
      muted: value?.muted === true,
      music: value?.music === true,
      volume: typeof value?.volume === 'number' && Number.isFinite(value.volume)
        ? Math.min(100, Math.max(0, value.volume)) : defaults.volume,
      reducedSound: value?.reducedSound === true,
      effectsTier: value?.effectsTier && effectsTiers.includes(value.effectsTier) ? value.effectsTier
        : value?.reduceEffects === true ? 'reduce' : null,
      centreShortcut: value?.centreShortcut !== false,
      startScreen: value?.startScreen !== false,
      overviewGoal: typeof value?.overviewGoal === 'string' && value.overviewGoal ? value.overviewGoal : null,
    }
  } catch {
    return defaults
  }
}

/**
 * Console sound and preferences for one surface: sign-in, the loader or the signed-in Console.
 * Each surface registers with the shared engine while mounted. Ambient music belongs to
 * Console Home, so sign-in and the loader pass `music: false`.
 */
export function useConsoleControls(visible: boolean, { music = true }: { music?: boolean } = {}) {
  const [preferences, setPreferences] = useState(readPreferences)
  const latest = useRef(preferences)
  const { engine, register } = useConsoleSound()
  const defaultTier = useDefaultEffectsTier()
  const effectsTier = preferences.effectsTier ?? defaultTier
  const systemReduced = useSystemReducedMotion()
  const soundAllowed = preferences.sound && (!systemReduced || preferences.reducedSound)

  const apply = useCallback((next: Preferences) => {
    engine.setConfig({
      enabled: next.sound && (!systemReduced || next.reducedSound), muted: next.muted,
      music: music && next.music, volume: next.volume / 100, visible,
    })
  }, [engine, systemReduced, visible, music])

  useLayoutEffect(register, [register])
  useLayoutEffect(() => apply(latest.current), [apply])

  const unlock = useCallback(() => { void engine.unlockFromGesture() }, [engine])
  const play = useCallback((cue: ConsoleCue, position?: number) => engine.play(cue, position), [engine])
  const playWhenUnlocked = useCallback((cue: ConsoleCue) => engine.playWhenUnlocked(cue), [engine])
  const playFromGesture = useCallback((cue: ConsoleCue) => {
    if (!navigator.userActivation.isActive) return engine.play(cue)
    void engine.unlockFromGesture().then(ready => { if (ready) engine.play(cue) })
  }, [engine])

  function update(changes: Partial<Preferences>) {
    const next = { ...latest.current, ...changes }
    latest.current = next
    setPreferences(next)
    apply(next)
    try { localStorage.setItem(key, JSON.stringify(next)) } catch { /* The session still applies the choice. */ }
  }

  function toggle(key: 'music' | 'startScreen' | 'centreShortcut') {
    const next = !latest.current[key]
    update({ [key]: next })
    playFromGesture(next ? 'toggleOn' : 'toggleOff')
  }

  function setSound(sound: boolean) {
    if (!sound) {
      play('toggleOff')
      // Muting takes effect immediately. The visible switch is authoritative.
      update({ sound: false, reducedSound: false })
      return
    }
    update({ sound: true, muted: false, reducedSound: systemReduced })
    playFromGesture('toggleOn')
  }

  function toggleTopbarSound() {
    if (!soundAllowed) return setSound(true)
    const muted = !latest.current.muted
    update({ muted })
    if (!muted) playFromGesture('toggleOn')
  }

  return { preferences, defaultTier, effectsTier, soundAllowed, unlock, play, playWhenUnlocked, playFromGesture, toggle, setSound, toggleTopbarSound, update }
}

export type ConsoleControls = ReturnType<typeof useConsoleControls>

/** Root handlers for a sound surface. A trusted gesture unlocks audio, and a mouse entering a control plays the hover cue. */
export function consoleSoundEvents({ unlock, play }: Pick<ConsoleControls, 'unlock' | 'play'>) {
  return {
    onClickCapture: (event: SyntheticEvent) => { if (event.isTrusted && navigator.userActivation.isActive) unlock() },
    onKeyDownCapture: (event: KeyboardEvent) => {
      if (event.isTrusted && navigator.userActivation.isActive && !event.repeat && !event.metaKey && !event.ctrlKey && !event.altKey) unlock()
    },
    onPointerOver: (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !(event.target instanceof Element)) return
      // Home tiles play their own move cue.
      const control = event.target.closest('button:not(:disabled), a[href], summary')
      if (!control || control.classList.contains('console-section')) return
      if (event.relatedTarget instanceof Node && control.contains(event.relatedTarget)) return
      play('hover')
    },
  }
}

/** The top-bar speaker. It enables sound when it is off, and otherwise mutes and unmutes it. */
export function ConsoleSoundButton({ audio }: { audio: ConsoleControls }) {
  const on = audio.soundAllowed && !audio.preferences.muted
  return <button type="button" className="console-utility console-sound"
    aria-label={!audio.soundAllowed ? 'Enable Console sound' : audio.preferences.muted ? 'Unmute Console sound' : 'Mute Console sound'}
    onClick={audio.toggleTopbarSound}>
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      {on ? <path d="M15 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12" /> : <path d="m16 10 5 5m0-5-5 5" />}
    </svg>
  </button>
}

const ConsoleContext = createContext<ConsoleControls | null>(null)

export function ConsolePreferencesProvider({ children, visible }: { children: ReactNode; visible: boolean }) {
  const state = useConsoleControls(visible)
  return <ConsoleContext.Provider value={state}>{children}</ConsoleContext.Provider>
}

export function useConsolePreferences() {
  return useContext(ConsoleContext)
}

/** Chooses what the Overview ring on Home shows on this device. Only active goals can be tracked. */
function OverviewRingSetting({ goalId, onChange }: { goalId: string | null; onChange: (goalId: string | null) => void }) {
  const planning = usePlanning()
  const goals = planning.data?.planningGoals.filter(goal => goal.status === 'active')
  const chosen = goals?.find(goal => goal.id === goalId)
  const status = planning.error ? 'Goals couldn’t load, so the ring shows the net worth trend.'
    : !goals ? undefined
    : goalId && !chosen ? 'The chosen goal isn’t active any more, so the ring shows the net worth trend.'
    : !goals.length ? 'Create a goal in Income, Strategic projections, to track its progress here.'
    : undefined
  return <>
    <label className="console-effects-setting">
      <span>Overview ring</span>
      <ConsoleSelect value={chosen?.id ?? ''} disabled={!goals && !planning.error} describedBy={status ? 'console-overview-ring-status' : undefined}
        onChange={value => onChange(value || null)}>
        <option value="">{!goals && !planning.error ? 'Loading goals' : 'Net worth trend'}</option>
        {goals?.map(goal => <option key={goal.id} value={goal.id}>{goal.name}</option>)}
      </ConsoleSelect>
    </label>
    {status && <p id="console-overview-ring-status" className="console-dialog-note">{status}</p>}
  </>
}

export function ConsoleSettingsControls({ redact, toggleRedact }: { redact: boolean; toggleRedact: () => void }) {
  const audio = useConsolePreferences()
  const { theme, setTheme, motionOn, setMotionOn } = useView()
  if (!audio) return null
  const { preferences, defaultTier, effectsTier, soundAllowed, setSound, toggle, update, unlock, playFromGesture } = audio
  const motionLocked = effectsTier === 'reduce'
  const soundStatus = soundAllowed && preferences.muted ? 'Muted by the top-bar speaker.'
    : preferences.sound && !soundAllowed ? 'Sound is paused by your system motion preference.'
    : undefined
  return <div className="console-settings-preferences">
    <ConsoleModule title="Appearance">
      <ConsolePills
        label="Appearance"
        value={theme}
        onChange={setTheme}
        options={[
          { value: 'console', label: 'Console' },
          { value: 'classic', label: 'Classic' },
        ]}
      />
      <ConsoleSwitch on={redact} onToggle={toggleRedact} label="Redact balances" />
      <OverviewRingSetting goalId={preferences.overviewGoal} onChange={overviewGoal => {
        update({ overviewGoal })
        playFromGesture('tab')
      }} />
    </ConsoleModule>
    <ConsoleModule title="Effects and navigation">
      <label className="console-effects-setting">
        <span>Effects tier</span>
        <ConsoleSelect value={preferences.effectsTier ?? ''} onChange={value => {
          update({ effectsTier: (value || null) as EffectsTier | null })
          playFromGesture('tab')
        }}>
          <option value="">Automatic ({defaultTier === 'balanced' ? 'Balanced' : 'Full'})</option>
          <option value="full">Full</option>
          <option value="balanced">Balanced</option>
          <option value="reduce">Reduce effects</option>
        </ConsoleSelect>
      </label>
      <ConsoleSwitch on={motionOn && !motionLocked} disabled={motionLocked}
        describedBy={motionLocked ? 'console-ambient-motion-status' : undefined}
        onToggle={() => setMotionOn(!motionOn)} label="Ambient motion" />
      {motionLocked && <p id="console-ambient-motion-status" className="console-dialog-note">Reduce effects turns off ambient motion.</p>}
      <ConsoleSwitch on={preferences.startScreen} onToggle={() => toggle('startScreen')} label="Show start screen" />
      <ConsoleSwitch on={preferences.centreShortcut} onToggle={() => toggle('centreShortcut')} label="Control Centre keyboard shortcut (C)" />
    </ConsoleModule>
    <ConsoleModule title="Sound">
      <ConsoleSwitch on={soundAllowed} onToggle={() => setSound(!soundAllowed)} label="Console sound"
        describedBy={soundStatus ? 'console-sound-status' : undefined} />
      {soundStatus && <p id="console-sound-status" className="console-dialog-note">{soundStatus}</p>}
      <ConsoleSwitch on={preferences.music} onToggle={() => toggle('music')} label="Ambient music" />
      <label className="console-volume">
        <span>Master volume</span>
        <span className="console-volume-track"><input aria-label="Master volume" type="range" min={0} max={100} value={preferences.volume} onChange={event => {
          update({ volume: event.currentTarget.valueAsNumber })
          unlock()
        }} /></span>
        <output aria-hidden="true">{preferences.volume}%</output>
      </label>
    </ConsoleModule>
  </div>
}
