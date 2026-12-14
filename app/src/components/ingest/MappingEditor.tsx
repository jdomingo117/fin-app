import { Select } from '../Controls'
import { ConsoleSelect } from '../console/ConsoleControls'
import { ConsoleWarning } from '../console/ConsoleParts'
import { useView } from '../../router'
import type { ColumnMapping } from '../../lib/csv/pipeline'
import type { DateFormat } from '../../lib/csv/parseDate'

/**
 * Editable column mapping.
 *
 * The AI's guess is a starting point, not a verdict. Previously the mapping
 * was presented read-only and the only response to a wrong guess was to cancel
 * the whole import — so a single misidentified column made a file unimportable.
 */

const DATE_FORMATS: DateFormat[] = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD MMM YYYY']

function Field({
  label, value, onChange, options, hint, allowNone = false, consoleStyle = false,
}: {
  label: string
  value: string | null | undefined
  onChange: (v: string | null) => void
  options: string[]
  hint?: string
  allowNone?: boolean
  consoleStyle?: boolean
}) {
  const FieldSelect = consoleStyle ? ConsoleSelect : Select
  return (
    <label className={consoleStyle ? 'console-ingestion-field' : 'grid gap-1'}>
      <span className={consoleStyle ? 'console-ingestion-field-label' : 'micro text-muted'}>{label}</span>
      <FieldSelect
        value={value ?? ''}
        onChange={(value) => onChange(value || null)}
        inputClassName="min-h-[38px]"
      >
        {allowNone && <option value="">— none —</option>}
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </FieldSelect>
      {hint && <span className={consoleStyle ? 'console-ingestion-help' : 'text-[13px] text-ink2'}>{hint}</span>}
    </label>
  )
}

export default function MappingEditor({
  headers,
  mapping,
  onChange,
  dateFormatConfident,
  rememberProfile,
  onRememberChange,
  profileExisted,
  profileName,
}: {
  headers: string[]
  mapping: ColumnMapping
  onChange: (m: ColumnMapping) => void
  dateFormatConfident: boolean
  rememberProfile: boolean
  onRememberChange: (v: boolean) => void
  profileExisted: boolean
  profileName?: string
}) {
  const consoleStyle = useView().theme === 'console'
  const FieldSelect = consoleStyle ? ConsoleSelect : Select
  const set = (patch: Partial<ColumnMapping>) => onChange({ ...mapping, ...patch })
  const usesSplit = Boolean(mapping.debitCol || mapping.creditCol)

  return (
    <div className="grid gap-4">
      {profileExisted && (
        <p className={consoleStyle ? 'console-ingestion-note-box' : 'rounded-[8px] border border-[var(--hair)] bg-black/[0.02] px-3 py-2 text-[12.5px] text-muted'}>
          Layout recognised{profileName ? <> from <strong data-console-record-label={consoleStyle || undefined}>{profileName}</strong></> : ' from a saved profile'}
          {' '}— no AI call was needed for this file.
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date column" value={mapping.dateCol} options={headers} consoleStyle={consoleStyle}
          onChange={(v) => set({ dateCol: v ?? '' })} />
        <Field label="Description column" value={mapping.descCol} options={headers} consoleStyle={consoleStyle}
          onChange={(v) => set({ descCol: v ?? '' })} />

        <label className={consoleStyle ? 'console-ingestion-field' : 'grid gap-1'}>
          <span className={consoleStyle ? 'console-ingestion-field-label' : 'micro text-muted'}>Date format</span>
          <FieldSelect
            value={mapping.dateFormat ?? 'DD/MM/YYYY'}
            onChange={(value) => set({ dateFormat: value as DateFormat })}
            inputClassName="min-h-[38px]"
          >
            {DATE_FORMATS.map((f) => <option key={f} value={f}>{f}</option>)}
          </FieldSelect>
          {!dateFormatConfident && (consoleStyle ? (
            <ConsoleWarning>
              Every date in this file is ambiguous (no day above 12). Assuming
              day-first — check this is right.
            </ConsoleWarning>
          ) : (
            <span className="text-[13px] font-medium text-[var(--color-warn)]">
              Every date in this file is ambiguous (no day above 12). Assuming
              day-first — check this is right.
            </span>
          ))}
        </label>

        <Field
          label="Amount column" value={mapping.amountCol} options={headers} allowNone consoleStyle={consoleStyle}
          onChange={(v) => set({ amountCol: v, debitCol: v ? null : mapping.debitCol, creditCol: v ? null : mapping.creditCol })}
          hint={usesSplit ? 'Not used — this file splits debit and credit' : undefined}
        />

        <Field label="Debit column" value={mapping.debitCol} options={headers} allowNone consoleStyle={consoleStyle}
          onChange={(v) => set({ debitCol: v, amountCol: v ? null : mapping.amountCol })} />
        <Field label="Credit column" value={mapping.creditCol} options={headers} allowNone consoleStyle={consoleStyle}
          onChange={(v) => set({ creditCol: v, amountCol: v ? null : mapping.amountCol })} />

        <Field label="Bank category column" value={mapping.categoryCol} options={headers} allowNone consoleStyle={consoleStyle}
          onChange={(v) => set({ categoryCol: v })}
          hint="Used first, before any AI — free and usually accurate" />
        <Field label="Bank subcategory column" value={mapping.subcategoryCol} options={headers} allowNone consoleStyle={consoleStyle}
          onChange={(v) => set({ subcategoryCol: v })} />
      </div>

      {!usesSplit && (
        <label className={consoleStyle ? 'console-ingestion-check' : 'flex min-h-11 items-center gap-2 text-[13px]'}>
          <input
            type="checkbox"
            checked={Boolean(mapping.invertAmount)}
            onChange={(e) => set({ invertAmount: e.target.checked })}
          />
          {consoleStyle ? (
            <span>
              Expenses are positive numbers in this file{' '}
              <span className="console-ingestion-help">(common on credit-card exports)</span>
            </span>
          ) : (
            <>
              Expenses are positive numbers in this file
              <span className="text-[13px] text-ink2">(common on credit-card exports)</span>
            </>
          )}
        </label>
      )}

      <label className={consoleStyle ? 'console-ingestion-check' : 'flex min-h-11 items-center gap-2 text-[13px]'}>
        <input type="checkbox" checked={rememberProfile}
          onChange={(e) => onRememberChange(e.target.checked)} />
        {consoleStyle ? (
          <span>
            {profileExisted ? 'Keep this saved layout updated' : 'Remember this layout'}{' '}
            <span className="console-ingestion-help">
              {profileExisted
                ? '— any column changes above replace the saved version'
                : '— future uploads from this bank skip the AI mapping entirely'}
            </span>
          </span>
        ) : (
          <>
            {profileExisted ? 'Keep this saved layout updated' : 'Remember this layout'}
            <span className="text-[13px] text-ink2">
              {profileExisted
                ? '— any column changes above replace the saved version'
                : '— future uploads from this bank skip the AI mapping entirely'}
            </span>
          </>
        )}
      </label>
    </div>
  )
}
