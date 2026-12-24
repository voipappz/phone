// The phone for any page: plain HTML, Angular, Vue, a Material UI app. One
// module with React, the components and their styles inside. It renders in a
// shadow root, so its styles and the page's never touch.
import { useEffect } from "react"
import { createRoot, type Root } from "react-dom/client"
import { useVoipPhone, VoipPhoneProvider, type VoipPhone, type VoipPhoneProviderProps } from "@voipappz/phone"

import { Phone } from "@/components/voipappz/phone"
import css from "../example/shadcn.css?inline"

export type MountPhoneOptions = Omit<VoipPhoneProviderProps, "children"> & {
  /** "dark" shows the dark panel. Defaults to "light". */
  theme?: "light" | "dark"
  /** The Diagnostics button in the phone header. Default true; false removes it. */
  diagnostics?: boolean
  /**
   * No card of its own: no border, rounding or background, and the full width of your container.
   * For a host panel or drawer that already frames the phone. Give that panel the theme's colour.
   */
  flush?: boolean
  /** For a page whose Content Security Policy allows styles by nonce: put it on the embed's two style elements. */
  styleNonce?: string
}

// Hands each new phone state to the page around the embed.
function Report({ onChange }: { onChange: (phone: VoipPhone) => void }) {
  const phone = useVoipPhone()
  useEffect(() => onChange(phone), [phone, onChange])
  return null
}

// The embed's own element inside your container. An attribute, not a WeakMap,
// so a second copy of this module sees the first one's phone too.
const OWNED = "data-voipappz-phone"

// Tailwind registers some variables with @property, which browsers ignore
// inside a shadow root. Registering them once on the document covers every root.
function registerProperties(nonce?: string) {
  if (document.querySelector("style[data-voipappz-phone-properties]")) return
  const style = document.createElement("style")
  style.setAttribute("data-voipappz-phone-properties", "")
  if (nonce) style.nonce = nonce
  style.textContent = (css.match(/@property\s+--[\w-]+\s*\{[^}]*\}/g) ?? []).join("\n")
  document.head.append(style)
}

export function mountPhone(
  container: Element,
  { getPhoneToken, autoConnect = false, theme = "light", diagnostics = true, flush = false, styleNonce, ...props }: MountPhoneOptions,
) {
  // Every check comes before the first change to the page.
  if (container?.nodeType !== 1) throw new TypeError("mountPhone needs a container element")
  if (typeof getPhoneToken !== "function") throw new TypeError("mountPhone needs a getPhoneToken function")
  // The engine plays audio and listens in this window's document: a container from another frame would split the phone in two.
  if (container.ownerDocument !== document) throw new Error("Call mountPhone from inside the frame that holds the container")
  if (container.querySelector(`:scope > [${OWNED}]`)) throw new Error("A phone is already mounted in this element")

  registerProperties(styleNonce)
  // The phone lives in its own child element, so whatever the container already holds is left alone.
  const owned = document.createElement("div")
  owned.setAttribute(OWNED, "")
  const shadow = owned.attachShadow({ mode: "open" })
  const style = document.createElement("style")
  if (styleNonce) style.nonce = styleNonce
  style.textContent = css
  const host = document.createElement("div")
  shadow.append(style, host)
  container.append(owned)

  // What the host app reads: the same object useVoipPhone() returns inside the embed.
  let current: VoipPhone | null = null
  const listeners = new Set<(phone: VoipPhone) => void>()
  const report = (phone: VoipPhone) => {
    current = phone
    listeners.forEach((listener) => listener(phone))
  }

  const root: Root = createRoot(host)
  root.render(
    // The text is English and laid out left to right, whatever the page around it is.
    <div
      lang="en"
      dir="ltr"
      className={`${theme === "dark" ? (flush ? "dark " : "dark rounded-xl bg-background p-3 ") : ""}grid gap-3 font-sans text-foreground`}
    >
      <VoipPhoneProvider {...props} autoConnect={autoConnect} getPhoneToken={getPhoneToken}>
        <Report onChange={report} />
        <Phone noDiagnostics={!diagnostics} className={flush ? "max-w-none rounded-none border-0 bg-transparent" : undefined} />
      </VoipPhoneProvider>
    </div>,
  )

  let destroyed = false
  return {
    /** The phone's state and actions (dial, hangup, signIn...), or null until its first render. */
    getPhone: () => current,
    /** Calls `listener` with each new phone state. Returns a function that stops it. */
    subscribe(listener: (phone: VoipPhone) => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      listeners.clear()
      current = null
      root.unmount()
      owned.remove()
    },
  }
}
