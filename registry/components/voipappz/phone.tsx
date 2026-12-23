import * as React from "react"
import { useVoipPhone } from "@voipappz/phone"
import { Grip, History } from "lucide-react"

import { cn } from "@/lib/utils"
import { CallControls } from "./call-controls"
import { Dialpad } from "./dialpad"
import { IncomingCall } from "./incoming-call"
import { PhoneConnectButton } from "./phone-connect-button"
import { PhoneError } from "./phone-error"
import { PhoneStatus } from "./phone-status"
import { TransferControl } from "./transfer-control"

/**
 * The whole phone in one panel, composed from the separate pieces. Edit freely.
 * `presence` goes under the name (for example <PhonePresence />). Passing `calls`
 * (for example <PhoneCalls />) adds the Calls and Dialpad tabs.
 */
export function Phone({
  className,
  presence,
  calls,
}: {
  className?: string
  presence?: React.ReactNode
  calls?: React.ReactNode
}) {
  const { account, call } = useVoipPhone()
  const [tab, setTab] = React.useState<"calls" | "dialpad">("dialpad")
  const onCall = Boolean(call && call.state !== "ended")
  const name = account?.displayName || "Phone"
  // A live call always shows its controls and keypad, whichever tab was open.
  const showCalls = Boolean(calls) && tab === "calls" && !onCall
  const tabs = [
    ["calls", "Calls", History],
    ["dialpad", "Dialpad", Grip],
  ] as const
  return (
    <section
      aria-label="Phone"
      className={cn("grid w-full max-w-sm gap-4 rounded-xl border bg-card p-4 text-card-foreground", className)}
    >
      <header className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-base font-medium text-muted-foreground"
        >
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="grid min-w-0 justify-items-start gap-1">
          <p className="max-w-full truncate text-sm">
            <span className="font-semibold">{name}</span>
            {account && (
              <span className="text-muted-foreground" dir="ltr">
                {" · "}
                {account.username}
              </span>
            )}
          </p>
          {presence}
          <PhoneStatus />
        </div>
      </header>
      <PhoneError />
      <IncomingCall />
      <CallControls />
      <TransferControl />
      {showCalls ? calls : <Dialpad />}
      <PhoneConnectButton variant="ghost" />
      {calls && (
        <div role="group" aria-label="Phone view" className="-mx-4 -mb-4 grid grid-cols-2 border-t">
          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              aria-pressed={tab === key}
              onClick={() => setTab(key)}
              className={cn(
                "grid justify-items-center gap-0.5 border-b-2 border-transparent py-2 text-xs font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:bg-accent",
                tab === key && "border-primary text-foreground",
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {label}
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
