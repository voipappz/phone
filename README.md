# VoipAppz Browser Phone

Embed a WebRTC softphone in an HTML page or a React 19 app. The widget handles registration, inbound and outbound calls, mute, hold, keypad tones, and blind transfer. Your backend supplies a phone token for the signed-in user.

![VoipAppz phone widget with a number field, dial pad, and Sign in button](docs/phone-preview.png)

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

Install the package from the registry where your team distributes it.

```sh
npm install @voipappz/phone
```

The standalone browser module includes its dependencies. For the React component, use the host app’s React and React DOM 19 and install the UI peers if your app does not already provide them. They are optional peers, so npm does not add them for you; the [shadcn components](#shadcn-components) do not need them.

```sh
npm install @mui/material @emotion/react @emotion/styled
```

Serve your app over HTTPS in production. `localhost` also works for development. The browser needs microphone access and connectivity to the SIP WebSocket endpoint.

## 2. Add a phone-token endpoint

Expose an authenticated, same-origin route such as `GET /api/phone-token` in your app. On the server, resolve the signed-in user’s assigned device, call `GET /api/devices/{deviceUuid}/phone` on VoipAppz, and return `{ "token": "…" }` with `Cache-Control: no-store`. Return an appropriate HTTP error if the user cannot use the device. Keep your VoipAppz API credentials on the server.

The widget calls this endpoint on sign-in and before the token expires. Use a fresh token on each successful request. A phone token contains readable SIP credentials, so keep it out of logs, URLs, and persistent browser storage. The token expiry controls renewal in the widget. SIP credential rotation and revocation are managed separately on VoipAppz.

## 3. Render the phone

### Plain HTML and JavaScript

Copy `dist/voipappz-phone-embed.js` from the package into your site’s static assets. This is a standalone ES module.

```html
<div id="phone"></div>
<script type="module">
  import { mountPhone } from '/assets/voipappz-phone-embed.js';

  const phone = mountPhone(document.getElementById('phone'), {
    async getPhoneToken() {
      const response = await fetch('/api/phone-token', { cache: 'no-store', redirect: 'error' });
      if (!response.ok) {
        throw Object.assign(new Error('Could not sign in to the phone'), {
          status: response.status,
        });
      }
      return response.json();
    },
  });

  // Call phone.destroy() when the user signs out or this page section is removed.
</script>
```

With a bundler, import `mountPhone` from `@voipappz/phone/embed`. Pass the same options and call callbacks shown below. The standalone embed waits for **Sign in** by default. Pass `autoConnect: true` to attempt sign-in when it mounts.

### React

```jsx
import { VoipPhone } from '@voipappz/phone';

async function getPhoneToken() {
  const response = await fetch('/api/phone-token', { cache: 'no-store', redirect: 'error' });
  if (!response.ok) {
    const error = new Error('Could not sign in to the phone');
    error.status = response.status;
    throw error;
  }
  return response.json();
}

export function SupportPhone() {
  return <VoipPhone getPhoneToken={getPhoneToken} />;
}
```

Render the phone in the signed-in area of your app and unmount it when the user logs out or switches devices. For server-rendered apps, put the phone inside a client component.

### shadcn components

For an app built on [shadcn/ui](https://ui.shadcn.com) and Tailwind, such as a CRM, the phone also comes as separate components that the shadcn CLI copies into your source tree. They are built from your own `Button`, `Input` and `Badge`, so they take your theme, and they do not need Material UI. Try them on the [shadcn example page](https://voipappz.github.io/phone/shadcn.html).

```sh
npx shadcn@latest add https://voipappz.github.io/phone/r/phone.json
```

That adds the whole phone panel and the pieces it is made of under `components/voipappz/`, and installs `@voipappz/phone` from GitHub. To add one piece, replace `phone` with its name.

| Component | File | What it does |
| --- | --- | --- |
| `Phone` | `phone` | The whole phone in one panel |
| `CallButton` | `call-button` | Click to call a number from any record |
| `IncomingCall` | `incoming-call` | Announces a ringing call with Answer and Decline |
| `CallControls` | `call-controls` | The current call, its timer, mute, hold, hang up |
| `Dialpad` | `dialpad` | Number entry and Call; sends keypad tones during a call |
| `TransferControl` | `transfer-control` | Blind transfer of the connected call |
| `PhoneConnectButton` | `phone-connect-button` | Sign in and sign out |
| `PhoneStatus` | `phone-status` | Registration state, including do not disturb |
| `PhoneError` | `phone-error` | The latest sign-in, connection or call error |

Mount one provider in your signed-in app shell and place the components anywhere below it:

```tsx
import { VoipPhoneProvider } from '@voipappz/phone/headless';
import { Phone } from '@/components/voipappz/phone';
import { CallButton } from '@/components/voipappz/call-button';

<VoipPhoneProvider getPhoneToken={getPhoneToken}>
  <CallButton number={contact.phone} />
  <Phone />
</VoipPhoneProvider>
```

`@voipappz/phone/headless` exports `VoipPhoneProvider`, `useVoipPhone` and the default options, with TypeScript types and no Material UI. The components are yours once copied: edit the markup and translate the text in place. Attended transfer and do-not-disturb controls are not included as components; build them on `useVoipPhone()`.

## Customize the integration

| Prop | Usage |
| --- | --- |
| `autoConnect` | Set to `false` to wait for the user to select **Sign in**. Defaults to `true`. |
| `alerts` | Set to `false` to disable ringtone, ringback, and browser notifications. Defaults to `true`. |
| `diagnostics` | Show the diagnostics panel and report download. Defaults to `false`. |
| `labels`, `sx` | Override widget text and Material UI styles. `labels.status` accepts per-status overrides. |
| `options` | Configure SIP transport, WebRTC ICE, registration, and reconnect behavior. See below. |
| `onIncomingCall`, `onCallEnded` | Receive the call object for those lifecycle events. |
| `onError` | Receive errors fetching or parsing the phone token. The phone UI also displays SIP and media errors. |

For a phone that stays connected across routes, mount one `VoipPhoneProvider` in your signed-in app shell. Render `<VoipPhone />` inside it and use `useVoipPhone()` from other components to read state or place calls. Pass the token callback and connection options to the provider.

### SIP.js settings

Pass connection settings to `mountPhone`, `VoipPhone`, or `VoipPhoneProvider` through `options`. The phone uses `wssUrl` for SIP.js transport when the token omits the endpoint and forwards `iceServers` to the WebRTC peer connection. The token supplies the SIP username, password, and domain.

```jsx
<VoipPhone
  getPhoneToken={getPhoneToken}
  options={{
    wssUrl: 'wss://sip.example.com:8443',
    iceServers: [{ urls: ['stun:stun.example.com:3478'] }],
    registerExpires: 300,
    reconnectMax: 5,
    reconnectDelayMs: 3000,
  }}
/>
```

Replace the example hosts with your deployment’s endpoints. `registerExpires` sets the requested SIP registration lifetime in seconds. `reconnectMax` and `reconnectDelayMs` control the phone’s reconnect attempts. Set `logLevel` to `debug` to enable SIP.js console logs during development. To apply new connection settings immediately, reconnect the phone.

### Security defaults

- Keep API credentials on your authenticated backend. Resolve the device from the signed-in user's session and serve the token over HTTPS with `Cache-Control: no-store`. Serve the phone over HTTPS and configure the SIP gateway with `wss://`. Plain `ws://` is allowed only between loopback hosts for local development.
- The widget disconnects, stops capture, and clears its SIP credentials when a token expires or the token endpoint denies access. Unmount the phone when the host app signs out. Enforce SIP credential expiry and revocation at the gateway as well. The current VoipAppz token contains a reusable device password until that password is rotated or revoked.
- The phone requests microphone access when placing or answering a call or running the explicit microphone check. Set `options.autoAnswer` to `true` only when your SIP gateway authorizes and controls the auto-answer header. The default is `false`.
- SIP.js message tracing and configuration dumps are disabled. Use the **Diagnostics** report when sharing information with support.

In production, restrict your page's Content Security Policy `connect-src` to the backend and WebSocket origins the app uses.

## Run the example app locally

```sh
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite. The [React example](example/main.jsx) shows the embed and its SIP options. The [plain HTML example](example/embed.html) at `/embed.html` uses the same local token endpoint.

The **Example** buttons switch between the integrations in [`example/examples.jsx`](example/examples.jsx):

- **Basic**. The widget with SIP options and diagnostics.
- **Click to call**. One `VoipPhoneProvider` with contact buttons that dial through `useVoipPhone()`.
- **Call events**. `onIncomingCall`, `onCallEnded`, and `onError` feeding an on-page log, the hook point for a CRM screen-pop.
- **Hebrew labels**. `labels` and `sx` overrides in a right-to-left container.

The [Pages workflow](.github/workflows/pages.yml) publishes the same app to GitHub Pages on each push to `main`. Enable it once under **Settings → Pages → Source: GitHub Actions**. The hosted page has no backend, so it starts in **User login** mode. If your SIP gateway checks WebSocket origins, allow the Pages origin.

### Deploy the example to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fvoipappz%2Fphone&project-name=voipappz-phone&repository-name=voipappz-phone)

The button clones this repo and deploys the example app as a static site ([`vercel.json`](vercel.json)). It needs no environment variables: the page starts in **User login** mode, where each visitor signs in with their own VoipAppz username and password. The deployment has no `/api/phone-token` route on purpose. The [example route](example/phone-token-route.js) serves one configured device without checking who is asking, so on a public URL it would hand that device's SIP credentials to anyone. To serve tokens from your own deployment, add a route behind your app's sign-in first.

- **Local backend**. Copy [`example/.env.example`](example/.env.example) to `.env.local` in the repository root. Fill in your HTTPS VoipAppz API origin, an API bearer token with access to the device, and the device UUID. Restart the dev server and select **Sign in**. The [example backend](example/phone-token-route.js) serves one configured device on localhost and fetches a fresh token on each request. In a deployed app, use an authenticated backend that resolves the device from the signed-in user.
- **User login**. Enter the VoipAppz server address and a user's username and password, select **Use this user**, and then **Sign in**. The page logs in from the browser, fetches the phone token for that user's extension, and logs out again ([`example/login-phone-token.js`](example/login-phone-token.js)). This is for the demo only: in your app, keep the exchange on your backend. Users that require a one-time code are not supported.
- **Manual token**. Paste a phone token or a backend token endpoint URL, select **Use token source**, and then **Sign in**. A pasted token is suitable for a short test. An endpoint can supply fresh tokens automatically.

Verifying a call requires a VoipAppz device and browser microphone. Run `npm run build:example` to build the frontend into `example/dist`. A deployment of that build needs its own `/api/phone-token` route to use **Local backend** mode. Run `npm pack` to build a tarball for testing the package in another app.

### Verify SIP registration before calling

1. Request a fresh token from `GET /api/devices/{deviceUuid}/phone` using an authorized VoipAppz API account. One WebRTC test device is enough to verify registration. This path works without a portal user login.
2. Run `npm run dev` and open the local URL. Select **Manual token**, paste the returned `token`, select **Use token source**, then **Sign in**.
3. Wait for **Ready** beside the device name. The widget shows this when SIP.js emits `RegistererState.Registered` after accepting the registrar's response to `REGISTER`. If the phone stays on **Connecting** or shows **Not registered** or **Connection failed**, check the token, SIP WebSocket endpoint, and registrar response before dialing.

For a protocol-level check, open the browser's Developer Tools before signing in. Under **Network → WS**, select the SIP WebSocket and look for the `200 OK` response whose `CSeq` matches the `REGISTER`. Treat the WebSocket messages as sensitive test data.

In a React integration, read `const { connected, status, lastError } = useVoipPhone()` from a component inside `VoipPhoneProvider`. Enable your call controls when `connected` is `true`, which corresponds to `status === 'registered'`. In the built-in widget, the **Call** button also requires a destination number.

### Debug registration and audio

The React and plain HTML examples have **Diagnostics** enabled. To enable it in your own integration, render `<VoipPhone getPhoneToken={getPhoneToken} diagnostics />` or pass `diagnostics: true` to `mountPhone`.

1. Before dialing, open **Diagnostics** and check **Phone token**, **SIP WebSocket**, and **SIP.js registration**. A healthy sign-in shows `accepted`, `Connected`, and `Registered`. **Initial REGISTER response** shows the final SIP response code when SIP.js reports it.
2. Select **Check microphone** before a call to verify browser capture permission and availability. Capture stops as soon as the check finishes.
3. Make an internal test call and leave **Diagnostics** open. While the call is active, compare sent and received audio packet counts on both phones. The panel also shows ICE state, inbound packet loss and jitter, and round-trip time when the browser reports them. A missing measurement is shown as `—`.
4. Select **Download report** while the problem is visible. The JSON report includes connection states and numeric measurements and stays local until you share it. It excludes phone numbers, tokens, credentials, raw SIP messages, ICE addresses, and audio recordings.

For a custom React UI, read `getDiagnostics` from `useVoipPhone()` during render and call `await getDiagnostics()` from an event handler to get a snapshot. The widget samples every two seconds while its panel is open.

## End-to-end tests

GitHub Actions runs the unit tests, example build, and Chromium smoke test on pull requests and pushes to `main`. The smoke test loads the built standalone module and checks token fetching, the denied-access state, and teardown. It uses no VoipAppz credentials.

```sh
npm ci
npx playwright install chromium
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

For a local live run, put the same keys in a git-ignored `.env.e2e` file and run `npm run test:e2e:live`. After source edits, run `npm run build` to refresh the bundle that both suites load.

## Set it up with a coding agent

This repo has an agent skill, [`skills/voipappz-phone`](skills/voipappz-phone/SKILL.md), that covers the token route, the React and plain-JavaScript embeds, click to call, the hook API, and verification. Install it into **your app's repository** with:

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
3. Put the phone in the signed-in area. Use VoipPhone in React 19 or mountPhone
   from @voipappz/phone/embed in plain JavaScript. Fetch a fresh phone token
   through getPhoneToken, and tear down the phone when the user signs out.
4. Use the SIP connection options in the guide if this deployment needs a WSS
   fallback or custom ICE servers. Keep API credentials in server environment
   variables and use placeholders in code and documentation.
5. Run the app's tests and build. Verify the signed-out and token error states,
   then tell me how to verify an inbound and outbound call with a test device.
```
