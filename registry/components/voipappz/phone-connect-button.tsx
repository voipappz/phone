import * as React from "react"
import { useVoipPhone } from "@voipappz/phone/headless"
import { LoaderCircle, LogIn, LogOut } from "lucide-react"

import { Button } from "@/components/ui/button"

/** Signs the phone in or out. Errors show through PhoneError. */
export function PhoneConnectButton(props: Omit<React.ComponentProps<typeof Button>, "onClick" | "children" | "type">) {
  const { status, signIn, signOut } = useVoipPhone()
  // The status stays "idle" while the token is fetched, so track the request here.
  const [signingIn, setSigningIn] = React.useState(false)
  const spinner = <LoaderCircle className="animate-spin motion-reduce:animate-none" />

  if (status === "idle" || status === "failed") {
    return (
      <Button
        {...props}
        type="button"
        disabled={props.disabled || signingIn}
        onClick={() => {
          setSigningIn(true)
          signIn()
            .catch(() => {})
            .finally(() => setSigningIn(false))
        }}
      >
        {signingIn ? spinner : <LogIn />} Sign in
      </Button>
    )
  }
  return (
    <Button variant="outline" {...props} type="button" onClick={() => signOut().catch(() => {})}>
      {status === "connecting" ? spinner : <LogOut />} Sign out
    </Button>
  )
}
