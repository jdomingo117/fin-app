import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import type { ImportProgress } from '../../components/ingest/ImportProgress'
import { useAccountIdentifiers } from '../../hooks/useAccountIdentifiers'
import { INITIAL_TARGET_ACCOUNT_ID, selectTargetAccount } from '../../lib/ingestion/accountSelection'

export function useIngestionWorkspace() {
  const identifiers = useAccountIdentifiers()
  const { accounts } = identifiers
  // Accounts' Import statement arrives with its account chosen.
  const requested = (useLocation().state as { accountId?: string } | null)?.accountId
  const [accountId, setAccountId] = useState<string>(requested ?? INITIAL_TARGET_ACCOUNT_ID)
  const [importActive, setImportActive] = useState(false)
  const [progress, setProgress] = useState<ImportProgress>({ phase: 'upload', rows: 0 })

  const account = accounts.find((candidate) => candidate.id === accountId)

  const selectAccount = (nextValue: string) => {
    const next = selectTargetAccount(accountId, nextValue, importActive)
    if (next !== accountId) setProgress({ phase: 'upload', rows: 0 })
    setAccountId(next)
  }

  return {
    identifiers,
    accounts,
    accountId,
    account,
    selectAccount,
    importActive,
    setImportActive,
    progress,
    setProgress,
  }
}
