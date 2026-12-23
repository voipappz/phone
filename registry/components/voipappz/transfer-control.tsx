import * as React from "react"
import { useVoipPhone } from "@voipappz/phone/headless"
import { PhoneForwarded } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

/** Blind transfer of the connected call to another number. Renders nothing unless a call is connected. */
export function TransferControl({ className }: { className?: string }) {
  const { call, transferBlind } = useVoipPhone()
  const [target, setTarget] = React.useState("")
  const [sending, setSending] = React.useState(false)
  if (call?.state !== "active") return null
  return (
    <form
      className={cn("flex gap-2", className)}
      onSubmit={(event) => {
        event.preventDefault()
        if (!target.trim() || sending) return
        setSending(true)
        transferBlind(target.trim())
          .then(() => setTarget(""), () => {})
          .finally(() => setSending(false))
      }}
    >
      <Input
        aria-label="Transfer to"
        placeholder="Transfer to"
        value={target}
        onChange={(event) => setTarget(event.target.value)}
        inputMode="tel"
        autoComplete="off"
        dir="ltr"
      />
      <Button type="submit" variant="outline" disabled={!target.trim() || sending}>
        <PhoneForwarded /> Transfer
      </Button>
    </form>
  )
}
