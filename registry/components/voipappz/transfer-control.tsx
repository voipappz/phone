import * as React from "react"
import { useVoipPhone } from "@voipappz/phone"
import { PhoneForwarded } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/**
 * Transfer of the connected call: blind (Transfer), or attended (Ask first: talk to the
 * other person, then complete or cancel). Renders nothing unless a call is connected.
 */
export function TransferControl({ className }: { className?: string }) {
  const { call, transfer, consult, transferBlind, startAttendedTransfer, completeAttendedTransfer, cancelAttendedTransfer } =
    useVoipPhone()
  const [target, setTarget] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  // A number typed for one call must not wait in the box for the next.
  React.useEffect(() => setTarget(""), [call?.id])

  const consulting = Boolean(consult && consult.state !== "ended")
  if (call?.state !== "active" && !consulting) return null

  const number = target.trim()
  const run = (action: () => Promise<void>, done?: () => void) => {
    if (busy) return
    setBusy(true)
    action()
      .then(done, () => {}) // The reason shows through PhoneError.
      .finally(() => setBusy(false))
  }
  const clear = () => setTarget("")
  const status =
    transfer?.phase === "referring"
      ? "Transferring…"
      : transfer?.phase === "completed"
        ? "Transferred"
        : transfer?.phase === "failed"
          ? `Transfer failed${transfer.reason ? `: ${transfer.reason}` : ""}`
          : null

  // Not a <form>: inside a host app's form it would submit that form.
  return (
    <div className={cn("grid gap-2", className)}>
      {consulting ? (
        <>
          <p className="text-sm">
            Talking to <span dir="ltr">{consult?.remote}</span> before transferring
          </p>
          <div className="flex gap-2">
            <Button type="button" className="flex-1" disabled={busy} onClick={() => run(completeAttendedTransfer, clear)}>
              <PhoneForwarded /> Complete transfer
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={() => run(cancelAttendedTransfer, clear)}>
              Cancel
            </Button>
          </div>
        </>
      ) : (
        <div className="flex gap-2">
          <Input
            aria-label="Transfer to"
            placeholder="Transfer to"
            value={target}
            onChange={(event) => setTarget(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || !number) return
              event.preventDefault()
              run(() => transferBlind(number), clear)
            }}
            inputMode="tel"
            autoComplete="off"
            dir="ltr"
          />
          <Button type="button" variant="outline" disabled={!number || busy} onClick={() => run(() => transferBlind(number), clear)}>
            <PhoneForwarded /> Transfer
          </Button>
          <Button type="button" variant="outline" disabled={!number || busy} onClick={() => run(() => startAttendedTransfer(number))}>
            Ask first
          </Button>
        </div>
      )}
      {status && (
        <p role="status" className="text-xs text-muted-foreground">
          {status}
        </p>
      )}
    </div>
  )
}
