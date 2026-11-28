import { expect, test, type Page } from '@playwright/test'
import { readConsoleAudio, readConsolePeak, recordConsoleAudio } from './fixtures/console-audio'
import { signInForConsole, submitSignIn } from './fixtures/console-review'

const start = (page: Page) => page.getByRole('dialog', { name: 'Halcyon start screen' })
const sections = (page: Page) => page.getByRole('toolbar', { name: 'Money sections' })
const topbar = (page: Page) => page.locator('.console-topbar')
const speaker = (page: Page, action: 'Enable' | 'Mute' | 'Unmute') =>
  page.getByRole('button', { name: `${action} Console sound`, exact: true })

/** Saves Console preferences for this device before the app first reads them. */
async function savePreferences(page: Page, preferences: Record<string, unknown>) {
  await page.addInitScript(saved => {
    const key = 'halcyon-console-preferences'
    if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(saved))
  }, preferences)
}

test('the sign-in click carries one sound context through the loader to the start screen', async ({ page }) => {
  await recordConsoleAudio(page)
  await signInForConsole(page, true, undefined, undefined, 'fresh', 'defaults')
  await expect(start(page)).toBeVisible()
  await expect.poll(async () => (await readConsoleAudio(page)).cues).toEqual(['select', 'loaderIntro', 'loaderBurst', 'intro'])
  await start(page).getByRole('button', { name: 'Start Halcyon' }).click()
  await expect.poll(async () => (await readConsoleAudio(page)).cues.at(-1)).toBe('start')
  const audio = await readConsoleAudio(page)
  expect(audio.contexts).toBe(1)
  expect(audio.startContexts).toEqual([1])
})

for (const [name, preferences] of [['muted', { muted: true }], ['off', { sound: false }]] as const) {
  test(`signing in with sound ${name} plays nothing`, async ({ page }) => {
    await recordConsoleAudio(page)
    await savePreferences(page, preferences)
    await signInForConsole(page, true, undefined, undefined, 'fresh', 'defaults')
    await start(page).getByRole('button', { name: 'Start Halcyon' }).click()
    await expect(sections(page)).toBeVisible()
    expect(await readConsoleAudio(page)).toMatchObject({ contexts: 0, starts: 0 })
  })
}

test('the sign-in speaker enables and mutes sound for the Console too', async ({ page }) => {
  await recordConsoleAudio(page)
  await signInForConsole(page, true, undefined, undefined, 'fresh')
  await topbar(page).getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page).toHaveURL(/\/login$/)
  const login = page.locator('.login-topbar')
  await login.getByRole('button', { name: 'Enable Console sound', exact: true }).click()
  await expect.poll(async () => (await readConsoleAudio(page)).cues).toEqual(['toggleOn'])
  // An empty submit fails validation with the error cue, not the submit cue.
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect.poll(async () => (await readConsoleAudio(page)).cues).toEqual(['toggleOn', 'error'])
  await speaker(page, 'Mute').click()
  await expect(login.getByRole('button', { name: 'Unmute Console sound', exact: true })).toBeVisible()
  const muted = await readConsoleAudio(page)
  await submitSignIn(page)
  // Sign-in returns to Settings, where the sign-out happened.
  await expect(page).toHaveURL(/\/settings$/)
  await expect(topbar(page).getByRole('button', { name: 'Unmute Console sound', exact: true })).toBeVisible()
  expect((await readConsoleAudio(page)).starts).toBe(muted.starts)
})

test('Classic plays nothing, and leaving Console for Classic silences its music', async ({ page }) => {
  await recordConsoleAudio(page)
  await savePreferences(page, { sound: true, music: true, startScreen: false })
  await signInForConsole(page)
  const classic = page.getByRole('button', { name: 'Console', exact: true })
  await expect(classic).toBeVisible()
  // Sign-in and the loader sound in the Console look. Classic itself starts nothing.
  await expect.poll(async () => (await readConsoleAudio(page)).cues).toEqual(['select', 'loaderIntro', 'loaderBurst'])
  const signedIn = await readConsoleAudio(page)
  await classic.hover()
  await page.waitForTimeout(1000)
  expect(await readConsolePeak(page, 500)).toBeLessThan(.0001)
  expect((await readConsoleAudio(page)).starts).toBe(signedIn.starts)

  await classic.click()
  await expect(sections(page)).toBeVisible()
  await page.waitForTimeout(1500) // The music fades in over 3.5 seconds.
  expect(await readConsolePeak(page, 1000)).toBeGreaterThan(.001)
  await topbar(page).getByRole('button', { name: 'Console', exact: true }).click()
  await expect(sections(page)).toHaveCount(0)
  await page.waitForTimeout(500)
  const left = await readConsoleAudio(page)
  expect(await readConsolePeak(page, 1000)).toBeLessThan(.0001)
  expect((await readConsoleAudio(page)).starts).toBe(left.starts)
})
