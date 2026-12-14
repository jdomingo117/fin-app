import { defineConfig } from '@playwright/test'

const workflowCapture = Boolean(process.env.CONSOLE_WORKFLOW_CAPTURE_DIR)

export default defineConfig({
  testDir: './e2e',
  testMatch: ['console-capture.spec.ts', 'console-foundation.spec.ts', 'console-effects.spec.ts', 'console-gate-three.spec.ts', 'console-phase-three.spec.ts', 'console-analysis-hubs.spec.ts', 'console-accounts.spec.ts', 'console-recurring.spec.ts', 'console-workflows.spec.ts', 'console-settings-start.spec.ts', 'console-settings-home.spec.ts', 'console-phase-five.spec.ts', 'console-owner-fixes.spec.ts', 'console-phase-six.spec.ts', 'console-phase-six-b.spec.ts', 'console-phase-six-c.spec.ts', 'console-entry-sound.spec.ts', 'console-ledger.spec.ts', 'console-budget.spec.ts', 'console-ingestion-transfers.spec.ts'],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: 'list',
  outputDir: './test-results/console',
  use: {
    baseURL: 'http://127.0.0.1:5320',
    locale: 'en-AU',
    timezoneId: 'Australia/Sydney',
    serviceWorkers: 'block',
    trace: 'retain-on-failure',
    video: workflowCapture ? 'on' : 'off',
    launchOptions: workflowCapture ? { slowMo: 290 } : undefined,
  },
  webServer: process.env.CI ? {
    command: 'npm run dev -- --host 127.0.0.1 --port 5320 --strictPort',
    url: 'http://127.0.0.1:5320/dashboard',
    env: { VITE_BUDGET_V1_ENABLED: 'true' },
  } : undefined,
  projects: [
    { name: 'Desktop', use: { channel: 'chrome', viewport: { width: 1440, height: 900 },
      video: workflowCapture ? { mode: 'on', size: { width: 1440, height: 900 } } : 'off' } },
    { name: 'Phone', testIgnore: ['console-owner-fixes.spec.ts', 'console-capture.spec.ts'], use: { channel: 'chrome', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } },
    // Linux WebKit on CI intermittently crashes the page during sign-in or navigation, a
    // different test on each run. One retry there; a repeat failure still fails and a pass is reported as flaky.
    { name: 'WebKit', retries: process.env.CI ? 1 : 0, testMatch: ['console-owner-fixes.spec.ts', 'console-accounts.spec.ts', 'console-recurring.spec.ts', 'console-settings-home.spec.ts', 'console-phase-six.spec.ts', 'console-phase-six-b.spec.ts', 'console-phase-six-c.spec.ts', 'console-ledger.spec.ts', 'console-budget.spec.ts', 'console-ingestion-transfers.spec.ts'], use: { browserName: 'webkit', viewport: { width: 1440, height: 900 } } },
  ],
})
