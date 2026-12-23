import { useVoipPhone, type PhoneStatus as Status } from "@voipappz/phone/headless"

import { Badge } from "@/components/ui/badge"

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
  const variant = dnd ? "outline" : status === "registered" ? "default" : status === "failed" ? "destructive" : "secondary"
  return (
    <Badge role="status" variant={variant} className={className}>
      {dnd ? "Do not disturb" : LABELS[status]}
    </Badge>
  )
}
