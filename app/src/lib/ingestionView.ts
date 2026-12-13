import type { ImportProgress } from '../components/ingest/ImportProgress'

export const INGESTION_STEPS = ['Target account', 'Upload', 'Review rows', 'Import'] as const

export type IngestionStepIndex = 0 | 1 | 2 | 3

export type StagingBadgeKind = 'bad-date' | 'no-amount' | 'duplicate' | 'review'

export interface IngestionStepState {
  activeStep: IngestionStepIndex
  dockLabel: string
  dockValue: string | number
  uploadTitle: string | undefined
}

export function ingestionStepState(
  accountType: string | undefined,
  progress: ImportProgress,
): IngestionStepState {
  const activeStep: IngestionStepIndex = !accountType
    ? 0
    : progress.phase === 'upload'
      ? 1
      : progress.phase === 'review'
        ? 2
        : 3

  const dockLabel = activeStep >= 2 && progress.phase !== 'done' ? 'Rows staged' : 'Import status'
  const dockValue = progress.phase === 'done'
    ? 'Complete'
    : activeStep >= 2
      ? progress.rows
      : accountType
        ? 'Ready'
        : 'Choose account'

  const uploadTitle = activeStep < 2
    ? 'Statement upload'
    : activeStep === 2
      ? accountType === 'Invest'
        ? 'Review investment rows'
        : undefined
      : 'Import statement'

  return { activeStep, dockLabel, dockValue, uploadTitle }
}

/** Formats an ISO YYYY-MM-DD reconciliation date for display without mutating stored values. */
export function formatReconciliationDate(
  iso: string | null | undefined,
  formatDay: (date: string | null | undefined) => string | null | undefined,
): string | null {
  if (!iso) return null
  return formatDay(iso) ?? iso
}

export function stagingBadgeLabel(kind: StagingBadgeKind): string {
  switch (kind) {
    case 'bad-date':
      return 'Bad date'
    case 'no-amount':
      return 'No amount'
    case 'duplicate':
      return 'Duplicate'
    case 'review':
      return 'Needs review'
    default: {
      const _exhaustive: never = kind
      return _exhaustive
    }
  }
}

export function stagingFilterOptions(counts: { all: number; review: number; issues: number }) {
  return [
    { value: 'all' as const, label: 'All', count: counts.all },
    { value: 'review' as const, label: 'Needs review', count: counts.review },
    { value: 'issues' as const, label: 'Issues', count: counts.issues },
  ]
}

export interface UploadBatchSummary {
  created_at: string
  inserted_count: number
  skipped_count: number
  blocked_count: number
  undone_at: string | null
  removed_count: number
}

export function uploadBatchMeta(
  batch: UploadBatchSummary,
  formatWhen: (iso: string) => string,
): string {
  const parts = [
    formatWhen(batch.created_at),
    `${batch.inserted_count} imported`,
  ]
  if (batch.skipped_count > 0) parts.push(`${batch.skipped_count} skipped`)
  if (batch.blocked_count > 0) parts.push(`${batch.blocked_count} blocked`)
  if (batch.undone_at) parts.push(`Undone · ${batch.removed_count} ledger rows removed`)
  return parts.join(' · ')
}
