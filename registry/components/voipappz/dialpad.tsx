import * as React from "react"
import { useVoipPhone } from "@voipappz/phone"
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
  const place = () => {
    if (target && connected && !onCall) dial(target).catch(() => {})
  }

  // Not a <form>: inside a host app's form it would submit that form.
  return (
    <div className={cn("grid gap-3", className)}>
      <div className="flex gap-2">
        <Input
          aria-label="Number or extension"
          placeholder="Number or extension"
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter") return
            event.preventDefault()
            place()
          }}
          disabled={onCall}
          inputMode="tel"
          autoComplete="off"
          dir="ltr"
          className="h-11 text-center text-lg tabular-nums"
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
      <div className="grid grid-cols-3 gap-1" dir="ltr">
        {KEYS.map((key) => (
          <Button
            key={key}
            type="button"
            variant="ghost"
            className="h-12 text-xl font-normal tabular-nums"
            aria-label={KEY_NAMES[key] ?? key}
            disabled={onCall && !connectedCall}
            onClick={() => (onCall ? sendDtmf(key) : setNumber((value) => value + key))}
          >
            {key}
          </Button>
        ))}
      </div>
      {/* Green is the one fixed colour: a call button reads as one in any theme. */}
      {!onCall && (
        <Button
          type="button"
          aria-label="Call"
          disabled={!connected || !target}
          onClick={place}
          className="h-12 bg-green-600 text-white hover:bg-green-700 [&_svg]:size-5"
        >
          <Phone />
        </Button>
      )}
    </div>
  )
}
