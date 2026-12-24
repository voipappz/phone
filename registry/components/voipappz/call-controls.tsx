import * as React from "react"
import { useVoipPhone } from "@voipappz/phone"
import { Mic, MicOff, Pause, PhoneOff, Play } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

function useElapsed(since?: number) {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    if (!since) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [since])
  if (!since) return ""
  const seconds = Math.max(0, Math.floor((now - since) / 1000))
  const pad = (value: number) => String(value).padStart(2, "0")
  const clock = `${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`
  return seconds >= 3600 ? `${Math.floor(seconds / 3600)}:${clock}` : clock
}

/**
 * The current call: who it is with, its state or timer, and mute, hold and hang up.
 * Renders nothing when idle or while an incoming call rings (see IncomingCall).
 */
export function CallControls({ className }: { className?: string }) {
  const { call, muted, held, setMuted, setHeld, hangup } = useVoipPhone()
  const elapsed = useElapsed(call?.state === "active" ? call.connectedAt : undefined)
  if (!call || (call.direction === "inbound" && call.state === "ringing")) return null

  const active = call.state === "active"
  const ended = call.state === "ended"
  let line = "Calling…"
  if (ended) line = call.failureReason || "Call ended"
  else if (active) line = held ? "On hold" : elapsed
  else if (call.state === "ringing") line = "Ringing…"

  return (
    <div className={cn("grid gap-3", className)}>
      <div className="min-w-0">
        <p className="truncate text-lg font-medium" dir="ltr">
          {call.remote}
        </p>
        <p className="text-sm text-muted-foreground tabular-nums">{line}</p>
      </div>
      {!ended && (
        // One row at any width: Mute and Hold share what Hang up leaves.
        <div className="flex gap-2">
          <Button type="button" className="min-w-0 flex-1 px-2" variant={muted ? "secondary" : "outline"} aria-pressed={muted} disabled={!active} onClick={() => setMuted(!muted)}>
            {muted ? <MicOff /> : <Mic />} Mute
          </Button>
          <Button
            type="button"
            className="min-w-0 flex-1 px-2"
            variant={held ? "secondary" : "outline"}
            aria-pressed={held}
            disabled={!active}
            onClick={() => setHeld(!held).catch(() => {})}
          >
            {held ? <Play /> : <Pause />} Hold
          </Button>
          <Button type="button" variant="destructive" className="shrink-0" onClick={() => hangup().catch(() => {})}>
            <PhoneOff /> Hang up
          </Button>
        </div>
      )}
    </div>
  )
}
