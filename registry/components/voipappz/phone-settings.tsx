import { useVoipPhone } from "@voipappz/phone"

import { cn } from "@/lib/utils"
import { PhoneConnectButton } from "./phone-connect-button"

/** Who the phone is signed in as, when the sign-in renews, do not disturb, and sign in or out. */
export function PhoneSettings({ className }: { className?: string }) {
  const { account, doNotDisturb, setDoNotDisturb } = useVoipPhone()
  const rows: [string, string][] = account
    ? [
        ["Name", account.displayName || "—"],
        ["Extension", account.username],
        ["Sign-in renews", new Date(account.tokenExp * 1000).toLocaleString()],
      ]
    : []
  return (
    <section aria-label="Settings" className={cn("grid gap-3 text-sm", className)}>
      {rows.length > 0 && (
        <dl className="grid gap-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="break-all" dir="auto">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={doNotDisturb}
          onChange={(event) => setDoNotDisturb(event.target.checked)}
        />
        Do not disturb
      </label>
      <PhoneConnectButton variant="outline" />
    </section>
  )
}
