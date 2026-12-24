// The phone for any page: plain HTML, Angular, Vue, a Material UI app. One
// module with React, the components and their styles inside. It renders in a
// shadow root, so its styles and the page's never touch.
import { createRoot, type Root } from "react-dom/client"
import { VoipPhoneProvider, type VoipPhoneProviderProps } from "@voipappz/phone"

import { Phone } from "@/components/voipappz/phone"
import { PhoneDiagnostics } from "@/components/voipappz/phone-diagnostics"
import css from "../example/shadcn.css?inline"

export type MountPhoneOptions = Omit<VoipPhoneProviderProps, "children"> & {
  /** "dark" shows the dark panel. Defaults to "light". */
  theme?: "light" | "dark"
  /** Show the diagnostics panel under the phone. */
  diagnostics?: boolean
  /** For a page whose Content Security Policy allows styles by nonce: put it on the embed's two style elements. */
  styleNonce?: string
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
  { getPhoneToken, autoConnect = false, theme = "light", diagnostics = false, styleNonce, ...props }: MountPhoneOptions,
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

  const root: Root = createRoot(host)
  root.render(
    // The text is English and laid out left to right, whatever the page around it is.
    <div
      lang="en"
      dir="ltr"
      className={`${theme === "dark" ? "dark rounded-xl bg-background p-3 " : ""}grid gap-3 font-sans text-foreground`}
    >
      <VoipPhoneProvider {...props} autoConnect={autoConnect} getPhoneToken={getPhoneToken}>
        <Phone />
        {diagnostics && <PhoneDiagnostics />}
      </VoipPhoneProvider>
    </div>,
  )

  return {
    destroy() {
      if (!owned.isConnected) return
      root.unmount()
      owned.remove()
    },
  }
}
