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
}

const mounts = new WeakMap<Element, Root>()

// Tailwind registers some variables with @property, which browsers ignore
// inside a shadow root. Registering them once on the document covers every root.
function registerProperties() {
  if (document.querySelector("style[data-voipappz-phone]")) return
  const style = document.createElement("style")
  style.dataset.voipappzPhone = ""
  style.textContent = (css.match(/@property\s+--[\w-]+\s*\{[^}]*\}/g) ?? []).join("\n")
  document.head.append(style)
}

export function mountPhone(
  container: Element,
  { getPhoneToken, autoConnect = false, theme = "light", diagnostics = false, ...props }: MountPhoneOptions,
) {
  if (container?.nodeType !== 1) throw new TypeError("mountPhone needs a container element")
  if (typeof getPhoneToken !== "function") throw new TypeError("mountPhone needs a getPhoneToken function")
  if (mounts.has(container)) throw new Error("A phone is already mounted in this element")

  registerProperties()
  const shadow = container.shadowRoot ?? container.attachShadow({ mode: "open" })
  const style = document.createElement("style")
  style.textContent = css
  const host = document.createElement("div")
  shadow.replaceChildren(style, host)

  const root = createRoot(host)
  mounts.set(container, root)
  root.render(
    <div className={`${theme === "dark" ? "dark rounded-xl bg-background p-3 " : ""}grid gap-3 font-sans text-foreground`}>
      <VoipPhoneProvider {...props} autoConnect={autoConnect} getPhoneToken={getPhoneToken}>
        <Phone />
        {diagnostics && <PhoneDiagnostics />}
      </VoipPhoneProvider>
    </div>,
  )

  return {
    destroy() {
      if (mounts.get(container) !== root) return
      root.unmount()
      mounts.delete(container)
      shadow.replaceChildren()
    },
  }
}
