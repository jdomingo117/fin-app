import './console-pills.css'
/** A Console segmented control: white pills, the pressed one filled. An option's count follows its label. */
export function ConsolePills<T extends string>({ label, options, value, onChange, disabled }: {
  label: string
  disabled?: boolean
  options: readonly { value: T; label: string; count?: number }[]
  value: T
  onChange: (value: T) => void
}) {
  return <div role="group" aria-label={label} className="console-pills">
    {options.map(option => <button key={option.value} type="button" data-control-kind="chip" data-control-variant="console"
      aria-pressed={option.value === value} disabled={disabled} onClick={() => onChange(option.value)}>
      {option.label}{option.count !== undefined && <> <span className="console-pill-count tabular-nums">{option.count.toLocaleString('en-AU')}</span></>}
    </button>)}
  </div>
}
