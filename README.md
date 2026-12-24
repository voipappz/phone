# VoipAppz Browser Phone

A WebRTC softphone for any web app. For React 19 apps it is delivered the [shadcn/ui](https://ui.shadcn.com) way: the calling engine is a small package, and the interface is a set of components that the shadcn CLI copies into your app. They handle registration, inbound and outbound calls, mute, hold, keypad tones, and blind transfer. Any other page embeds the same phone with [one function call](#any-other-page-the-standalone-embed). Your backend supplies a phone token for the signed-in user. Try it on the [example site](https://voipappz.github.io/phone/).

![VoipAppz phone panel with a status picker, number field, dial pad, green Call button and Calls and Dialpad tabs](docs/phone-preview.png)

**Everything in one place:** [instructions, examples and help](https://voipappz.github.io/phone/), including the prompt to give an AI coding agent.

## How it connects

```mermaid
sequenceDiagram
    participant Phone as Phone in the browser
    participant App as Your backend
    participant API as VoipAppz API
    participant SIP as VoipAppz SIP gateway

    Phone->>App: GET /api/phone-token with the app session
    App->>App: Resolve the signed-in user's device
    App->>API: GET /api/devices/{deviceUuid}/phone
    API-->>App: Short-lived phone token
    App-->>Phone: Token with Cache-Control no-store
    Phone->>SIP: Register over secure WebSocket
    Phone->>SIP: Send and receive WebRTC audio during a call
    Note over Phone,App: Request a fresh token before it expires
```

## 1. Install

Your app needs React 19, Tailwind, and shadcn/ui. One command copies the phone components into your components folder, under `voipappz/`, and installs the `@voipappz/phone` engine from GitHub:

```sh
npx shadcn@latest add https://voipappz.github.io/phone/r/phone.json https://voipappz.github.io/phone/r/call-button.json
```

That is the phone panel and the click-to-call button. To add a single piece, use its name from the [component list](#components). Without shadcn, install the engine alone with `npm install github:voipappz/phone` and build your interface on [`useVoipPhone()`](#the-hook).

Serve your app over HTTPS in production. `localhost` also works for development. The browser needs microphone access and connectivity to the SIP WebSocket endpoint.

## 2. Add a phone-token endpoint

Expose an authenticated, same-origin route such as `GET /api/phone-token` in your app. On the server, resolve the signed-in user’s assigned device, call `GET /api/devices/{deviceUuid}/phone` on VoipAppz, and return `{ "token": "…" }` with `Cache-Control: no-store`. Return an appropriate HTTP error if the user cannot use the device. Keep your VoipAppz API credentials on the server.

The phone calls this endpoint on sign-in and before the token expires. Use a fresh token on each successful request. A phone token contains readable SIP credentials, so keep it out of logs, URLs, and persistent browser storage. The token expiry controls renewal in the phone. SIP credential rotation and revocation are managed separately on VoipAppz.

## 3. Render the phone

Mount one `VoipPhoneProvider` in your signed-in app shell and place the components anywhere below it. The registration and a live call then survive navigation.

```tsx
import { VoipPhoneProvider } from '@voipappz/phone';
import { Phone } from '@/components/voipappz/phone';
import { CallButton } from '@/components/voipappz/call-button';

async function getPhoneToken() {
  const response = await fetch('/api/phone-token', { cache: 'no-store', redirect: 'error' });
  if (!response.ok) {
    throw Object.assign(new Error('Could not sign in to the phone'), { status: response.status });
  }
  return response.json();
}

export function SignedInShell({ contact }: { contact: { phone: string } }) {
  return (
    <VoipPhoneProvider getPhoneToken={getPhoneToken}>
      <CallButton number={contact.phone} />
      <Phone />
    </VoipPhoneProvider>
  );
}
```

Unmount the provider when the user logs out or switches devices. For server-rendered apps, put it inside a client component.

### Any other page: the standalone embed

For a page that is not a shadcn React app (plain HTML, Angular, Vue, a Material UI app), `mountPhone` renders the same phone from one module. React, the components and their styles are inside it, and it renders in a shadow root, so its styles and your page's never touch.

```html
<div id="phone"></div>
<script type="module">
  import { mountPhone } from 'https://voipappz.github.io/phone/voipappz-phone-embed.js';

  const phone = mountPhone(document.getElementById('phone'), {
    getPhoneToken: async () => {
      const response = await fetch('/api/phone-token', { cache: 'no-store' });
      if (!response.ok) throw Object.assign(new Error('Could not sign in to the phone'), { status: response.status });
      return response.json();
    },
    theme: 'dark',        // or 'light' (default)
    diagnostics: true,    // false removes the Diagnostics button from the phone header
    // flush: true,       // no card of its own: for a drawer or panel that already frames the phone
    onIncomingCall: (call) => console.log('Incoming call from', call.remote),
  });
  // phone.destroy() when the user signs out.
</script>
```

It takes every `VoipPhoneProvider` prop below, with `autoConnect` defaulting to `false`. The phone goes into an element of its own inside your container, and `destroy()` removes only that element. The app around it can drive the phone too: `phone.getPhone()` returns what `useVoipPhone()` returns (status, the call, `dial`, `hangup`, `signIn` and the rest; `null` until the first render), and `phone.subscribe(listener)` calls your listener with each new state and returns a function that stops it. That is how a Material UI app builds click to call and its own call bar on this phone. For production, copy `dist/voipappz-phone-embed.js` from the package into your own static assets instead of loading it from GitHub Pages. With a bundler you can import `mountPhone` from `@voipappz/phone/embed`, but the package declares React 19 as a peer, so an app on another React version should use the copied file. The module is about 200 kB gzipped because it carries its own React. Try it on the [plain HTML example](https://voipappz.github.io/phone/embed.html).

Limits of the embed:

- **Look and text.** You choose `theme`; the layout and the English text are fixed. It shows the phone panel without the status picker and Calls tab. To restyle, translate or rearrange, use the components.
- **Content Security Policy.** The embed adds two inline `<style>` elements. If your policy restricts styles, pass `styleNonce` with your page's nonce, or allow inline styles for `style-src`. Allow your token route and the SIP `wss://` origin in `connect-src`.
- **Page settings that reach in.** Sizes are in `rem`, so a page that changes the root font size (such as `html { font-size: 62.5% }`) shrinks the phone with it. The embed registers Tailwind's `--tw-*` CSS properties on the document, which a page with its own, different registrations of those names would notice.
- **Frames.** Load and call the module inside the frame that shows the phone. A cross-origin iframe also needs `allow="microphone"` from the page that embeds it.
- **Two phones for one account** on a page register twice; what happens then is up to your SIP gateway.

### The simplest way: an iframe

One line, nothing to edit, no backend route. The user signs in to VoipAppz inside the frame, so your page never sees the password.

```html
<script src="https://voipappz.github.io/phone/phone.js"></script>
```

The phone appears where the line is. The script adds the iframe for you and gives the page `VoipAppz.dial('100')`, `VoipAppz.hangup()`, `VoipAppz.answer()`, and `voipappz-status`, `voipappz-call` and `voipappz-event` events on `window` (`event.detail` holds the message described below). Optional attributes: `data-theme="light"`, `data-server="https://your.voipappz.server"`, `data-width`, `data-height`, `data-target="#some-element"` to place the phone inside an element, and `data-debug` to print every command and event to the browser console while you integrate.

#### Your app already knows the user: no second sign-in

When the user is signed in to your application, hand the phone its token and the sign-in form never shows. Your backend issues the phone token for that user (step 1 of the token route below); the page passes a function that fetches it:

```html
<script src="https://voipappz.github.io/phone/phone.js"></script>
<script>
  VoipAppz.signIn(() => fetch('/api/phone-token', { credentials: 'include' }).then((response) => response.json()));
</script>
```

**Security: host the frame yourself before you use this in production.** The phone token carries the extension's SIP password, and the hand-over gives it to the frame. With `https://voipappz.github.io/phone/` that frame is served from a site you do not control. Copy `frame.html`, its assets and `phone.js` from `example/dist` to your own domain (or use the embed or the React components, where the token never leaves your page), and load them from there.

The function returns the token string or the API's `{ token }` response. The phone calls it again whenever it needs a fresh token, so do not cache the result. `VoipAppz.signOut()` signs the phone out and returns it to its own form. A failure (your route refusing, the token expired) comes back in `voipappz-status` as `error`. Live server events (`voipappz-event`) need the user's VoipAppz session, so they flow only when the user signs in inside the frame.

With the plain iframe tag the same thing is three messages: wait for the frame's first `voipappz-status`, send `{ type: 'voipappz-sign-in' }`, and answer each `{ type: 'voipappz-token-request', id }` with `{ type: 'voipappz-token', id, token }` (or `{ type: 'voipappz-token', id, error: 'why' }`). `{ type: 'voipappz-sign-out' }` signs out.

#### Material UI, Vue, Angular and other frameworks

A framework renders its own markup, so use the iframe tag there. It is the same phone in every stack, and it does not need shadcn/ui, Tailwind or React. Each file below is one complete component: the phone, a click-to-call button and the call state. Copy it into your app as it is.

| Framework | Component |
| --- | --- |
| React, with Material UI (or any React UI kit, or Next.js) | [`PhonePanel.jsx`](example/public/frameworks/PhonePanel.jsx) |
| Vue 3 | [`PhonePanel.vue`](example/public/frameworks/PhonePanel.vue) |
| Angular 17 or later | [`phone-panel.ts`](example/public/frameworks/phone-panel.ts) |

Each was run in a new app of its framework. The [integration example](https://voipappz.github.io/phone/integrate.html) shows them side by side with the plain HTML version.

A React app that wants the phone drawn with its own Material UI buttons builds them on the hook (`useVoipPhone`, below); there is no Material UI component set.

#### The plain iframe tag

```html
<iframe src="https://voipappz.github.io/phone/frame.html?origin=https://your-app.example"
        allow="microphone; autoplay"
        style="border:0; width:340px; height:620px"></iframe>
```

Settings go in the address:

| Setting | Meaning |
| --- | --- |
| `origin` | Your application's origin, such as `https://your-app.example`. The only site the phone accepts commands from and sends events to. Leave it out and the phone works without messages. |
| `theme` | `dark` (default) or `light`. |
| `server` | The VoipAppz server to sign in to. Default `https://switch.voipappz.io`. Only `https://*.voipappz.io` is accepted, so a link cannot send a typed password elsewhere. |

Dial from your page (click to call), and hang up or answer:

```js
const phone = document.querySelector('iframe').contentWindow;
const PHONE = 'https://voipappz.github.io';
phone.postMessage({ type: 'voipappz-dial', number: '100' }, PHONE);
phone.postMessage({ type: 'voipappz-hangup' }, PHONE);
phone.postMessage({ type: 'voipappz-answer' }, PHONE);
```

Receive what the phone is doing, for example to open the caller's record:

```js
addEventListener('message', (event) => {
  if (event.origin !== PHONE) return;
  const { type, status, ready, call } = event.data;
  if (type === 'voipappz-status') console.log(status, ready); // ready: calls can be placed
  if (type === 'voipappz-call') console.log(call.direction, call.remote, call.state);
  // call.state: 'ringing' | 'connecting' | 'active' | 'ended'; call.failureReason when a call fails
  if (type === 'voipappz-event') console.log(event.data.event); // live event from the VoipAppz server
});
```

`voipappz-call` comes from the phone in the frame. `voipappz-event` comes from the VoipAppz server over its cable, which the frame opens when the user signs in: `{ kind: 'call', event: 'ringing' | 'answer' | 'hangup', call }` for the user's calls on any device, and `{ kind: 'tab', url }` for a screen pop. `voipappz-status` carries the cable's state in `cable` (`'ready'` when events are flowing) and, when the phone is not ready because of a failure, the reason in `error` (for example `The server refused this extension (403 Forbidden)`). With `phone.js` the same three arrive as events on `window`.

Good to know:

- `allow="microphone; autoplay"` is required; without it the browser blocks call audio. A frame inside another frame needs it on both.
- Your page must be served over HTTPS (or `localhost`).
- The password is sent once, to the VoipAppz server, and is not kept. The session it buys stays in the frame's memory and renews the phone token; reloading the frame, or the session ending, asks the user to sign in again.
- The frame tells the user which site can start and end calls on the phone (the `origin`), and its Content Security Policy lets it load only its own code and talk only to `*.voipappz.io`. To host it for another VoipAppz server, add that host in `example/frame.tsx` and in the policy in `example/frame.html`.
- The frame reports its height in a `voipappz-size` message; `phone.js` uses it to fit the phone unless `data-height` is set.
- This route has the user type a VoipAppz password. For production, prefer a token from your own backend (the script or the components below), so the browser only ever holds a short-lived phone token.
- With the phone open in several tabs, each tab is a separate phone and all of them ring.
- If your Content Security Policy sets `frame-src`, allow the phone's origin.
- For production, host `frame.html` yourself: build the example (`npm run build:example`) and serve `example/dist`.

Try it on the [iframe example](https://voipappz.github.io/phone/iframe.html). For a complete integration, a customer list with click to call and a caller pop-up in about 25 lines, see the [integration example](https://voipappz.github.io/phone/integrate.html) ([source](example/public/integrate.html)).

### Components

| Component | Add with | What it does |
| --- | --- | --- |
| `Phone` | `phone` | The whole phone in one panel, composed from the pieces below |
| `CallButton` | `call-button` | Click to call a number from any record |
| `IncomingCall` | `incoming-call` | Announces a ringing call with Answer and Decline |
| `CallControls` | `call-controls` | The current call, its timer, mute, hold, hang up |
| `Dialpad` | `dialpad` | Number entry and Call; sends keypad tones during a call |
| `TransferControl` | `transfer-control` | Transfer of the connected call: blind, or attended (Ask first, then Complete transfer or Cancel) |
| `PhoneSettings` | `phone-settings` | Who is signed in, when the sign-in renews, do not disturb, sign in and out |
| `PhoneLogs` | `phone-logs` | The recent SIP log with Copy and Clear, for support |
| `PhoneConnectButton` | `phone-connect-button` | Sign in and sign out |
| `PhoneStatus` | `phone-status` | Registration state, including do not disturb |
| `PhoneError` | `phone-error` | The latest sign-in, connection or call error |
| `PhoneDiagnostics` | `phone-diagnostics` | Connection states, audio statistics, microphone check, report download |
| `PhonePresence` | `phone-presence` | Agent-status picker. Do not disturb is the phone's own; your app supplies and saves the other statuses |
| `PhoneCalls` | `phone-calls` | Recent calls with call-back, from a list your app supplies |

They are built from your own `Button` and `Input`, so they take your theme; the only fixed colours are the green Call button and the status colours. Once copied they are yours: restyle the markup and translate the text in place. `phone` brings every piece except `call-button`, `phone-presence` and `phone-calls`.

`Phone` has two optional slots, laid out like the VoipAppz console phone. The phone keeps no agent status and no call history, so your app supplies both, from its API or from a live feed such as a WebSocket:

```tsx
<Phone
  presence={<PhonePresence statuses={{ available: 'Available', on_break: 'On break' }} value={status} onChange={saveStatus} />}
  calls={<PhoneCalls calls={recentCalls} />}
/>
```

`calls` adds the **Calls** and **Dialpad** tabs. Add `className="dark"` to show the panel in your dark theme on a light page.

## Customize the integration

| `VoipPhoneProvider` prop | Usage |
| --- | --- |
| `getPhoneToken` | Required. Returns the phone token or your token route's JSON. Throw an error with a `status` on failure. |
| `autoConnect` | Set to `false` to wait for the user to select **Sign in**. Defaults to `true`. |
| `alerts` | Set to `false` to disable ringtone, ringback, and browser notifications. Defaults to `true`. |
| `options` | Configure SIP transport, WebRTC ICE, registration, and reconnect behavior. See below. |
| `onIncomingCall`, `onCallEnded` | Receive the call object for those lifecycle events, for example to open the caller's record. |
| `onError` | Receive errors fetching or parsing the phone token. `PhoneError` also displays SIP and media errors. |

### The hook

Every component reads the phone through `useVoipPhone()`, and your own code can too:

```tsx
const { status, connected, account, call, muted, held, lastError, dial, answer, hangup } = useVoipPhone();
```

It also returns `signIn`, `signOut`, `sendDtmf`, `setMuted`, `setHeld`, `transferBlind`, `doNotDisturb`, `setDoNotDisturb`, `networkAvailable` and `getDiagnostics`. Dial when `connected` is `true` and there is no live call (`call && call.state !== 'ended'`). Attended transfer has no component yet; build it on the hook (`startAttendedTransfer`, `completeAttendedTransfer`, `cancelAttendedTransfer`, with `transfer` and `consult` for its state). An app that already manages its own phone tokens can leave `getPhoneToken` out, set `autoConnect={false}`, and call `register(credentials, { wssUrl, domain })` and `unregister()` from the hook itself.

### Live events over the cable

Calling runs over SIP. A VoipAppz node also publishes live events for a user over its ActionCable socket: calls ringing, answered and hung up, screen pops, and state changes. `useVoipCable` subscribes to them, with the same contract as the VoipAppz Chrome extension:

```tsx
const { status } = useVoipCable({
  origin: 'https://switch.example',   // the socket goes to wss://switch.example/cable
  token: session.token,               // the user's session token, from /auth/user_qr_login or /auth/user_login
  userUuid: session.user.uuid,
  onNotification: (event) => {
    if (event.kind === 'tab') openRecord(event.url);                 // screen pop
    if (event.kind === 'call') showCall(event.event, event.call);    // 'ringing' | 'answer' | 'hangup'
  },
  onState: (message) => updateAgentState(message),
});
```

`status` is `off`, `connecting`, `connected`, `ready` (events are flowing) or `refused` (the token was rejected). The hook is optional and independent of `VoipPhoneProvider`. It needs the user's session token in the browser, which the phone-token route alone does not provide: hand it out from your backend only if your app already holds a user session with the VoipAppz API. Feed `PhonePresence` and `PhoneCalls` from these events to keep them current. The package ships TypeScript types.

### SIP.js settings

Pass connection settings to `VoipPhoneProvider` through `options`. The phone uses `wssUrl` for SIP.js transport when the token omits the endpoint and forwards `iceServers` to the WebRTC peer connection. The token supplies the SIP username, password, and domain.

```jsx
<VoipPhoneProvider
  getPhoneToken={getPhoneToken}
  options={{
    wssUrl: 'wss://sip.example.com:8443',
    iceServers: [{ urls: ['stun:stun.example.com:3478'] }],
    registerExpires: 300,
    reconnectMax: 5,
    reconnectDelayMs: 3000,
  }}
>
  …
</VoipPhoneProvider>
```

Replace the example hosts with your deployment’s endpoints. `registerExpires` sets the requested SIP registration lifetime in seconds. `reconnectMax` and `reconnectDelayMs` control the phone’s reconnect attempts. Set `logLevel` to `debug` to enable SIP.js console logs during development. To apply new connection settings immediately, reconnect the phone.

### Security defaults

- Keep API credentials on your authenticated backend. Resolve the device from the signed-in user's session and serve the token over HTTPS with `Cache-Control: no-store`. Serve the phone over HTTPS and configure the SIP gateway with `wss://`. Plain `ws://` is allowed only between loopback hosts for local development.
- The phone disconnects, stops capture, and clears its SIP credentials when a token expires or the token endpoint denies access. Unmount the provider when the host app signs out. Enforce SIP credential expiry and revocation at the gateway as well. The current VoipAppz token contains a reusable device password until that password is rotated or revoked.
- The phone requests microphone access when placing or answering a call or running the explicit microphone check. Set `options.autoAnswer` to `true` only when your SIP gateway authorizes and controls the auto-answer header. The default is `false`.
- SIP.js message tracing and configuration dumps are disabled. Use the **Diagnostics** report when sharing information with support.

In production, restrict your page's Content Security Policy `connect-src` to the backend and WebSocket origins the app uses.

## Run the example app locally

```sh
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite: it is the central page, and the CRM-style example is at `/crm.html`. The [example](example/main.tsx) is laid out like a small CRM: a contact list with a `CallButton` on each row, a call-events log fed by `onIncomingCall`, `onCallEnded` and `onError`, and the `Phone` panel with `PhoneDiagnostics` under it. The components it renders are the ones in [`registry/components/voipappz/`](registry/components/voipappz/).

The [Pages workflow](.github/workflows/pages.yml) publishes the same app to GitHub Pages on each push to `main`. Enable it once under **Settings → Pages → Source: GitHub Actions**. The hosted page has no backend, so it starts in **User login** mode. If your SIP gateway checks WebSocket origins, allow the Pages origin.

### Deploy the example to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvoipappz%2Fphone&project-name=voipappz-phone&repository-name=voipappz-phone)

The button clones this repo and deploys the example app as a static site ([`vercel.json`](vercel.json)). It needs no environment variables: the CRM-style page (`/crm.html`) starts in **User login** mode, where each visitor signs in with their own VoipAppz username and password. The deployment has no `/api/phone-token` route on purpose. The [example route](example/phone-token-route.js) serves one configured device without checking who is asking, so on a public URL it would hand that device's SIP credentials to anyone. To serve tokens from your own deployment, add a route behind your app's sign-in first.

- **Local backend** (shown by `npm run dev` only). Copy [`example/.env.example`](example/.env.example) to `.env.local` in the repository root. Fill in your HTTPS VoipAppz API origin, an API bearer token with access to the device, and the device UUID. Restart the dev server and select **Sign in**. The [example backend](example/phone-token-route.js) serves one configured device on localhost and fetches a fresh token on each request. In a deployed app, use an authenticated backend that resolves the device from the signed-in user.
- **User login**. Enter the VoipAppz server address and a user's username and password, select **Use this user**, and then **Sign in**. The page logs in from the browser, fetches the phone token for that user's extension, and logs out again ([`example/login-phone-token.js`](example/login-phone-token.js)). This is for the demo only: in your app, keep the exchange on your backend. Users that require a one-time code are not supported.
- **QR or sign-in code**. An admin issues a sign-in invitation for a user in the VoipAppz console (**Users → Sign-in QR**). Type its code, or paste the link its QR opens, select **Use this code**, then **Sign in**. The invitation works once and lasts ten minutes; the page trades it for a session at `POST /auth/user_qr_login` and keeps that session in memory to renew the phone token. Demo only, as above.
- **Manual token**. Paste a phone token or a backend token endpoint URL, select **Use token source**, and then **Sign in**. A pasted token is suitable for a short test. An endpoint can supply fresh tokens automatically.

Verifying a call requires a VoipAppz device and browser microphone. Run `npm run build:example` to build the frontend into `example/dist`. Built deployments show only **User login** and **Manual token**; point **Manual token** at your own token endpoint. Run `npm pack` to build a tarball for testing the package in another app.

### Verify SIP registration before calling

1. Request a fresh token from `GET /api/devices/{deviceUuid}/phone` using an authorized VoipAppz API account. One WebRTC test device is enough to verify registration. This path works without a portal user login.
2. Run `npm run dev` and open the local URL. Select **Manual token**, paste the returned `token`, select **Use token source**, then **Sign in**.
3. Wait for **Ready** beside the device name. The phone shows this when SIP.js emits `RegistererState.Registered` after accepting the registrar's response to `REGISTER`. If the phone stays on **Connecting** or shows **Not registered** or **Connection failed**, check the token, SIP WebSocket endpoint, and registrar response before dialing.

For a protocol-level check, open the browser's Developer Tools before signing in. Under **Network → WS**, select the SIP WebSocket and look for the `200 OK` response whose `CSeq` matches the `REGISTER`. Treat the WebSocket messages as sensitive test data.

In a React integration, read `const { connected, status, lastError } = useVoipPhone()` from a component inside `VoipPhoneProvider`. Enable your call controls when `connected` is `true`, which corresponds to `status === 'registered'`. The `Dialpad` **Call** button also requires a destination number.

### Debug registration and audio

The phone header has three tool buttons: **Settings**, **Logs** and **Diagnostics** (`noSettings`, `noLogs` and `noDiagnostics` on `Phone` remove them). They are in the iframe phone and the embed too. In a custom layout render `<PhoneLogs />` and `<PhoneDiagnostics />` inside the provider.

When the server refuses the registration, the phone shows the reason with the SIP code, for example `The server refused this extension (403 Forbidden)`, and **Logs** adds what to check. 401 and 403 mean the SIP password or domain in the phone token does not match the extension, or the extension may not register from a browser; 404 means the extension is not on that server. **Copy** in Logs puts the log on the clipboard to send to support.

1. Before dialing, open **Diagnostics** and check **Phone token**, **SIP WebSocket**, and **SIP.js registration**. A healthy sign-in shows `accepted`, `Connected`, and `Registered`. **Initial REGISTER response** shows the final SIP response code when SIP.js reports it.
2. Select **Check microphone** before a call to verify browser capture permission and availability. Capture stops as soon as the check finishes.
3. Make an internal test call and leave **Diagnostics** open. While the call is active, compare sent and received audio packet counts on both phones. The panel also shows ICE state, inbound packet loss and jitter, and round-trip time when the browser reports them. A missing measurement is shown as `—`.
4. Select **Download report** while the problem is visible. The JSON report includes connection states and numeric measurements and stays local until you share it. It excludes phone numbers, tokens, credentials, raw SIP messages, ICE addresses, and audio recordings.

For a custom React UI, read `getDiagnostics` from `useVoipPhone()` during render and call `await getDiagnostics()` from an event handler to get a snapshot. `PhoneDiagnostics` samples every two seconds while its panel is open.

## End-to-end tests

GitHub Actions runs the unit tests, example build, and Chromium smoke test on pull requests and pushes to `main`. The smoke test loads the built example app and checks token fetching, the denied-access state, a refused registration (403 from a played SIP server), the diagnostics report, and teardown. It uses no VoipAppz credentials.

```sh
npm ci
npx playwright install chromium
npm run build:example
npm run test:e2e
```

### Run a live call with real VoipAppz users

In a test tenant, assign two ordinary portal users different WebRTC-ready devices in the same SIP domain. Use isolated test extensions and internal calling only. The live test signs in through the real VoipAppz API as both users, fetches each user's phone token, registers two Chromium sessions, places and answers the call, checks that both browsers receive non-silent RTP audio, then hangs up and signs out. Chromium supplies synthetic microphone audio.

Create the `phone-e2e` environment in GitHub under **Settings → Environments** and limit deployments to `main`. Set these environment variables and secrets.

| Type | Name | Value |
| --- | --- | --- |
| Variable | `PHONE_E2E_API_ORIGIN` | HTTPS origin serving the test VoipAppz API and `/auth/user_login`. |
| Variable | `PHONE_E2E_SIP_DOMAIN` | Exact SIP domain of the test devices, without a scheme or port. |
| Secret | `PHONE_E2E_CALLER_EMAIL`, `PHONE_E2E_CALLER_PASSWORD` | Dedicated caller's portal login. |
| Secret | `PHONE_E2E_CALLEE_EMAIL`, `PHONE_E2E_CALLEE_PASSWORD` | Dedicated callee's portal login. |
| Secret, if required | `PHONE_E2E_CALLER_TRUSTED_DEVICE`, `PHONE_E2E_CALLEE_TRUSTED_DEVICE` | Trusted-device tokens enrolled through the normal MFA flow when test-tenant policy permits unattended sign-in. |

Open **Actions → Live phone E2E → Run workflow** on `main`. The live job runs one call at a time, uses the secrets only in the test step, and keeps browser traces, video, and screenshots off. The runner needs access to the API, SIP WebSocket, and media endpoints. If the gateway checks WebSocket origins, allow `http://127.0.0.1:4581` on the test gateway.

The same workflow has a one-user **login** job. It opens the built example app, signs in through **User login** with `PHONE_E2E_LOGIN_EMAIL` and `PHONE_E2E_LOGIN_PASSWORD` (environment secrets), waits for **Ready**, dials the user's own extension, and passes when the switch rings or answers the call. Set `PHONE_E2E_LOGIN_DIAL` to dial another number. Run it locally with `npm run build:example && npm run test:e2e:login`.

For a local live run, put the same keys in a git-ignored `.env.e2e` file and run `npm run test:e2e:live`. After source edits, run `npm run build:example` to refresh the site that the suites load.

## Set it up with a coding agent

This repo has an agent skill, [`skills/voipappz-phone`](skills/voipappz-phone/SKILL.md), that covers the token route, the shadcn components, click to call, the hook API, and verification. Install it into **your app's repository** with:

```sh
npx skills add voipappz/phone --skill voipappz-phone
```

Then run `claude` (or another coding agent) there and paste the prompt below. If your app installs from a private registry or uses a package tarball, give the agent its registry name or local tarball path. Configure credentials in your app's server environment or secret manager. [Claude Code quickstart](https://code.claude.com/docs/en/quickstart)

The skill also ships inside the npm package, and [`llms.txt`](example/public/llms.txt), published with the example app, links to it. This repository's [`CLAUDE.md`](CLAUDE.md) covers working on the phone itself.

```text
Add the VoipAppz browser phone to this app. Use the voipappz-phone skill. If it
isn't installed, run `npx skills add voipappz/phone --skill voipappz-phone`, or
read node_modules/@voipappz/phone/skills/voipappz-phone/SKILL.md or
https://github.com/voipappz/phone/blob/main/skills/voipappz-phone/SKILL.md.
If you cannot access any of them, ask me for the README or the checkout path.

1. Inspect this app's auth, backend routes, and frontend conventions.
2. Add an authenticated GET /api/phone-token route. Use the app session to
   find the current user's assigned VoipAppz device. From the server, call
   GET /api/devices/{deviceUuid}/phone using server-side credentials. Return
   { token } with Cache-Control: no-store. Use the app's existing error handling.
3. Put the phone in the signed-in area. In a shadcn app, add the components
   with `npx shadcn@latest add https://voipappz.github.io/phone/r/phone.json`,
   wrap the shell in VoipPhoneProvider and render Phone. In another React 19
   app that wants its own controls, build them on useVoipPhone(). In any other
   app, use mountPhone from the standalone embed. Fetch a fresh phone token through
   getPhoneToken, and unmount the provider when the user signs out.
4. Use the SIP connection options in the guide if this deployment needs a WSS
   fallback or custom ICE servers. Keep API credentials in server environment
   variables and use placeholders in code and documentation.
5. Run the app's tests and build. Verify the signed-out and token error states,
   then tell me how to verify an inbound and outbound call with a test device.
```
