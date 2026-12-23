---
name: voipappz-phone
description: Add the VoipAppz browser phone (@voipappz/phone, a WebRTC softphone) to a web app - the backend phone-token route, the VoipPhone React component or the mountPhone plain-JavaScript embed, click to call with useVoipPhone, call events, and translated labels. Use when someone wants to embed a VoipAppz phone or softphone, make or receive VoipAppz calls in the browser, mentions @voipappz/phone, VoipPhone, mountPhone, useVoipPhone or a phone token, or is debugging VoipAppz SIP registration or call audio in a web app.
---

# VoipAppz browser phone

A WebRTC softphone for a web page or a React 19 app. One component registers to the VoipAppz SIP gateway with a short-lived phone token that the host app's backend supplies.

Full guide for humans: https://github.com/voipappz/phone
Working examples you can try: https://voipappz.github.io/phone/

## Start here

Inspect the host app's auth, backend routes and frontend conventions first, and follow them. You cannot create VoipAppz devices or API tokens: ask the user for the API origin, a server-side API token, and how a signed-in user maps to a device UUID. Put the credentials in the server environment, with placeholders in code and docs.

## Rules

- VoipAppz API credentials stay on the server. The browser only ever receives the phone token.
- A phone token contains readable SIP credentials. Never log it, put it in a URL, or store it in localStorage, sessionStorage or cookies.
- Resolve the device from the signed-in user's session on the server. Never take a device UUID from the browser.
- Serve the app over HTTPS (localhost is fine for development). The SIP WebSocket must be `wss://`.
- Unmount the phone (or call `destroy()`) when the user signs out.
- Mount one phone per page. Do not build your own SIP or token-refresh logic; the widget does both.

## 1. Install

```sh
npm install @voipappz/phone
# The VoipPhone widget needs the Material UI peers (optional peers; shadcn apps skip this):
npm install @mui/material @emotion/react @emotion/styled
```

Ask the user which registry or tarball provides the package if the install fails.

## 2. Backend: phone-token route

Add an authenticated, same-origin `GET /api/phone-token`:

1. Read the signed-in user from the app session. Reject with 401/403 otherwise.
2. Look up that user's VoipAppz device UUID.
3. Call `GET {VOIPAPPZ_API_ORIGIN}/api/devices/{deviceUuid}/phone` with `Authorization: Bearer {server-side API token}`.
4. Return `{ "token": "..." }` with `Cache-Control: no-store`. Fetch a fresh token on every request.

The widget calls this route on sign-in and again before the token expires.

## 3. Frontend

Both forms take `getPhoneToken`: an async function that returns the route's JSON (or the token string) and throws an error with a `status` property on failure.

```js
async function getPhoneToken() {
  const response = await fetch('/api/phone-token', { cache: 'no-store', redirect: 'error' });
  if (!response.ok) throw Object.assign(new Error('Could not sign in to the phone'), { status: response.status });
  return response.json();
}
```

React 19:

```jsx
import { VoipPhone } from '@voipappz/phone';
<VoipPhone getPhoneToken={getPhoneToken} />
```

Plain JavaScript (standalone ES module, no React needed in the host; without a bundler copy `dist/voipappz-phone-embed.js` to static assets and import that URL):

```js
import { mountPhone } from '@voipappz/phone/embed';
const phone = mountPhone(document.getElementById('phone'), { getPhoneToken });
// phone.destroy() on sign-out
```

`VoipPhone` signs in on mount (`autoConnect` defaults to `true`); `mountPhone` waits for the user to select Sign in (`autoConnect` defaults to `false`).

shadcn/ui apps (Tailwind, no Material UI): check for a `components.json` in the host app. If it has one, use the copied components instead of `VoipPhone`:

```sh
npx shadcn@latest add https://voipappz.github.io/phone/r/phone.json
```

This copies `Phone`, `Dialpad`, `CallControls`, `IncomingCall`, `TransferControl`, `PhoneConnectButton`, `PhoneStatus` and `PhoneError` into `components/voipappz/` and installs the package from GitHub. Add `.../r/call-button.json` for click to call. Wrap the signed-in shell in `VoipPhoneProvider` from `@voipappz/phone/headless` (same props as below, typed, no Material UI) and render the components under it. The copied files belong to the host app: restyle and translate them in place.

## Props (VoipPhone, VoipPhoneProvider, mountPhone options)

- `getPhoneToken` (required)
- `autoConnect`: boolean
- `alerts`: `false` disables ringtone, ringback and browser notifications
- `diagnostics`: `true` shows the diagnostics panel (widget only)
- `labels`, `sx`: replace any widget text (see `DEFAULT_LABELS`) and Material UI styles (widget only)
- `options`: `{ wssUrl, iceServers, registerExpires, reconnectMax, reconnectDelayMs, logLevel }`. The token normally supplies the SIP endpoint; `wssUrl` is a fallback.
- `onIncomingCall(call)`, `onCallEnded(call)`: `call` is `{ id, direction: 'inbound' | 'outbound', remote, state }`
- `onError(error)`: token fetch and parse errors

## Dial from your own UI (click to call)

Mount one `VoipPhoneProvider` in the signed-in app shell, render `<VoipPhone />` inside it, and call the hook from any component below it:

```jsx
import { VoipPhone, VoipPhoneProvider, useVoipPhone } from '@voipappz/phone';

function CallButton({ number }) {
  const { connected, call, dial } = useVoipPhone();
  return <button disabled={!connected || Boolean(call)} onClick={() => dial(number).catch(() => {})}>Call</button>;
}

<VoipPhoneProvider getPhoneToken={getPhoneToken}>
  <CallButton number="200" />
  <VoipPhone />
</VoipPhoneProvider>
```

`useVoipPhone()` returns: `status` (`idle | connecting | registered | unregistered | reconnecting | failed`), `connected`, `account`, `call`, `muted`, `held`, `lastError`, and the actions `signIn`, `signOut`, `dial(number)`, `answer`, `hangup`, `sendDtmf(digit)`, `setMuted(bool)`, `setHeld(bool)`, `transferBlind(number)`, `getDiagnostics()`. Dial only when `connected` is `true`.

## Runnable examples

- Basic, click to call, call events, translated labels: https://github.com/voipappz/phone/blob/main/example/examples.jsx and https://github.com/voipappz/phone/blob/main/example/main.jsx
- Plain HTML embed: https://github.com/voipappz/phone/blob/main/example/embed-demo.js
- Example token route (single device, localhost only): https://github.com/voipappz/phone/blob/main/example/phone-token-route.js

## Verify

1. Signed out of the app: the token route returns 401/403 and the phone shows the error.
2. Signed in: the phone status reaches **Ready** (SIP registration accepted).
3. Place an outbound call to a test extension and receive one inbound call. If audio fails, enable `diagnostics` and read the panel.
