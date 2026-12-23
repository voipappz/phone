import { useVoipPhone } from "@voipappz/phone"
import { Phone, PhoneIncoming, PhoneOutgoing } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

export type RecentCall = {
  id: string
  direction: "inbound" | "outbound"
  /** The other party's number. Calling back dials it. */
  remote: string
  name?: string
  /** When it happened, already formatted for display. */
  time?: string
}

/**
 * Recent calls with call-back. The phone keeps no history: pass `calls` from your app,
 * from an API, a live feed, or the provider's onCallEnded.
 */
export function PhoneCalls({ calls, className }: { calls: RecentCall[]; className?: string }) {
  const { connected, call, dial } = useVoipPhone()
  const onCall = Boolean(call && call.state !== "ended")
  if (calls.length === 0) {
    return <p className={cn("py-6 text-center text-sm text-muted-foreground", className)}>No recent calls yet.</p>
  }
  return (
    <ul aria-label="Recent calls" className={cn("grid max-h-80 gap-1 overflow-y-auto", className)}>
      {calls.map((item) => {
        const Direction = item.direction === "inbound" ? PhoneIncoming : PhoneOutgoing
        return (
          <li key={item.id} className="flex items-center gap-3 rounded-md px-1 py-1.5">
            <Direction aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
            <span className="sr-only">{item.direction === "inbound" ? "Incoming" : "Outgoing"}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{item.name ?? <span dir="ltr">{item.remote}</span>}</p>
              <p className="truncate text-xs text-muted-foreground tabular-nums">
                {item.name && <span dir="ltr">{item.remote}</span>}
                {item.name && item.time && " · "}
                {item.time}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Call ${item.name ?? item.remote}`}
              disabled={!connected || onCall}
              onClick={() => dial(item.remote).catch(() => {})}
            >
              <Phone />
            </Button>
          </li>
        )
      })}
    </ul>
  )
}
