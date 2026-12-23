import { useVoipPhone, type PhoneStatus as Status } from "@voipappz/phone"

import { cn } from "@/lib/utils"

const LABELS: Record<Status, string> = {
  idle: "Signed out",
  connecting: "Connecting",
  registered: "Ready",
  unregistered: "Not registered",
  reconnecting: "Reconnecting",
  failed: "Connection failed",
}

/** The phone's registration state. "Ready" means calls can be placed and received. */
export function PhoneStatus({ className }: { className?: string }) {
  const { status, doNotDisturb } = useVoipPhone()
  const dnd = status === "registered" && doNotDisturb
  const dot = dnd || status === "failed" ? "bg-destructive" : status === "registered" ? "bg-green-500" : "bg-muted-foreground"
  return (
    <p role="status" className={cn("flex items-center gap-1.5 text-xs text-muted-foreground", className)}>
      <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full", dot)} />
      {dnd ? "Do not disturb" : LABELS[status]}
    </p>
  )
}
