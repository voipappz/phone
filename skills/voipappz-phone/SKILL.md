---
name: voipappz-phone
description: Add the VoipAppz browser phone (@voipappz/phone, a WebRTC softphone) to a React web app - the backend phone-token route, the shadcn/ui phone components (Phone, CallButton, IncomingCall, Dialpad and others) installed with the shadcn CLI, VoipPhoneProvider, click to call and call events with useVoipPhone. Use when someone wants to embed a VoipAppz phone or softphone, make or receive VoipAppz calls in the browser, mentions @voipappz/phone, VoipPhoneProvider, useVoipPhone, the voipappz shadcn registry or a phone token, or is debugging VoipAppz SIP registration or call audio in a web app.
---

# VoipAppz browser phone

A WebRTC softphone for web apps. The engine is the `@voipappz/phone` package (a provider and a hook, for React 19). The interface is a set of shadcn/ui components that the shadcn CLI copies into a React host app; any other page uses a standalone embed of the same phone. The phone registers to the VoipAppz SIP gateway with a short-lived phone token that the host app's backend supplies.

Full guide for humans: https://github.com/voipappz/phone
Working example you can try: https://voipappz.github.io/phone/

## Start here

Inspect the host app's auth, backend routes and frontend conventions first, and follow them. You cannot create VoipAppz devices or API tokens: ask the user for the API origin, a server-side API token, and how a signed-in user maps to a device UUID. Put the credentials in the server environment, with placeholders in code and docs.

If the user only wants a working phone on a page and is fine with signing in to VoipAppz inside it, use the iframe (step 3d): one tag, no backend work. Otherwise check for a `components.json` in the host app. If it has one, it uses shadcn/ui: install the components (step 3a). If it is another React app and wants its own controls, build them on the hook (step 3b). For anything else (plain HTML, Angular, Vue, or a React app that just wants a ready phone), use the standalone embed (step 3c). There is no Material UI widget.

## Rules

- VoipAppz API credentials stay on the server. The browser only ever receives the phone token.
- A phone token contains readable SIP credentials. Never log it, put it in a URL, or store it in localStorage, sessionStorage or cookies.
- Resolve the device from the signed-in user's session on the server. Never take a device UUID from the browser.
- Serve the app over HTTPS (localhost is fine for development). The SIP WebSocket must be `wss://`.
- Mount one `VoipPhoneProvider`, in the signed-in app shell, and unmount it when the user signs out.
- Do not build your own SIP or token-refresh logic; the provider does both.

## 1. Backend: phone-token route

Add an authenticated, same-origin `GET /api/phone-token`:

1. Read the signed-in user from the app session. Reject with 401/403 otherwise.
2. Look up that user's VoipAppz device UUID.
3. Call `GET {VOIPAPPZ_API_ORIGIN}/api/devices/{deviceUuid}/phone` with `Authorization: Bearer {server-side API token}`.
4. Return `{ "token": "..." }` with `Cache-Control: no-store`. Fetch a fresh token on every request.

The phone calls this route on sign-in and again before the token expires.

## 2. Provider

```tsx
import { VoipPhoneProvider } from "@voipappz/phone"

async function getPhoneToken() {
  const response = await fetch("/api/phone-token", { cache: "no-store", redirect: "error" })
  if (!response.ok) throw Object.assign(new Error("Could not sign in to the phone"), { status: response.status })
  return response.json()
}

<VoipPhoneProvider getPhoneToken={getPhoneToken}>{/* signed-in app */}</VoipPhoneProvider>
```

Props:

- `getPhoneToken` (required): returns the route's JSON or the token string; throws an error with a `status` on failure
- `autoConnect`: sign in on mount. Default `true`
- `alerts`: `false` disables ringtone, ringback and browser notifications
- `options`: `{ wssUrl, iceServers, registerExpires, reconnectMax, reconnectDelayMs, logLevel, autoAnswer }`. The token normally supplies the SIP endpoint; `wssUrl` is a fallback. `autoAnswer` defaults to `false`
- `onIncomingCall(call)`, `onCallEnded(call)`: `call` is `{ id, direction: 'inbound' | 'outbound', remote, state }`
- `onError(error)`: token fetch and parse errors

## 3a. shadcn/ui app: install the components

```sh
npx shadcn@latest add https://voipappz.github.io/phone/r/phone.json
```

This copies the components into `components/voipappz/` and installs `@voipappz/phone` from GitHub. Replace `phone` with another name to add one piece.

| Component | Name to add | Use |
| --- | --- | --- |
| `Phone` | `phone` | The whole phone panel. Brings every piece below except the last four. Optional slots: `presence` and `calls` (adds Calls and Dialpad tabs) |
| `IncomingCall` | `incoming-call` | Ringing call with Answer and Decline; render it somewhere always visible |
| `CallControls` | `call-controls` | Current call, timer, mute, hold, hang up |
| `Dialpad` | `dialpad` | Number entry and Call; keypad tones during a call |
| `TransferControl` | `transfer-control` | Blind transfer, and attended transfer (Ask first, then Complete transfer or Cancel) |
| `PhoneSettings` | `phone-settings` | Signed-in device, sign-in renewal time, do not disturb, sign in and out |
| `PhoneLogs` | `phone-logs` | Recent SIP log with Copy and Clear |
| `PhoneConnectButton` | `phone-connect-button` | Sign in and out |
| `PhoneStatus` | `phone-status` | Registration state |
| `PhoneError` | `phone-error` | Latest error |
| `CallButton` | `call-button` | Click to call: `<CallButton number={contact.phone} />` on any record |
| `PhoneDiagnostics` | `phone-diagnostics` | Connection and audio diagnostics with a downloadable report |
| `PhonePresence` | `phone-presence` | Agent-status picker: `<PhonePresence statuses={{ key: "Label" }} value={status} onChange={save} />`. Do not disturb is built in; the host supplies and saves the rest |
| `PhoneCalls` | `phone-calls` | Recent calls with call-back: `<PhoneCalls calls={[{ id, direction, remote, name?, time? }]} />`. The phone keeps no history; the host supplies it |

Render them anywhere under the provider. The copied files belong to the host app: restyle and translate them in place, following the app's conventions.

## 3b. Any other React app: use the hook

```sh
npm install github:voipappz/phone
```

```tsx
import { useVoipPhone } from "@voipappz/phone"

function CallButton({ number }: { number: string }) {
  const { connected, call, dial } = useVoipPhone()
  const onCall = Boolean(call && call.state !== "ended")
  return <button type="button" disabled={!connected || onCall} onClick={() => dial(number).catch(() => {})}>Call</button>
}
```

`useVoipPhone()` returns: `status` (`idle | connecting | registered | unregistered | reconnecting | failed`), `connected`, `account`, `call`, `muted`, `held`, `doNotDisturb`, `networkAvailable`, `lastError`, and the actions `signIn`, `signOut`, `dial(number)`, `answer`, `hangup`, `sendDtmf(digit)`, `setMuted(bool)`, `setHeld(bool)`, `setDoNotDisturb(bool)`, `transferBlind(number)`, `getDiagnostics()`. It also returns the attended-transfer actions `startAttendedTransfer(number)`, `completeAttendedTransfer()`, `cancelAttendedTransfer()` with `transfer` and `consult` state, `logs` and `clearLogs()`, and, for an app that manages sign-in itself (no `getPhoneToken`, `autoConnect={false}`), `register(credentials, { wssUrl, domain })` and `unregister()`.

A call that has ended stays in `call` with `state: 'ended'` for about a second: treat `call && call.state !== 'ended'` as "on a call". Give every phone button `type="button"` so it never submits a surrounding form.

## 3d. No code at all: the iframe

If the host only needs a working phone and can accept the user signing in to VoipAppz inside it, skip steps 1 to 3. If the host already knows its user, keep step 1 (the backend token route) and call `VoipAppz.signIn(() => fetch('/api/phone-token', { credentials: 'include' }).then((r) => r.json()))` after the `phone.js` line: the phone signs in with that token, shows no form, and calls the function again for each renewal; `VoipAppz.signOut()` signs it out. SECURITY: the token carries the extension's SIP password and the hand-over gives it to the frame, so in production do this only with a frame served from the host's own domain (copy `frame.html`, its assets and `phone.js` from `example/dist`), never with the GitHub Pages one; or use the embed (3c) or the components, where the token stays in the host's page. With the plain iframe tag: after the frame's first `voipappz-status`, send `{ type: 'voipappz-sign-in' }` and answer each `{ type: 'voipappz-token-request', id }` with `{ type: 'voipappz-token', id, token }` or `{ type: 'voipappz-token', id, error }`. In a plain HTML page add one line, `<script src="https://voipappz.github.io/phone/phone.js"></script>`: the phone appears where the line is, and the page gets `VoipAppz.dial(number)`, `VoipAppz.hangup()`, `VoipAppz.answer()` and `voipappz-status` / `voipappz-call` events on `window` (`event.detail`). In a framework, copy the complete component for it (phone, click to call, call state): [React with Material UI](https://voipappz.github.io/phone/frameworks/PhonePanel.jsx), [Vue 3](https://voipappz.github.io/phone/frameworks/PhonePanel.vue), [Angular](https://voipappz.github.io/phone/frameworks/phone-panel.ts). Each renders the iframe tag, with `origin` set to `window.location.origin`:

```html
<iframe src="https://voipappz.github.io/phone/frame.html?origin=https://your-app.example" allow="microphone; autoplay" style="border:0; width:340px; height:620px"></iframe>
```

`origin` is the host page's origin: the only site the frame takes commands from and reports to. Optional `theme=light` and `server=<VoipAppz server>` (only `https://*.voipappz.io` is accepted). The password is sent once and not kept. For production prefer steps 1 to 3, where the app's backend supplies a phone token and nobody types a password. Commands, sent with `iframe.contentWindow.postMessage(message, 'https://voipappz.github.io')`: `{ type: 'voipappz-dial', number }`, `{ type: 'voipappz-hangup' }`, `{ type: 'voipappz-answer' }`. Events, received with a `message` listener that checks `event.origin`: `{ type: 'voipappz-status', status, ready, cable }` (`cable` is `'ready'` when live server events are flowing), `{ type: 'voipappz-event', event }` (a live event from the VoipAppz server: `{ kind: 'call', event: 'ringing' | 'answer' | 'hangup', call }` or `{ kind: 'tab', url }` for a screen pop) and `{ type: 'voipappz-call', call: { id, direction, remote, state, failureReason } }`. The source is `example/frame.tsx`; self-host it for production.

## 3c. Any page: the standalone embed

```html
<div id="phone"></div>
<script type="module">
  import { mountPhone } from '/assets/voipappz-phone-embed.js'; // copied from node_modules/@voipappz/phone/dist/
  const phone = mountPhone(document.getElementById('phone'), { getPhoneToken, theme: 'light' });
  // phone.destroy() on sign-out
</script>
```

`mountPhone(container, options)` takes the provider props from step 2 plus `theme: 'light' | 'dark'` `diagnostics: boolean` (default `true`: the Diagnostics button in the phone header) and `flush: boolean` (no border, rounding or background and full width, for a host drawer or panel that already frames the phone; give that panel the theme's colour, `#1b2430` for dark); `autoConnect` defaults to `false`. With a bundler, import it from `@voipappz/phone/embed`. It bundles its own React and renders in a shadow root inside an element of its own, so it works beside any framework; its look and English text cannot be changed beyond `theme`. Use the copied file, not the npm import, when the host is not on React 19. On a page with a strict Content Security Policy pass `styleNonce`. Call it from the frame that shows the phone. The embed includes the provider, so write only step 2's `getPhoneToken` function, not the provider. To drive it from the host app (click to call, a call bar of your own): `phone.getPhone()` returns the `useVoipPhone()` object (`null` until the first render) and `phone.subscribe(listener)` calls the listener with each new one and returns an unsubscribe function.

## Optional: live events over the cable

`useVoipCable({ origin, token, userUuid, onNotification, onState })` from `@voipappz/phone` subscribes to a VoipAppz node's ActionCable (`wss://<origin host>/cable`) for the signed-in user. `onNotification` receives `{ kind: 'call', event: 'ringing' | 'answer' | 'hangup', call }`, `{ kind: 'tab', url }` (a screen pop) or `{ kind: 'other', data }`. It returns `{ status }`: `off | connecting | connected | ready | refused`. It needs the user's VoipAppz session token (from `/auth/user_qr_login` or `/auth/user_login`) in the browser, so use it only when the host app already holds that session; it is not needed for calling.

## Runnable example

- The CRM-style example page: https://github.com/voipappz/phone/blob/main/example/main.tsx
- Component sources: https://github.com/voipappz/phone/tree/main/registry/components/voipappz
- Example token route (single device, localhost only): https://github.com/voipappz/phone/blob/main/example/phone-token-route.js

## Verify

1. Signed out of the app: the token route returns 401/403 and the phone shows the error.
2. Signed in: the phone status reaches **Ready** (SIP registration accepted).
3. Place an outbound call to a test extension and receive one inbound call. If sign-in or audio fails, open **Logs** and **Diagnostics** in the phone header: a refused registration shows its SIP code (401/403: the token's SIP password or domain does not match the extension; 404: the extension is not on that server). With `phone.js`, add `data-debug` to the script tag to print every command and event to the console; `voipappz-status` carries the failure text in `error`.
