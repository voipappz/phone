import { useVoipPhone } from "@voipappz/phone/headless"

import { cn } from "@/lib/utils"

/** The phone's latest sign-in, connection or call error. Renders nothing when there is none. */
export function PhoneError({ className }: { className?: string }) {
  const { lastError } = useVoipPhone()
  if (!lastError) return null
  return (
    <p role="alert" className={cn("text-sm text-destructive", className)}>
      {lastError}
    </p>
  )
}
