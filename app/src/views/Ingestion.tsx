import { Select } from '../components/Controls'
import { Screen, ViewHeader, Grid } from '../components/Screen'
import Tile from '../components/Tile'
import CSVUploader from '../components/CSVUploader'
import InvestmentCSVUploader from '../components/InvestmentCSVUploader'
import ReportStatus from '../components/ReportStatus'
import { useView, navNumber } from '../router'
import {
  accountIdentityLabel,
  accountImportStatus,
  accountOptionLabel,
} from '../lib/ingestion/accountSelection'
import { useIngestionWorkspace } from './ingestion/useIngestionWorkspace'
import ConsoleIngestion from './ingestion/ConsoleIngestion'

/**
 * Full-page ingestion portal (SRD §6.E).
 *
 * This view used to carry an entirely separate CSV implementation — its own
 * parser, its own date handling, no AI, no batch id, and an account picked as
 * `accounts[0]` ("for MVP, we will just fetch the first account"). That meant
 * imports landed in whichever account the database returned first and could
 * never be undone.
 *
 * It is now a host for the one shared engine, plus the account selector that
 * was missing. All parsing, categorisation and dedupe live in CSVUploader and
 * lib/csv/.
 */
export default function Ingestion() {
  return useView().theme === 'console' ? <ConsoleIngestion /> : <ClassicIngestion />
}

function ClassicIngestion() {
  const {
    identifiers,
    accounts,
    accountId,
    account,
    selectAccount,
    importActive,
    setImportActive,
  } = useIngestionWorkspace()
  const { go } = useView()

  return (
    <Screen>
      <ViewHeader
        index={`${navNumber('ingestion')} — Ingestion`}
        title="Ingestion"
        sub="Import statements, categorise, reconcile balances"
      />
      <Grid>
        <Tile title="Target account" span={3} className="workflow-surface">
          <ReportStatus report={identifiers} label="Account identifiers" />
          {accounts.length === 0 ? (
            <p className="body-copy">
              Create an account to import its transactions.
            </p>
          ) : (
            <div className="grid gap-2 pt-1">
              <label className="grid gap-1.5 sm:max-w-[520px]">
                <span className="micro text-muted">Import into</span>
                <Select
                  value={accountId}
                  onChange={selectAccount}
                  disabled={importActive}
                  describedBy="target-account-help"
                  inputClassName="min-h-11"
                >
                  <option value="" disabled>Choose an account…</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>{accountOptionLabel(a)}</option>
                  ))}
                </Select>
              </label>
              {account ? (
                <div className="grid gap-1 rounded-[10px] border border-[var(--hair)] bg-black/[0.02] px-3 py-2 text-[13px] text-ink2 sm:max-w-[520px]">
                  <span><strong className="text-ink">{account.name}</strong> · {account.type}</span>
                  <span>{accountIdentityLabel(account)} · {accountImportStatus(account)}</span>
                </div>
              ) : null}
              <p id="target-account-help" className="text-[13px] text-ink2">
                {importActive
                  ? 'Finish or cancel this import to choose a different account.'
                  : account
                    ? 'Halcyon checks for duplicates in this account and skips any it finds.'
                    : 'Choose the ledger this statement belongs to before selecting a file.'}
              </p>
            </div>
          )}
        </Tile>

        {!account && accounts.length > 0 && (
          <Tile title="Statement upload" span={3} className="workflow-surface">
            <p className="body-copy">
              Choose a target account above to open its statement importer and upload history.
            </p>
          </Tile>
        )}

        {account && (
          <Tile title="Statement upload" span={3} className="workflow-surface">
            {account.type === 'Invest' ? (
              <InvestmentCSVUploader
                key={account.id}
                accountId={account.id}
                accountName={account.name}
                onImportStateChange={setImportActive}
                onReviewTransfers={() => go('transfers')}
              />
            ) : (
              <CSVUploader
                key={account.id}
                accountId={account.id}
                accountName={account.name}
                accountType={account.type}
                isConnected={Boolean(account.accountConnectionId || account.balanceSource === 'bank_provider')}
                cutoverDate={account.cutoverDate}
                onImportStateChange={setImportActive}
                onReviewTransfers={() => go('transfers')}
              />
            )}
          </Tile>
        )}
      </Grid>
    </Screen>
  )
}
