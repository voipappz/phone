// The phone as a page for an <iframe>: the user signs in here, so the page around it never sees the password.
// The embedding page names itself in ?origin=; only that site may send commands and receive call events.
import { StrictMode, useEffect, useRef, useState } from "react"
import { createRoot } from "react-dom/client"
import { VoipPhoneProvider, useVoipCable, useVoipPhone, type VoipCableOptions } from "@voipappz/phone"

import "./shadcn.css"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Phone } from "@/components/voipappz/phone"
import { loginPhoneToken } from "./login-phone-token.js"

const params = new URLSearchParams(location.search)
const SERVER = params.get("server") || "https://switch.voipappz.io"
// The password typed here goes to SERVER, so a link must not be able to point it anywhere else.
// Hosting this page for another VoipAppz server? Add its host here and in frame.html's connect-src.
const serverHost = URL.parse(SERVER)?.protocol === "https:" ? new URL(SERVER).hostname : ""
const TRUSTED_SERVER = serverHost === "voipappz.io" || serverHost.endsWith(".voipappz.io")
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

// A page that already knows its user can supply the phone token itself (`voipappz-sign-in`), so the user
// does not sign in again here. The frame asks for a token each time the phone needs one, renewals included.
type TokenSource = (() => Promise<string>) & { signOut?: () => void }
const waiting = new Map<string, { resolve: (token: string) => void; reject: (error: Error) => void }>()
const hostToken: TokenSource = () =>
  new Promise<string>((resolve, reject) => {
    const id = crypto.randomUUID()
    const timer = setTimeout(() => {
      waiting.delete(id)
      reject(new Error("The page around this phone did not supply a phone token"))
    }, 15000)
    const settle = <T,>(done: (value: T) => void) => (value: T) => {
      clearTimeout(timer)
      waiting.delete(id)
      done(value)
    }
    waiting.set(id, { resolve: settle(resolve), reject: settle(reject) })
    post({ type: "voipappz-token-request", id })
  })

function Bridge({ onSignedOut, signedIn, cable }: { onSignedOut: () => void; signedIn: { current: boolean }; cable: VoipCableOptions | null }) {
  const phone = useVoipPhone()
  const latest = useRef(phone)
  latest.current = phone
  const { status, connected, call, account, lastError } = phone
  // Live events from the VoipAppz server (calls on any of the user's devices, screen pops), passed to the embedding page.
  const live = useVoipCable({ ...cable, onNotification: (event) => post({ type: "voipappz-event", event }) })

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

  // `error` is the phone's own message (for example a refused registration), so the host page can show why it is not ready.
  useEffect(
    () => post({ type: "voipappz-status", status, ready: connected, cable: live.status, error: lastError }),
    [status, connected, live.status, lastError],
  )
  useEffect(() => {
    if (!call) return
    const { id, direction, remote, state, failureReason } = call
    post({ type: "voipappz-call", call: { id, direction, remote, state, failureReason } })
  }, [call?.id, call?.state, call?.failureReason]) // eslint-disable-line react-hooks/exhaustive-deps

  // Signing out must lead back to the form, not to a stored password.
  const wasSignedIn = useRef(false)
  useEffect(() => {
    if (wasSignedIn.current && !account) onSignedOut()
    wasSignedIn.current = signedIn.current = Boolean(account)
  }, [account, onSignedOut, signedIn])
  return null
}

function Frame() {
  const [getPhoneToken, setGetPhoneToken] = useState<TokenSource | null>(null)
  const [username, setUsername] = useState("")
  const [error, setError] = useState("")
  const [hint, setHint] = useState(false)
  const [cable, setCable] = useState<VoipCableOptions | null>(null)
  const signedIn = useRef(false)
  const field = "grid gap-1.5 text-sm font-medium"
  const host = serverHost
  const signOut = () => {
    void getPhoneToken?.signOut?.()
    setGetPhoneToken(null)
    setCable(null)
    post({ type: "voipappz-status", status: "idle", ready: false, cable: "off" })
  }
  const hasSource = useRef(false)
  hasSource.current = Boolean(getPhoneToken)
  const latestSignOut = useRef(signOut)
  latestSignOut.current = signOut

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!HOST || event.origin !== HOST || event.source !== window.parent) return
      const { type, id, token, error: refusal } = (event.data ?? {}) as Record<string, unknown>
      // Not while a phone is signed in: replacing its token source would drop a live call.
      if (type === "voipappz-sign-in" && TRUSTED_SERVER && !hasSource.current) {
        setError("")
        setGetPhoneToken(() => hostToken)
      }
      if (type === "voipappz-sign-out") latestSignOut.current()
      const request = type === "voipappz-token" && typeof id === "string" ? waiting.get(id) : undefined
      if (request) {
        if (typeof token === "string" && token) request.resolve(token)
        else request.reject(new Error(typeof refusal === "string" && refusal ? refusal : "The page around this phone supplied no phone token"))
      }
    }
    window.addEventListener("message", onMessage)
    // Tells the embedding page the frame is listening, so it can send `voipappz-sign-in`.
    post({ type: "voipappz-status", status: "idle", ready: false, cable: "off" })
    return () => window.removeEventListener("message", onMessage)
  }, [])

  // The embedding page fits the frame to the phone, so a short sign-in form is not a tall empty box.
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    const element = main.current
    if (!element) return
    const observer = new ResizeObserver(() => post({ type: "voipappz-size", height: element.offsetHeight }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <main ref={main} className="grid content-start gap-3 p-3">
      {!TRUSTED_SERVER ? (
        <p role="alert" className="text-sm">
          This phone signs in to VoipAppz servers only. The server in this link is not one of them.
        </p>
      ) : getPhoneToken ? (
        <VoipPhoneProvider
          getPhoneToken={getPhoneToken as unknown as () => string}
          // A refused sign-in goes back to the form with the reason: retrying the same password cannot work.
          // Only before the phone has signed in: a later error must never take a live phone away.
          onError={(failure) => {
            if (signedIn.current) return
            const status = (failure as { status?: number }).status
            setHint(status === 401 || status === 403)
            setError(failure.message)
            setGetPhoneToken(null)
            setCable(null)
            post({ type: "voipappz-status", status: "idle", ready: false, cable: "off", error: failure.message })
          }}
        >
          <Phone />
          <Bridge signedIn={signedIn} onSignedOut={signOut} cable={cable} />
        </VoipPhoneProvider>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            // The password is sent once and not kept; the session it buys renews the phone token.
            const { email, password } = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
            setUsername(email)
            setError("")
            const onSession = (session: { token: string; user?: { uuid?: string } }) =>
              setCable({ origin: SERVER, token: session.token, userUuid: session.user?.uuid })
            const getToken = loginPhoneToken({ origin: SERVER, email, password, onSession })
            setGetPhoneToken(() => getToken)
          }}
        >
          <h1 className="text-base font-semibold">Sign in to the phone</h1>
          {error && (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm">
              {error}.
              {hint && (
                <>
                  {" "}
                  Use your full username, such as <span dir="ltr">1001@{host}</span>.
                </>
              )}
            </p>
          )}
          <label className={field}>
            Username
            <Input
              required
              name="email"
              autoComplete="username"
              spellCheck={false}
              dir="ltr"
              defaultValue={username}
              placeholder={`1001@${host}`}
            />
          </label>
          <label className={field}>
            Password
            <Input required name="password" type="password" autoComplete="current-password" />
          </label>
          <Button type="submit">Sign in</Button>
          <p className="text-xs text-muted-foreground">
            Signs in to <span dir="ltr">{host}</span>. The page around this phone never sees your password, and the
            password is not kept after sign-in.
            {HOST && HOST !== "null" && (
              <>
                {" "}
                <span dir="ltr">{new URL(HOST).host}</span> can start and end calls on this phone and sees your calls.
              </>
            )}
          </p>
        </form>
      )}
    </main>
  )
}

// The theme sits on the document so the whole frame is one surface, whatever its height.
if (DARK) document.documentElement.classList.add("dark")

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Frame />
  </StrictMode>,
)
