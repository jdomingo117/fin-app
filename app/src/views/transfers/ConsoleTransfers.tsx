import { Screen } from '../../components/Screen'
import ConsoleOskoLinker from './ConsoleOskoLinker'
import { ConsoleModule } from '../../components/console/ConsoleHub'
import { ConsoleButton } from '../../components/console/ConsoleControls'
import { useView } from '../../router'
import '../console-transfers.css'

export default function ConsoleTransfers() {
  const { go } = useView()

  return (
    <Screen>
      <div className="console-workflow-grid">
        <div className="min-w-0 outline-none" tabIndex={-1} data-dialog-focus-fallback>
          <ConsoleModule title="Reconciliation queue" order={0}>
            <ConsoleOskoLinker />
          </ConsoleModule>
        </div>
        <aside className="console-workflow-companions" aria-label="Transfer context">
          <ConsoleModule title="How decisions work" order={1}>
            <div className="console-transfers-guide">
              <p>
                Confirm movements between your accounts as internal transfers. Halcyon excludes them from income and spending.
              </p>
              <p>
                Choose “Count as regular activity” for payments or deposits that belong in income or spending.
              </p>
              <ConsoleButton onClick={() => go('ingestion')}>Import a statement</ConsoleButton>
            </div>
          </ConsoleModule>
        </aside>
      </div>
    </Screen>
  )
}
