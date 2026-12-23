import type * as React from "react"
import { useVoipPhone } from "@voipappz/phone/headless"
import { Phone } from "lucide-react"

import { Button } from "@/components/ui/button"

/** Click to call: dials `number` through the shared phone. Put it next to any contact or record. */
// type="button" throughout these components: a phone action must never submit a form it sits in.
export function CallButton({
  number,
  children,
  disabled,
  ...props
}: { number: string } & Omit<React.ComponentProps<typeof Button>, "onClick">) {
  const { connected, call, dial } = useVoipPhone()
  const onCall = Boolean(call && call.state !== "ended")
  return (
    <Button
      type="button"
      variant="outline"
      title={connected ? undefined : "Sign in to the phone to call"}
      {...props}
      disabled={disabled || !connected || onCall}
      onClick={() => dial(number).catch(() => {})}
    >
      <Phone /> {children ?? <span dir="ltr">{number}</span>}
    </Button>
  )
}
