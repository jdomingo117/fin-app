import { expect, test } from '@playwright/test'
import { chooseAccount, dashboard, signInForConsole } from './fixtures/console-review'

test('the account picker switches by menu, buttons and the bracket keys', async ({ page }) => {
  // The fixture clock reads 22 November 2026 08:04 UTC, so this sync was ten minutes earlier.
  await signInForConsole(page, true, undefined, (resource, _request, body) => resource === 'account_connections'
    ? { json: (body as object[]).map(row => ({ ...row, balance_as_of: '2026-11-22T07:54:00Z' })) } : undefined, 'fresh')
  await page.goto(new URL('/accounts', dashboard).href)
  const trigger = page.getByRole('button', { name: /^Viewing account/ })
  const hero = page.locator('.console-expanded-hero .console-hero-amount')
  const position = page.locator('.console-account-position')
  await expect(trigger).toContainText('Everyday')
  await expect(position).toHaveText('Account 1 of 3 · synced 10m ago')

  await chooseAccount(page, 'High-interest savings')
  await expect(trigger).toBeFocused()
  await expect(hero).toContainText('$75,000')
  await expect(position).toHaveText('Account 2 of 3')

  await page.getByRole('button', { name: 'Next account' }).click()
  await expect(trigger).toContainText('Investments')
  await page.getByRole('button', { name: 'Previous account' }).click()
  await expect(trigger).toContainText('High-interest savings')

  await page.locator('body').press(']')
  await page.keyboard.press(']')
  await expect(trigger).toContainText('Everyday')
  await page.keyboard.press('[')
  await expect(trigger).toContainText('Investments')

  // Arrow keys move through the menu, and Escape returns focus to the trigger.
  await trigger.click()
  const menu = page.getByRole('dialog', { name: 'Choose an account' })
  await expect(menu.getByRole('button', { name: /^Investments/ })).toBeFocused()
  await page.keyboard.press('Home')
  await expect(menu.getByRole('button', { name: /^Everyday/ })).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(menu.getByRole('button', { name: /^High-interest savings/ })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(menu).toHaveCount(0)
  await expect(trigger).toBeFocused()
  await expect(trigger).toContainText('Investments')
})

test('a Home account card hands its name and balance to the hero, and the hero shows 30 days', async ({ page }) => {
  await signInForConsole(page, true, undefined, undefined, 'fresh')
  const hero = page.locator('.console-expanded-hero')
  const home = page.getByRole('tab', { name: 'Money' })
  await home.click()
  await page.getByRole('button', { name: /^Accounts/ }).first().focus()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/\/accounts$/)
  // Home's hero shows cash assets, not this account, so the tile opens without a hand-off.
  await expect(hero.locator('.console-handoff')).toHaveCount(0)
  // Everyday's fictional month: $7,080 earned less $2,810 spent.
  await expect(hero.locator('.console-figures')).toHaveText(/Income less spending · last 30 days\+\$4,270\.00/)
  await page.getByRole('button', { name: 'Back to Home' }).click()

  await page.getByRole('group', { name: 'Account cards' }).getByRole('button', { name: /High-interest savings/ }).click()
  await expect(hero.locator('.console-hero-label')).toHaveText('High-interest savings')
  await expect(hero.locator('.console-hero-amount')).toContainText('$75,000.00')
  await expect(hero.locator('.console-headline > .console-handoff')).toHaveCount(2)
})
