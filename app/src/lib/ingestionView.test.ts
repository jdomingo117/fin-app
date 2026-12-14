import { describe, expect, it } from 'vitest'
import { dayLabel } from './period'
import {
  INGESTION_STEPS,
  formatReconciliationDate,
  ingestionStepState,
  stagingBadgeLabel,
  stagingFilterOptions,
  uploadBatchMeta,
} from './ingestionView'

describe('ingestionView', () => {
  it('derives the four step states and dock status for bank and investment accounts', () => {
    expect(INGESTION_STEPS).toEqual(['Target account', 'Upload', 'Review rows', 'Import'])

    expect(ingestionStepState(undefined, { phase: 'upload', rows: 0 })).toEqual({
      activeStep: 0,
      dockLabel: 'Import status',
      dockValue: 'Choose account',
      uploadTitle: 'Statement upload',
    })

    expect(ingestionStepState('Liquid', { phase: 'upload', rows: 0 })).toEqual({
      activeStep: 1,
      dockLabel: 'Import status',
      dockValue: 'Ready',
      uploadTitle: 'Statement upload',
    })

    expect(ingestionStepState('Liquid', { phase: 'review', rows: 14 })).toEqual({
      activeStep: 2,
      dockLabel: 'Rows staged',
      dockValue: 14,
      uploadTitle: undefined,
    })

    expect(ingestionStepState('Invest', { phase: 'review', rows: 4 })).toEqual({
      activeStep: 2,
      dockLabel: 'Rows staged',
      dockValue: 4,
      uploadTitle: 'Review investment rows',
    })

    expect(ingestionStepState('Liquid', { phase: 'import', rows: 14 })).toEqual({
      activeStep: 3,
      dockLabel: 'Rows staged',
      dockValue: 14,
      uploadTitle: 'Import statement',
    })

    expect(ingestionStepState('Liquid', { phase: 'done', rows: 14 })).toEqual({
      activeStep: 3,
      dockLabel: 'Import status',
      dockValue: 'Complete',
      uploadTitle: 'Import statement',
    })
  })

  it('formats ISO reconciliationDate for display without mutating missing values', () => {
    const formatDay = (date: string | null | undefined) =>
      date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? dayLabel(date) : date
    expect(formatReconciliationDate('2026-11-19', formatDay)).toBe('19 Nov')
    expect(formatReconciliationDate('2024-03-05', formatDay)).toBe('5 Mar')
    expect(formatReconciliationDate(null, formatDay)).toBeNull()
    expect(formatReconciliationDate(undefined, formatDay)).toBeNull()
  })

  it('returns sentence-case staging badges and filter pill options', () => {
    expect(stagingBadgeLabel('bad-date')).toBe('Bad date')
    expect(stagingBadgeLabel('no-amount')).toBe('No amount')
    expect(stagingBadgeLabel('duplicate')).toBe('Duplicate')
    expect(stagingBadgeLabel('review')).toBe('Needs review')

    expect(stagingFilterOptions({ all: 10, review: 3, issues: 1 })).toEqual([
      { value: 'all', label: 'All', count: 10 },
      { value: 'review', label: 'Needs review', count: 3 },
      { value: 'issues', label: 'Issues', count: 1 },
    ])
  })

  it('builds upload history meta strings with optional counts and undone status', () => {
    expect(uploadBatchMeta({
      created_at: '2026-11-18T03:30:00Z',
      inserted_count: 12,
      skipped_count: 2,
      blocked_count: 1,
      undone_at: null,
      removed_count: 0,
    }, () => '18 Nov 2026')).toBe('18 Nov 2026 · 12 imported · 2 skipped · 1 blocked')

    expect(uploadBatchMeta({
      created_at: '2026-11-18T03:30:00Z',
      inserted_count: 5,
      skipped_count: 0,
      blocked_count: 0,
      undone_at: '2026-11-19T01:00:00Z',
      removed_count: 5,
    }, () => '18 Nov 2026')).toBe('18 Nov 2026 · 5 imported · Undone · 5 ledger rows removed')
  })
})
