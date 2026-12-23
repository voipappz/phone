// The phone as separate shadcn components, the way a CRM would use them: one
// provider, the phone panel, and call buttons next to records.
import { StrictMode, useState } from "react"
import { createRoot } from "react-dom/client"
import { VoipPhoneProvider } from "@voipappz/phone/headless"

import "./shadcn.css"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CallButton } from "@/components/voipappz/call-button"
import { Phone } from "@/components/voipappz/phone"
import { loginPhoneToken } from "./login-phone-token.js"

type Creds = { origin: string; email: string; password: string }

const INSTALL = "npx shadcn@latest add https://voipappz.github.io/phone/r/phone.json"
const CONTACTS = [ // Replace with numbers from your CRM.
  { name: "Dana Levi", company: "Sales", number: "100" },
  { name: "Omar Haddad", company: "Support", number: "200" },
]

function SignIn({ onSubmit }: { onSubmit: (creds: Creds) => void }) {
  const field = "grid gap-1.5 text-sm font-medium"
  return (
    <form
      className="grid max-w-sm gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit(Object.fromEntries(new FormData(event.currentTarget)) as Creds)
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
      <p className="text-sm text-muted-foreground">
        Demo only. In your app the phone token comes from your own backend.
      </p>
    </form>
  )
}

function Demo() {
  const [creds, setCreds] = useState<Creds | null>(null)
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
            Material UI widget example
          </a>
        </p>
      </header>

      {creds ? (
        <VoipPhoneProvider getPhoneToken={() => loginPhoneToken(creds)}>
          <div className="grid items-start gap-8 md:grid-cols-[1fr_24rem]">
            <section aria-labelledby="contacts" className="grid gap-3">
              <h2 id="contacts" className="text-lg font-medium">
                Contacts
              </h2>
              <ul className="divide-y rounded-lg border">
                {CONTACTS.map((contact) => (
                  <li key={contact.number} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{contact.name}</p>
                      <p className="text-sm text-muted-foreground">{contact.company}</p>
                    </div>
                    <CallButton number={contact.number} aria-label={`Call ${contact.name} on ${contact.number}`} />
                  </li>
                ))}
              </ul>
              <Button variant="ghost" className="justify-self-start" onClick={() => setCreds(null)}>
                Change user
              </Button>
            </section>
            <Phone />
          </div>
        </VoipPhoneProvider>
      ) : (
        <SignIn onSubmit={setCreds} />
      )}
    </main>
  )
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Demo />
  </StrictMode>,
)
