import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { motion, useAnimationControls } from 'framer-motion'
import { AmbientBackground } from '../components/console/AmbientBackground'
import { useDefaultEffectsTier } from '../components/console/effectsTier'
import { consoleMotionStyle } from '../components/console/motion'
import { ConsoleSoundButton, consoleSoundEvents, useConsoleControls } from '../components/console/ConsolePreferences'
import { useSystemReducedMotion } from '../components/console/systemMotion'
import { useDocumentVisible } from '../components/console/useScenePause'
import {
  signIn, signUp, sendMagicLink, sendPasswordReset, signInWithOAuth,
  passwordProblems, type AuthResult, type OAuthProvider,
} from '../lib/auth'
import './login.css'

type Mode = 'sign-in' | 'sign-up'
type Busy = 'password' | OAuthProvider | 'link' | 'reset' | null
type Notice = { tone: 'error' | 'info'; text: string; offerLink?: boolean } | null

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const copy = {
  'sign-in': {
    heading: 'Welcome back.', lede: 'Sign in to see your accounts, budget and goals.',
    card: 'Sign in', submit: 'Sign in', busy: 'Signing in…',
    switchPrompt: 'New to Halcyon?', switchAction: 'Create an account',
  },
  'sign-up': {
    heading: 'Make it yours.', lede: 'Bring your accounts, budget and goals onto one screen.',
    card: 'Create your account', submit: 'Create account', busy: 'Creating account…',
    switchPrompt: 'Already have an account?', switchAction: 'Sign in instead',
  },
} as const

function emailError(email: string) {
  const value = email.trim()
  if (!value) return 'Enter your email address.'
  return emailPattern.test(value) ? '' : 'Enter an email like name@example.com.'
}

function Icon({ d, size = 20 }: { d: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
}

const icons = {
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  alert: 'M12 3l10 18H2zM12 10v4M12 17.5h.01',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01',
  eye: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  eyeOff: 'M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.7M6.6 6.6A17 17 0 0 0 2 12s4 6 10 6a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2',
  google: 'M20 12.2a8 8 0 1 1-2.4-5.7M20.5 12H13',
  github: 'M6 3v12M18 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 9a9 9 0 0 1-9 9',
}

function Field({ error, children }: { error: string; children: ReactNode }) {
  return <div className="login-field" data-invalid={!!error}>{children}</div>
}

export default function Login() {
  const reduced = useSystemReducedMotion()
  const tier = useDefaultEffectsTier()
  const visible = useDocumentVisible()
  const shake = useAnimationControls()
  const emailInput = useRef<HTMLInputElement>(null)
  const audio = useConsoleControls(visible, { music: false })
  const { playFromGesture } = audio

  const [mode, setMode] = useState<Mode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [capsLock, setCapsLock] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState<Busy>(null)
  const [notice, setNotice] = useState<Notice>(null)
  const [clock, setClock] = useState(() => new Date())

  useEffect(() => {
    const timer = window.setInterval(() => setClock(new Date()), 15000)
    return () => window.clearInterval(timer)
  }, [])

  const text = copy[mode]
  const problems = mode === 'sign-up' ? passwordProblems(password) : []
  const emailErr = tried ? emailError(email) : ''
  const passErr = !tried ? '' : !password ? 'Enter your password.' : problems.length ? 'Choose a stronger password.' : ''
  const passwordHints = [
    passErr && 'login-password-error',
    password && problems.length > 0 && 'login-password-rules',
    capsLock && 'login-caps',
  ].filter(Boolean).join(' ')

  const inform = (text: string) => {
    setNotice({ tone: 'info', text })
    playFromGesture('toggleOn')
  }

  const fail = (next: NonNullable<Notice>) => {
    setNotice(next)
    playFromGesture('error')
    if (!reduced) void shake.start({ x: [0, -6, 6, -6, 6, -3, 3, 0], transition: { duration: 0.45 } })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setTried(true)
    if (emailError(email) || !password || problems.length) {
      fail({ tone: 'error', text: 'Check the highlighted fields and try again.' })
      return
    }
    setNotice(null)
    playFromGesture('select')
    setBusy('password')
    const result = mode === 'sign-up' ? await signUp(email, password) : await signIn(email, password)
    setBusy(null)
    // A successful sign-in lands a session, and the route guard leaves this screen.
    if (result.ok) {
      if (mode === 'sign-up') inform(result.message)
      return
    }
    // Offer the link after any failure. Offering it only for some errors would
    // hint at which part of the credentials was wrong.
    fail({ tone: 'error', text: result.message, offerLink: mode === 'sign-in' })
  }

  const sendLink = async (kind: 'link' | 'reset', send: (address: string) => Promise<AuthResult>) => {
    if (busy) return
    if (emailError(email)) {
      setTried(true)
      fail({ tone: 'error', text: 'Enter your email address first.' })
      emailInput.current?.focus()
      return
    }
    setBusy(kind)
    const result = await send(email)
    setBusy(null)
    if (result.ok) inform(result.message)
    else fail({ tone: 'error', text: result.message })
  }

  const oauth = async (provider: OAuthProvider) => {
    if (busy) return
    setNotice(null)
    setBusy(provider)
    const result = await signInWithOAuth(provider)
    // On success the browser leaves for the provider, so the buttons stay disabled.
    if (!result.ok) {
      setBusy(null)
      fail({ tone: 'error', text: result.message })
    }
  }

  const switchMode = () => {
    setMode(mode === 'sign-in' ? 'sign-up' : 'sign-in')
    setTried(false)
    setNotice(null)
    playFromGesture('tab')
  }

  const readCaps = (event: KeyboardEvent<HTMLInputElement>) => {
    const on = event.getModifierState('CapsLock')
    if (on !== capsLock) setCapsLock(on)
  }

  return (
    <motion.div className="absolute inset-0" exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
      <div className="console-viewport login-screen" data-reduced={reduced} data-effects-tier={tier}
        data-reduce-effects={tier === 'reduce'} style={consoleMotionStyle} {...consoleSoundEvents(audio)}>
        <AmbientBackground section="dashboard" paused={!visible} reduced={reduced} tier={tier} />

        <div className="login-scroll">
          <header className="login-topbar">
            <span className="login-wordmark">HALCYON</span>
            <div className="login-utilities">
              <ConsoleSoundButton audio={audio} />
              <time className="login-clock tabular-nums">
                {clock.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit', timeZone: 'Australia/Sydney' })}
              </time>
            </div>
          </header>

          <main className="login-main">
            <section aria-labelledby="login-welcome" className="login-welcome">
              <span className="login-rise login-eyebrow">Personal finance, on one screen</span>
              <h1 id="login-welcome" className="login-title">{text.heading}</h1>
              <p className="login-rise login-lede" style={{ animationDelay: '140ms' }}>
                {text.lede} Bank connections are read-only, and everything you add stays private
                to your account.
              </p>
              <ul className="login-rise login-claims" style={{ animationDelay: '220ms' }}>
                <li><Icon d={icons.shield} size={18} />Bank tokens encrypted at rest</li>
                <li><Icon d={icons.lock} size={18} />Read-only bank connections</li>
                <li><Icon d={icons.person} size={18} />Private to your account</li>
              </ul>
            </section>

            <section aria-labelledby="login-card-title" className="login-card">
              <motion.form animate={shake} noValidate onSubmit={submit} className="login-form">
                <div className="login-card-heading">
                  <h2 id="login-card-title">{text.card}</h2>
                  <p>
                    {text.switchPrompt}{' '}
                    <button type="button" className="login-link" onClick={switchMode}>{text.switchAction}</button>
                  </p>
                </div>

                <div role="alert" aria-live="assertive" className="login-notice-slot">
                  {notice && <div className="login-notice" data-tone={notice.tone}>
                    <Icon d={notice.tone === 'error' ? icons.alert : icons.info} size={18} />
                    <div>
                      <span>{notice.text}</span>
                      {notice.offerLink && <button type="button" className="login-link" disabled={!!busy}
                        onClick={() => sendLink('link', sendMagicLink)}>
                        {busy === 'link' ? 'Sending…' : 'Email me a sign-in link instead'}
                      </button>}
                    </div>
                  </div>}
                </div>

                <div className="login-group">
                  <label htmlFor="login-email">Email</label>
                  <Field error={emailErr}>
                    <Icon d={icons.mail} />
                    <input ref={emailInput} id="login-email" className="login-input" type="email" name="email"
                      autoComplete="username" inputMode="email" placeholder="you@example.com" value={email}
                      onChange={event => { setEmail(event.target.value); setNotice(null) }}
                      aria-invalid={!!emailErr} aria-describedby={emailErr ? 'login-email-error' : undefined} />
                  </Field>
                  {emailErr && <span id="login-email-error" className="login-error">{emailErr}</span>}
                </div>

                <div className="login-group">
                  <div className="login-label-row">
                    <label htmlFor="login-password">Password</label>
                    {mode === 'sign-in' && <button type="button" className="login-link" disabled={!!busy}
                      onClick={() => sendLink('reset', sendPasswordReset)}>
                      {busy === 'reset' ? 'Sending…' : 'Forgot password?'}
                    </button>}
                  </div>
                  <Field error={passErr}>
                    <Icon d={icons.lock} />
                    <input id="login-password" className="login-input" type={showPassword ? 'text' : 'password'}
                      name="password" autoComplete={mode === 'sign-up' ? 'new-password' : 'current-password'}
                      placeholder={mode === 'sign-up' ? 'Choose a password' : 'Your password'} value={password}
                      onChange={event => { setPassword(event.target.value); setNotice(null) }}
                      onKeyDown={readCaps} onKeyUp={readCaps} onBlur={() => setCapsLock(false)}
                      aria-invalid={!!passErr}
                      aria-describedby={passwordHints || undefined} />
                    <button type="button" className="login-eye" aria-pressed={showPassword}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      onClick={() => {
                        setShowPassword(!showPassword)
                        playFromGesture(showPassword ? 'toggleOff' : 'toggleOn')
                      }}>
                      <Icon d={showPassword ? icons.eyeOff : icons.eye} />
                    </button>
                  </Field>
                  {passErr && <span id="login-password-error" className="login-error">{passErr}</span>}
                  {password.length > 0 && problems.length > 0 && (
                    <ul id="login-password-rules" className="login-rules">
                      {problems.map(problem => <li key={problem}>{problem}</li>)}
                    </ul>
                  )}
                  {capsLock && <span id="login-caps" className="login-caps">Caps Lock is on</span>}
                </div>

                <button type="submit" className="login-button login-primary" disabled={!!busy}
                  aria-busy={busy === 'password'}>
                  {busy === 'password' && <svg className="login-spin" aria-hidden="true" width="20" height="20"
                    viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <path d="M12 3a9 9 0 1 1-9 9" /></svg>}
                  {busy === 'password' ? text.busy : text.submit}
                </button>

                <div aria-hidden="true" className="login-divider"><span />or<span /></div>

                <div className="login-providers">
                  <button type="button" className="login-button login-ghost" disabled={!!busy}
                    onClick={() => oauth('google')}>
                    <Icon d={icons.google} />Google
                  </button>
                  <button type="button" className="login-button login-ghost" disabled={!!busy}
                    onClick={() => oauth('github')}>
                    <Icon d={icons.github} />GitHub
                  </button>
                </div>
              </motion.form>
            </section>
          </main>
        </div>
      </div>
    </motion.div>
  )
}
