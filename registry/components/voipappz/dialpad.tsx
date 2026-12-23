import * as React from "react"
import { useVoipPhone } from "@voipappz/phone/headless"
import { Delete, Phone } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"]
const KEY_NAMES: Record<string, string> = { "*": "Star", "#": "Hash" }

/** Number entry and Call. During a call the keys send keypad tones instead. */
export function Dialpad({ className }: { className?: string }) {
  const { connected, call, dial, sendDtmf } = useVoipPhone()
  const [number, setNumber] = React.useState("")
  const onCall = Boolean(call && call.state !== "ended")
  const connectedCall = call?.state === "active"
  const target = number.trim()

  return (
    <form
      className={cn("grid gap-3", className)}
      onSubmit={(event) => {
        event.preventDefault()
        if (target && connected && !onCall) dial(target).catch(() => {})
      }}
    >
      <div className="flex gap-2">
        <Input
          aria-label="Number or extension"
          placeholder="Number or extension"
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          disabled={onCall}
          inputMode="tel"
          autoComplete="off"
          dir="ltr"
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Delete last digit"
          disabled={onCall || !number}
          onClick={() => setNumber((value) => value.slice(0, -1))}
        >
          <Delete />
        </Button>
      </div>
      <div className="grid grid-cols-3 gap-2" dir="ltr">
        {KEYS.map((key) => (
          <Button
            key={key}
            type="button"
            variant="outline"
            className="h-11 text-base tabular-nums"
            aria-label={KEY_NAMES[key] ?? key}
            disabled={onCall && !connectedCall}
            onClick={() => (onCall ? sendDtmf(key) : setNumber((value) => value + key))}
          >
            {key}
          </Button>
        ))}
      </div>
      {!onCall && (
        <Button type="submit" disabled={!connected || !target}>
          <Phone /> Call
        </Button>
      )}
    </form>
  )
}
