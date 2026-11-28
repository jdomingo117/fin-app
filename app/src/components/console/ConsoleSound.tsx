import { createContext, useContext, useState, type ReactNode } from 'react'
import { SoundEngine } from './SoundEngine'

/** A replacing surface can mount a commit or two later, after a redirect, so the idle check waits this long. */
const handover = 150

/**
 * Counts the mounted surfaces that make sound and calls `onIdle` when none is left.
 * The check runs through `defer`, so a surface that replaces another keeps the cue
 * that is already ringing, such as the sign-in bell carried into the loader.
 */
export function soundSurfaces(onIdle: () => void, defer: (check: () => void) => void) {
  let mounted = 0
  return function register() {
    mounted++
    let registered = true
    return () => {
      if (!registered) return
      registered = false
      mounted--
      defer(() => { if (mounted === 0) onIdle() })
    }
  }
}

type ConsoleSound = { engine: SoundEngine; register: () => () => void }

const ConsoleSoundContext = createContext<ConsoleSound | null>(null)

/**
 * Owns the app's one sound engine, so the sign-in gesture's AudioContext carries through
 * the loader into Console Home. Sound plays only while a surface is registered.
 */
export function ConsoleSoundProvider({ children }: { children: ReactNode }) {
  const [sound] = useState(() => {
    const engine = new SoundEngine()
    return { engine, register: soundSurfaces(() => engine.silence(), check => window.setTimeout(check, handover)) }
  })
  return <ConsoleSoundContext.Provider value={sound}>{children}</ConsoleSoundContext.Provider>
}

export function useConsoleSound() {
  const sound = useContext(ConsoleSoundContext)
  if (!sound) throw new Error('useConsoleSound needs a ConsoleSoundProvider')
  return sound
}
