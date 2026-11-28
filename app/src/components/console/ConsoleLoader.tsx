import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { AmbientBackground } from './AmbientBackground'
import { useDefaultEffectsTier } from './effectsTier'
import { consoleMotionStyle } from './motion'
import { consoleSoundEvents, useConsoleControls } from './ConsolePreferences'
import { useSystemReducedMotion } from './systemMotion'
import { useDocumentVisible } from './useScenePause'
import './console-loader.css'

type LoaderPhase = 'loading' | 'burst'

const loaderSeenKey = 'halcyon-console-loader-seen'
/** The counter's own run when the accounts arrive early. */
const fill = 2200
/** How long the counter takes to finish from 90% once the accounts arrive late. */
const settle = 300
const hold = 0.9
/** The orbit's single turn ends here. A longer wait spins it on. */
const intro = 2000
/** The burst runs this long before the loader hands over. */
const burst = 850
/** A wait this long offers Continue, so a stalled load never traps the user here. */
const patience = 8000

export function readConsoleLoaderSeen() {
  try { return sessionStorage.getItem(loaderSeenKey) === 'true' } catch { return false }
}

export function writeConsoleLoaderSeen(seen: boolean) {
  try {
    if (seen) sessionStorage.setItem(loaderSeenKey, 'true')
    else sessionStorage.removeItem(loaderSeenKey)
  } catch { /* The in-memory flag still applies. */ }
}

const ease = (x: number) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
// Two brief stalls, so the count reads as real loading.
const stall = (x: number) => x < .34 ? x : x < .42 ? .34 + (x - .34) * .25 : x < .7 ? .36 + (x - .42) * (.36 / .28)
  : x < .76 ? .72 + (x - .7) * .3 : .738 + (x - .76) * (.262 / .24)

/** Progress from 0 to 1. It holds at 90% until the accounts are ready. */
export function loaderProgress(elapsed: number, readyAt: number | null) {
  const x = Math.min(1, Math.max(0, elapsed) / fill)
  const curve = x >= 1 ? 1 : ease(stall(x))
  const cap = readyAt === null ? hold : Math.min(1, hold + (1 - hold) * Math.max(0, elapsed - readyAt) / settle)
  return Math.min(curve, cap)
}

const bars = [100, 78, 100, 60, 88].map((width, i) => {
  const hue = 205 + i * 20
  return {
    side: i % 2 ? 'right' : 'left',
    style: {
      '--i': i, width: `${width}%`,
      background: `linear-gradient(90deg, oklch(.78 .12 ${hue}) 0%, oklch(.58 .17 ${hue + 15}) 55%, oklch(.42 .15 ${hue + 30}) 100%)`,
    } as CSSProperties,
  }
})

const sparks = Array.from({ length: 14 }, (_, i) => {
  const size = `${4 + (i % 3) * 2}px`
  return {
    '--a': `${Math.round(i * (360 / 14) + (i % 2) * 9)}deg`, '--dist': `${190 + (i * 37) % 90}px`, width: size, height: size,
  } as CSSProperties
})

/** Console loader shown after sign-in while the account loads. The parent unmounts it on `onDone`. */
export function ConsoleLoader({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const reduced = useSystemReducedMotion()
  const tier = useDefaultEffectsTier()
  const visible = useDocumentVisible()
  const [startedAt] = useState(() => performance.now())
  const [readyAt, setReadyAt] = useState<number | null>(null)
  const [phase, setPhase] = useState<LoaderPhase>('loading')
  const [waiting, setWaiting] = useState(false)
  const [slow, setSlow] = useState(false)
  const count = useRef<HTMLSpanElement>(null)
  const track = useRef<HTMLSpanElement>(null)
  const done = useRef(onDone)
  done.current = onDone
  const audio = useConsoleControls(visible, { music: false })
  const { playWhenUnlocked, play } = audio

  // Sound follows the animation, so the reduced loader, which never animates, stays silent.
  // The intro plays once, on mount, and waits for the sign-in click's unlock. A reload has none, so nothing plays.
  const [animatedIntro] = useState(() => !reduced)
  useEffect(() => {
    if (animatedIntro) playWhenUnlocked('loaderIntro')
  }, [animatedIntro, playWhenUnlocked])

  useEffect(() => {
    if (phase === 'burst') play('loaderBurst')
  }, [phase, play])

  // Readiness latches. A later refresh that reloads the data does not restart the wait.
  useLayoutEffect(() => {
    if (ready && readyAt === null) setReadyAt(performance.now() - startedAt)
  }, [ready, readyAt, startedAt])

  // Timers, not frames, move the phases on, because a background tab stops animation frames.
  useEffect(() => {
    if (readyAt !== null) return
    const elapsed = performance.now() - startedAt
    const spin = window.setTimeout(() => setWaiting(true), intro - elapsed)
    const offer = window.setTimeout(() => setSlow(true), patience - elapsed)
    return () => {
      window.clearTimeout(spin)
      window.clearTimeout(offer)
    }
  }, [readyAt, startedAt])

  useEffect(() => {
    if (readyAt === null) return
    if (reduced) {
      done.current()
      return
    }
    const at = Math.max(fill, readyAt + settle)
    const timer = window.setTimeout(() => setPhase('burst'), at - (performance.now() - startedAt))
    return () => window.clearTimeout(timer)
  }, [readyAt, reduced, startedAt])

  useEffect(() => {
    if (phase !== 'burst') return
    const timer = window.setTimeout(() => done.current(), burst)
    return () => window.clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (reduced) return
    let frame = 0
    const paint = () => {
      const progress = loaderProgress(performance.now() - startedAt, readyAt)
      if (count.current) count.current.textContent = String(Math.round(progress * 100))
      if (track.current) track.current.style.width = `${(progress * 100).toFixed(2)}%`
      if (progress < 1) frame = requestAnimationFrame(paint)
    }
    frame = requestAnimationFrame(paint)
    return () => cancelAnimationFrame(frame)
  }, [readyAt, reduced, startedAt])

  return <div className="console-viewport console-loader" data-console-loader data-phase={phase} data-waiting={waiting}
    data-reduced={reduced} data-effects-tier={tier} data-reduce-effects={tier === 'reduce'} style={consoleMotionStyle}
    aria-busy={readyAt === null} {...consoleSoundEvents(audio)}>
    <AmbientBackground section="dashboard" paused={!visible} reduced={reduced} tier={tier} />
    <p className="sr-only" role="status" aria-live="polite">{readyAt === null ? 'Loading your accounts' : 'Ready'}</p>
    <div className="console-loader-stage" aria-hidden="true">
      <div className="console-loader-glow" />
      <div className="console-loader-mark">
        <svg className="console-loader-ring" viewBox="0 0 300 300" width="300" height="300">
          <circle cx="150" cy="150" r="135" fill="none" stroke="rgb(255 255 255 / .12)" strokeWidth="3" />
          <circle className="console-loader-draw" cx="150" cy="150" r="135" fill="none" stroke="#fff" strokeWidth="3"
            strokeLinecap="round" transform="rotate(-90 150 150)" />
          <g className="console-loader-orbit"><circle cx="150" cy="15" r="4.5" fill="#fff" /></g>
        </svg>
        <div className="console-loader-stack">
          {bars.map((bar, i) => <span key={i} className="console-loader-bar" data-side={bar.side} style={bar.style} />)}
        </div>
        {sparks.map((style, i) => <span key={i} className="console-loader-spark" style={style} />)}
      </div>
      <div className="console-loader-count tabular-nums"><span ref={count}>0</span><span className="console-loader-sign">%</span></div>
      <div className="console-loader-track"><span ref={track} /></div>
      <div className="console-loader-flash" />
    </div>
    {slow && readyAt === null && <div className="console-loader-slow">
      <p>Still loading your accounts</p>
      <button type="button" onClick={() => {
        audio.playFromGesture('select')
        done.current()
      }}>
        Continue
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" /></svg>
      </button>
    </div>}
  </div>
}
