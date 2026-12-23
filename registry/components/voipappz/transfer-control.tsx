import * as React from "react"
import { useVoipPhone } from "@voipappz/phone"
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
  const send = () => {
    if (!target.trim() || sending) return
    setSending(true)
    transferBlind(target.trim())
      .then(() => setTarget(""), () => {})
      .finally(() => setSending(false))
  }
  // Not a <form>: inside a host app's form it would submit that form.
  return (
    <div className={cn("flex gap-2", className)}>
      <Input
        aria-label="Transfer to"
        placeholder="Transfer to"
        value={target}
        onChange={(event) => setTarget(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return
          event.preventDefault()
          send()
        }}
        inputMode="tel"
        autoComplete="off"
        dir="ltr"
      />
      <Button type="button" variant="outline" disabled={!target.trim() || sending} onClick={send}>
        <PhoneForwarded /> Transfer
      </Button>
    </div>
  )
}
