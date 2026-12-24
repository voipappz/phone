// The phone as a page for an <iframe>: the user signs in here, so the page around it never sees the password.
// The embedding page names itself in ?origin=; only that site may send commands and receive call events.
import { StrictMode, useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { VoipPhoneProvider, useVoipPhone } from "@voipappz/phone"

import "./shadcn.css"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Phone } from "@/components/voipappz/phone"
import { loginPhoneToken } from "./login-phone-token.js"

const params = new URLSearchParams(location.search)
const SERVER = params.get("server") || "https://switch.voipappz.io"
const DARK = params.get("theme") !== "light"
let HOST: string | null = null
try {
  HOST = new URL(params.get("origin") ?? "").origin
} catch {
  // No valid origin: the phone works, without messages.
}
const post = (message: object) => {
  if (HOST && HOST !== "null" && window.parent !== window) window.parent.postMessage(message, HOST)
}

function Bridge({ onChangeUser }: { onChangeUser: () => void }) {
  const phone = useVoipPhone()
  const latest = useRef(phone)
  latest.current = phone
  const { status, connected, call, account } = phone

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!HOST || event.origin !== HOST || event.source !== window.parent) return
      const { type, number } = (event.data ?? {}) as { type?: string; number?: unknown }
      const run = (action: Promise<void>) => void action.catch(() => {})
      if (type === "voipappz-dial" && typeof number === "string") run(latest.current.dial(number))
      if (type === "voipappz-answer") run(latest.current.answer())
      if (type === "voipappz-hangup") run(latest.current.hangup())
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

  useEffect(() => post({ type: "voipappz-status", status, ready: connected }), [status, connected])
  useEffect(() => {
    if (!call) return
    const { id, direction, remote, state, failureReason } = call
    post({ type: "voipappz-call", call: { id, direction, remote, state, failureReason } })
  }, [call?.id, call?.state, call?.failureReason]) // eslint-disable-line react-hooks/exhaustive-deps

  // Signing out, or a refused sign-in, must lead back to the form, not to a stored password.
  const wasSignedIn = useRef(false)
  useEffect(() => {
    if (wasSignedIn.current && !account) onChangeUser()
    wasSignedIn.current = Boolean(account)
  }, [account, onChangeUser])

  return account ? null : (
    <Button type="button" variant="ghost" size="sm" onClick={onChangeUser}>
      Use another user
    </Button>
  )
}

function Frame() {
  const [getPhoneToken, setGetPhoneToken] = useState<(() => unknown) | null>(null)
  const field = "grid gap-1.5 text-sm font-medium"
  return (
    <main className={`${DARK ? "dark " : ""}grid min-h-screen content-start gap-3 bg-background p-3 text-foreground`}>
      {getPhoneToken ? (
        <VoipPhoneProvider getPhoneToken={getPhoneToken as () => string}>
          <Phone />
          <Bridge onChangeUser={() => setGetPhoneToken(null)} />
        </VoipPhoneProvider>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            // The password stays in this frame's memory, for token renewal, until sign-out.
            const { email, password } = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
            setGetPhoneToken(() => () => loginPhoneToken({ origin: SERVER, email, password }))
          }}
        >
          <h1 className="text-base font-semibold">Sign in to the phone</h1>
          <label className={field}>
            Username
            <Input required name="email" autoComplete="username" spellCheck={false} />
          </label>
          <label className={field}>
            Password
            <Input required name="password" type="password" autoComplete="current-password" />
          </label>
          <Button type="submit">Sign in</Button>
          <p className="text-xs text-muted-foreground">{new URL(SERVER).host}</p>
        </form>
      )}
    </main>
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Frame />
  </StrictMode>,
)
