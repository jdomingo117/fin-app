import './console-pills.css'
/** A Console segmented control: white pills, the pressed one filled. */
export function ConsolePills<T extends string>({ label, options, value, onChange }: {
  label: string
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return <div role="group" aria-label={label} className="console-pills">
    {options.map(option => <button key={option.value} type="button" data-control-kind="chip" data-control-variant="console"
      aria-pressed={option.value === value} onClick={() => onChange(option.value)}>{option.label}</button>)}
  </div>
}
