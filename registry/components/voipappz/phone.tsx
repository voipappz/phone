import * as React from "react"
import { useVoipPhone } from "@voipappz/phone"
import { Activity, Grip, History, ScrollText, Settings } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { CallControls } from "./call-controls"
import { Dialpad } from "./dialpad"
import { IncomingCall } from "./incoming-call"
import { PhoneConnectButton } from "./phone-connect-button"
import { PhoneDiagnostics } from "./phone-diagnostics"
import { PhoneError } from "./phone-error"
import { PhoneLogs } from "./phone-logs"
import { PhoneSettings } from "./phone-settings"
import { PhoneStatus } from "./phone-status"
import { TransferControl } from "./transfer-control"

/**
 * The whole phone in one panel, composed from the separate pieces. Edit freely.
 * `presence` goes under the name (for example <PhonePresence />). Passing `calls`
 * (for example <PhoneCalls />) adds the Calls and Dialpad tabs. The header has Settings,
 * Logs and Diagnostics buttons; `noSettings`, `noLogs` and `noDiagnostics` remove them.
 */
export function Phone({
  className,
  presence,
  calls,
  noSettings,
  noLogs,
  noDiagnostics,
}: {
  className?: string
  presence?: React.ReactNode
  calls?: React.ReactNode
  noSettings?: boolean
  noLogs?: boolean
  noDiagnostics?: boolean
}) {
  const { account, call } = useVoipPhone()
  const [tab, setTab] = React.useState<"calls" | "dialpad">("dialpad")
  const [tool, setTool] = React.useState<"settings" | "logs" | "diagnostics" | null>(null)
  const onCall = Boolean(call && call.state !== "ended")
  const name = account?.displayName || "Phone"
  // A live call always shows its controls and keypad, whichever tab was open.
  const showCalls = Boolean(calls) && tab === "calls" && !onCall
  const tools = [
    ...(noSettings ? [] : [["settings", "Settings", Settings] as const]),
    ...(noLogs ? [] : [["logs", "Logs", ScrollText] as const]),
    ...(noDiagnostics ? [] : [["diagnostics", "Diagnostics", Activity] as const]),
  ]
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
        <div className="ms-auto flex self-start">
          {tools.map(([key, label, Icon]) => (
            <Button
              key={key}
              type="button"
              variant="ghost"
              size="icon"
              aria-label={label}
              title={label}
              aria-pressed={tool === key}
              className={cn("size-8 text-muted-foreground", tool === key && "bg-accent text-foreground")}
              onClick={() => setTool(tool === key ? null : key)}
            >
              <Icon />
            </Button>
          ))}
        </div>
      </header>
      <PhoneError />
      <IncomingCall />
      <CallControls />
      <TransferControl />
      {tool === "settings" ? (
        <PhoneSettings />
      ) : tool === "logs" ? (
        <PhoneLogs />
      ) : tool === "diagnostics" ? (
        <PhoneDiagnostics alwaysOpen />
      ) : showCalls ? (
        calls
      ) : (
        <Dialpad />
      )}
      {/* Not during a call: a slip on Sign out would end it. Settings keeps its own button. */}
      {!tool && !onCall && <PhoneConnectButton variant="ghost" />}
      {calls && (
        <div role="group" aria-label="Phone view" className="-mx-4 -mb-4 grid grid-cols-2 border-t">
          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              aria-pressed={!tool && tab === key}
              onClick={() => {
                setTab(key)
                setTool(null)
              }}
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
