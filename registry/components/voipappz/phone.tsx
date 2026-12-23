import { useVoipPhone } from "@voipappz/phone/headless"

import { cn } from "@/lib/utils"
import { CallControls } from "./call-controls"
import { Dialpad } from "./dialpad"
import { IncomingCall } from "./incoming-call"
import { PhoneConnectButton } from "./phone-connect-button"
import { PhoneError } from "./phone-error"
import { PhoneStatus } from "./phone-status"
import { TransferControl } from "./transfer-control"

/** The whole phone in one panel, composed from the separate pieces. Edit freely. */
export function Phone({ className }: { className?: string }) {
  const { account } = useVoipPhone()
  return (
    <section
      aria-label="Phone"
      className={cn("grid w-full max-w-sm gap-4 rounded-xl border bg-card p-4 text-card-foreground", className)}
    >
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{account?.displayName || "Phone"}</p>
          {account && (
            <p className="text-sm text-muted-foreground" dir="ltr">
              {account.username}
            </p>
          )}
        </div>
        <PhoneStatus />
      </header>
      <PhoneError />
      <IncomingCall />
      <CallControls />
      <TransferControl />
      <Dialpad />
      <PhoneConnectButton variant="ghost" />
    </section>
  )
}
