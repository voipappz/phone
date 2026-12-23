import { useVoipPhone } from "@voipappz/phone"

import { cn } from "@/lib/utils"

const DND = "dnd"

/**
 * The agent-status picker. "Do not disturb" is the phone's own (it rejects incoming calls).
 * Every other status belongs to your app: pass `statuses` as { key: "Label" }, the current
 * `value`, and save the choice in `onChange`. Feed `value` from a live source to keep it current.
 */
export function PhonePresence({
  statuses = { available: "Available" },
  value,
  onChange,
  className,
}: {
  statuses?: Record<string, string>
  value?: string
  onChange?: (status: string) => void
  className?: string
}) {
  const { doNotDisturb, setDoNotDisturb } = useVoipPhone()
  const current = doNotDisturb ? DND : (value ?? Object.keys(statuses)[0])
  // Colour by intent, so a status your app adds later still reads sensibly.
  const tone = current === DND ? "bg-destructive" : current.startsWith("available") ? "bg-green-700" : "bg-amber-700"
  return (
    <select
      aria-label="Your status"
      value={current}
      onChange={(event) => {
        const next = event.target.value
        setDoNotDisturb(next === DND)
        if (next !== DND) onChange?.(next)
      }}
      className={cn(
        "h-6 max-w-full cursor-pointer rounded-md border-0 px-2 text-xs font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-ring",
        tone,
        className,
      )}
    >
      {Object.entries(statuses).map(([key, label]) => (
        <option key={key} value={key} className="bg-popover text-popover-foreground">
          {label}
        </option>
      ))}
      <option value={DND} className="bg-popover text-popover-foreground">
        Do not disturb
      </option>
    </select>
  )
}
