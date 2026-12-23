import { useVoipPhone } from "@voipappz/phone/headless"
import { Phone, PhoneOff } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

/**
 * Announces a ringing incoming call with Answer and Decline. Renders nothing otherwise.
 * It does not take keyboard focus: the agent may be typing elsewhere in the app.
 */
export function IncomingCall({ className }: { className?: string }) {
  const { call, answer, hangup } = useVoipPhone()
  if (!call || call.direction !== "inbound" || call.state !== "ringing") return null
  return (
    <div role="alert" className={cn("grid gap-3 rounded-lg border bg-accent p-3 text-accent-foreground", className)}>
      <div className="min-w-0">
        <p className="text-sm">Incoming call</p>
        <p className="truncate text-lg font-medium" dir="ltr">
          {call.remote}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button type="button" onClick={() => answer().catch(() => {})}>
          <Phone /> Answer
        </Button>
        <Button type="button" variant="destructive" onClick={() => hangup().catch(() => {})}>
          <PhoneOff /> Decline
        </Button>
      </div>
    </div>
  )
}
