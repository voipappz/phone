// The phone the way a CRM would use it: one provider, the phone panel, call
// buttons next to records, and call events feeding the page.
import { StrictMode, useEffect, useRef, useState } from "react"
import type { ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { VoipPhoneProvider, useVoipCable, useVoipPhone, type PhoneCall, type VoipCableOptions } from "@voipappz/phone"

import "./shadcn.css"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CallButton } from "@/components/voipappz/call-button"
import { Phone } from "@/components/voipappz/phone"
import { PhoneCalls, type RecentCall } from "@/components/voipappz/phone-calls"
import { PhonePresence } from "@/components/voipappz/phone-presence"
import { PhoneDiagnostics } from "@/components/voipappz/phone-diagnostics"
import { fetchPhoneToken } from "./get-phone-token.js"
import { invitePhoneToken, loginPhoneToken } from "./login-phone-token.js"

type GetPhoneToken = () => unknown
type Mode = "login" | "code" | "manual" | "backend"

const INSTALL = "npx shadcn@latest add https://voipappz.github.io/phone/r/phone.json"
const CONTACTS = [ // Replace with numbers from your CRM.
  { name: "Dana Levi", team: "Sales", number: "100" },
  { name: "Omar Haddad", team: "Support", number: "200" },
]
// A static deployment (GitHub Pages, Vercel) has no /api/phone-token route.
const MODES: [Mode, string][] = [
  ["login", "User login"],
  ["code", "QR or sign-in code"],
  ["manual", "Manual token"],
  ...(import.meta.env.DEV ? ([["backend", "Local backend"]] as [Mode, string][]) : []),
]
const sipOptions = {
  registerExpires: 300,
  // wssUrl: 'wss://sip.example.com:8443', // Fallback if the token omits it.
  // iceServers: [{ urls: ['stun:stun.example.com:3478'] }],
}
const field = "grid gap-1.5 text-sm font-medium"

function LoginForm({ onSource, onCable }: { onSource: (get: GetPhoneToken) => void; onCable: (cable: VoipCableOptions) => void }) {
  return (
    <form
      className="grid max-w-sm gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const creds = Object.fromEntries(new FormData(event.currentTarget)) as Record<"origin" | "email" | "password", string>
        // The password is sent once and not kept; the session it buys renews the phone token and opens the cable.
        const onSession = (session: { token: string; user?: { uuid?: string } }) =>
          onCable({ origin: creds.origin, token: session.token, userUuid: session.user?.uuid })
        onSource(loginPhoneToken({ ...creds, onSession }))
      }}
    >
      <label className={field}>
        VoipAppz server
        <Input required name="origin" type="url" defaultValue="https://switch.voipappz.io" />
      </label>
      <label className={field}>
        Username
        <Input required name="email" autoComplete="username" spellCheck={false} />
      </label>
      <label className={field}>
        Password
        <Input required name="password" type="password" autoComplete="current-password" />
      </label>
      <Button type="submit" className="justify-self-start">
        Use this user
      </Button>
      <p className="text-sm text-muted-foreground">Demo only. In your app the phone token comes from your own backend.</p>
    </form>
  )
}

function CodeForm({ onSource, onCable }: { onSource: (get: GetPhoneToken) => void; onCable: (cable: VoipCableOptions) => void }) {
  return (
    <form
      className="grid max-w-sm gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const { origin, code } = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>
        // The same session also opens the cable, for live call events.
        const onSession = (session: { token: string; user?: { uuid?: string } }) =>
          onCable({ origin, token: session.token, userUuid: session.user?.uuid })
        onSource(invitePhoneToken({ origin, code, onSession }))
      }}
    >
      <label className={field}>
        VoipAppz server
        <Input required name="origin" type="url" defaultValue="https://switch.voipappz.io" />
      </label>
      <label className={field}>
        Sign-in code or QR link
        <Input required name="code" type="password" autoComplete="off" spellCheck={false} />
      </label>
      <Button type="submit" className="justify-self-start">
        Use this code
      </Button>
      <p className="text-sm text-muted-foreground">
        An admin issues the code in the VoipAppz console under Users, Sign-in QR. It works once and lasts ten minutes.
        Type the code, or paste the link the QR opens.
      </p>
    </form>
  )
}

function ManualForm({ onSource }: { onSource: (get: GetPhoneToken) => void }) {
  return (
    <form
      className="grid max-w-sm gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        const source = String(new FormData(event.currentTarget).get("source")).trim()
        const isEndpoint = /^https?:\/\//.test(source) || source.startsWith("/")
        onSource(() => (isEndpoint ? fetchPhoneToken(source) : source))
      }}
    >
      <label className={field}>
        Phone token or endpoint URL
        <Input required name="source" type="password" autoComplete="off" spellCheck={false} />
      </label>
      <Button type="submit" className="justify-self-start">
        Use token source
      </Button>
    </form>
  )
}

// Signing out must not leave a login the next person at this tab could reuse.
function ForgetOnSignOut({ onSignedOut }: { onSignedOut?: () => void }) {
  const { account } = useVoipPhone()
  const wasSignedIn = useRef(false)
  useEffect(() => {
    if (wasSignedIn.current && !account) onSignedOut?.()
    wasSignedIn.current = Boolean(account)
  }, [account, onSignedOut])
  return null
}

function Crm({ getPhoneToken, footer, onSignedOut, cable }: { getPhoneToken: GetPhoneToken; footer: ReactNode; onSignedOut?: () => void; cable?: VoipCableOptions | null }) {
  const [events, setEvents] = useState<string[]>([])
  const log = (text: string) => setEvents((list) => [`${new Date().toLocaleTimeString()} ${text}`, ...list])
  // A CRM would load these from its API or a live feed; here they come from this page's own calls.
  const [recent, setRecent] = useState<RecentCall[]>([])
  const [agentStatus, setAgentStatus] = useState("available")
  // Live events from the VoipAppz node, when the sign-in left a session to open the cable with.
  const live = useVoipCable({
    ...cable,
    onNotification: (event) => {
      if (event.kind === "call") log(`Cable: call ${event.event}`)
      else if (event.kind === "tab") log(`Cable: screen pop ${event.url}`) // a CRM would open this record
    },
  })
  return (
    <VoipPhoneProvider
      getPhoneToken={getPhoneToken as () => string}
      options={sipOptions}
      autoConnect={false}
      onIncomingCall={(call: PhoneCall) => log(`Incoming call from ${call.remote}`)}
      onCallEnded={(call: PhoneCall) => {
        log(`Call ended: ${call.direction} ${call.remote}`)
        const name = CONTACTS.find((contact) => contact.number === call.remote)?.name
        setRecent((list) => [{ id: call.id, direction: call.direction, remote: call.remote, name, time: new Date().toLocaleTimeString() }, ...list])
      }}
      onError={(error: Error) => log(`Error: ${error.message}`)}
    >
      <ForgetOnSignOut onSignedOut={onSignedOut} />
      <div className="grid items-start gap-8 md:grid-cols-[1fr_24rem]">
        <div className="grid gap-8">
          <section aria-labelledby="contacts" className="grid gap-3">
            <h2 id="contacts" className="text-lg font-medium">
              Contacts
            </h2>
            <ul className="divide-y rounded-lg border">
              {CONTACTS.map((contact) => (
                <li key={contact.number} className="flex items-center justify-between gap-3 p-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{contact.name}</p>
                    <p className="text-sm text-muted-foreground">{contact.team}</p>
                  </div>
                  <CallButton number={contact.number} aria-label={`Call ${contact.name} on ${contact.number}`} />
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="events" className="grid gap-3">
            <h2 id="events" className="text-lg font-medium">
              Call events
            </h2>
            {live.status !== "off" && (
              <p role="status" className="text-sm text-muted-foreground">
                Live events (cable): {live.status}
              </p>
            )}
            {events.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Incoming calls, ended calls and sign-in errors appear here. A CRM would open the caller&apos;s record.
              </p>
            ) : (
              <ul aria-label="Call events" className="grid gap-1 text-sm tabular-nums">
                {events.map((text, index) => (
                  <li key={events.length - index}>{text}</li>
                ))}
              </ul>
            )}
          </section>
          {footer}
        </div>
        <div className="grid gap-3">
          {/* "dark" shows the panel in your dark theme, like the VoipAppz console phone. */}
          <Phone
            className="dark"
            presence={
              <PhonePresence
                statuses={{ available: "Available", on_break: "On break" }}
                value={agentStatus}
                onChange={setAgentStatus}
              />
            }
            calls={<PhoneCalls calls={recent} />}
          />
          <PhoneDiagnostics />
        </div>
      </div>
    </VoipPhoneProvider>
  )
}

function Example() {
  const [mode, setMode] = useState<Mode>(import.meta.env.DEV ? "backend" : "login")
  // A function in state: store it wrapped so React does not call it as an updater.
  const [source, setSource] = useState<{ get: GetPhoneToken } | null>(null)
  const [cable, setCable] = useState<VoipCableOptions | null>(null)
  const getPhoneToken = mode === "backend" ? () => fetchPhoneToken() : source?.get
  const forget = () => {
    setSource(null)
    setCable(null)
  }

  return (
    <main className="mx-auto grid max-w-4xl gap-8 px-4 py-10">
      <header className="grid gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">VoipAppz phone, as shadcn components</h1>
        <p className="max-w-[65ch] text-muted-foreground">
          Separate pieces you copy into your app and edit: a dialpad, call controls, an incoming-call panel, a
          click-to-call button. They take your theme because they are built from your own shadcn primitives.
        </p>
        <pre className="overflow-x-auto rounded-lg border bg-muted px-3 py-2 text-sm">
          <code>{INSTALL}</code>
        </pre>
        <p className="text-sm">
          <a className="underline underline-offset-4" href="./">
            Instructions, examples and help
          </a>
          {" · "}
          <a className="underline underline-offset-4" href="./llms.txt">
            Instructions for LLMs
          </a>
        </p>
      </header>

      <div role="group" aria-label="Phone token source" className="flex flex-wrap gap-2">
        {MODES.map(([key, label]) => (
          <Button
            key={key}
            variant={mode === key ? "default" : "outline"}
            aria-pressed={mode === key}
            onClick={() => {
              setMode(key)
              forget()
            }}
          >
            {label}
          </Button>
        ))}
      </div>

      {getPhoneToken ? (
        <Crm
          key={mode}
          getPhoneToken={getPhoneToken}
          onSignedOut={mode === "backend" ? undefined : forget}
          cable={cable}
          footer={
            mode !== "backend" && (
              <Button variant="ghost" className="justify-self-start" onClick={forget}>
                Change token source
              </Button>
            )
          }
        />
      ) : mode === "login" ? (
        <LoginForm onSource={(get) => setSource({ get })} onCable={setCable} />
      ) : mode === "code" ? (
        <CodeForm onSource={(get) => setSource({ get })} onCable={setCable} />
      ) : (
        <ManualForm onSource={(get) => setSource({ get })} />
      )}
    </main>
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Example />
  </StrictMode>,
)
