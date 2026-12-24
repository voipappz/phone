import * as React from "react"
import { useVoipPhone } from "@voipappz/phone"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour12: false })

/** The engine's recent SIP log, newest last, for support. It is cleared on sign-out. */
export function PhoneLogs({ className }: { className?: string }) {
  const { logs, clearLogs } = useVoipPhone()
  const [copied, setCopied] = React.useState(false)
  const copy = async () => {
    const text = logs.map((entry) => `${new Date(entry.ts).toISOString()} ${entry.level} [${entry.category}] ${entry.content}`).join("\n")
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // No clipboard access (an iframe without permission): the log stays selectable.
    }
  }
  return (
    <section aria-label="Logs" className={cn("grid gap-2", className)}>
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-muted-foreground">SIP log · {logs.length}</h3>
        <div className="flex">
          <Button type="button" variant="ghost" size="sm" disabled={!logs.length} onClick={copy}>
            {copied ? "Copied" : "Copy"}
          </Button>
          <Button type="button" variant="ghost" size="sm" disabled={!logs.length} onClick={clearLogs}>
            Clear
          </Button>
        </div>
      </div>
      <div
        role="log"
        tabIndex={0}
        dir="ltr"
        className="max-h-80 min-h-24 overflow-auto rounded-md bg-muted p-2 font-mono text-[11px] leading-snug outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {logs.length === 0 ? (
          <p className="text-muted-foreground">Nothing logged yet.</p>
        ) : (
          logs.map((entry, index) => (
            <p key={index} className={cn("break-words whitespace-pre-wrap", entry.level === "error" && "text-destructive")}>
              <span className="text-muted-foreground">
                {time(entry.ts)} [{entry.category}]{" "}
              </span>
              {entry.content}
            </p>
          ))
        )}
      </div>
    </section>
  )
}
