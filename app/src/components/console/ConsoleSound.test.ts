import { describe, expect, it } from 'vitest'
import { soundSurfaces } from './ConsoleSound'

function setup() {
  const pending: (() => void)[] = []
  let idle = 0
  const register = soundSurfaces(() => idle++, check => pending.push(check))
  const settle = () => pending.splice(0).forEach(check => check())
  return { register, settle, idle: () => idle }
}

describe('soundSurfaces', () => {
  it('keeps sound when a surface replaces another before the check runs', () => {
    const { register, settle, idle } = setup()
    const signIn = register()
    signIn()
    const loader = register()
    settle()
    expect(idle()).toBe(0)
    loader()
    register()
    settle()
    expect(idle()).toBe(0)
  })

  it('goes idle once the last surface leaves', () => {
    const { register, settle, idle } = setup()
    const home = register()
    const loader = register()
    loader()
    settle()
    expect(idle()).toBe(0)
    home()
    settle()
    expect(idle()).toBe(1)
  })

  it('counts a repeated unregister once', () => {
    const { register, settle, idle } = setup()
    const first = register()
    register()
    first()
    first()
    settle()
    expect(idle()).toBe(0)
  })
})
