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

The standalone browser module includes its dependencies. For the React component, use the host app’s React and React DOM 19 and install the UI peers if your app does not already provide them.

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
      const response = await fetch('/api/phone-token');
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
  const response = await fetch('/api/phone-token');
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

## Customize the integration

| Prop | Usage |
| --- | --- |
| `autoConnect` | Set to `false` to wait for the user to select **Sign in**. Defaults to `true`. |
| `alerts` | Set to `false` to disable ringtone, ringback, and browser notifications. Defaults to `true`. |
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

## Run the example app locally

```sh
npm ci
npm test
npm run dev
```

Open the local URL printed by Vite. The [React example](example/main.jsx) shows the embed and its SIP options. The [plain HTML example](example/embed.html) at `/embed.html` uses the same local token endpoint.

- **Local backend**. Copy [`example/.env.example`](example/.env.example) to `.env.local` in the repository root. Fill in your HTTPS VoipAppz API origin, an API bearer token with access to the device, and the device UUID. Restart the dev server and select **Sign in**. The [example backend](example/phone-token-route.js) serves one configured device on localhost and fetches a fresh token on each request. In a deployed app, use an authenticated backend that resolves the device from the signed-in user.
- **Manual token**. Paste a phone token or a backend token endpoint URL, select **Use token source**, and then **Sign in**. A pasted token is suitable for a short test. An endpoint can supply fresh tokens automatically.

Verifying a call requires a VoipAppz device and browser microphone. Run `npm run build:example` to build the frontend into `example/dist`. A deployment of that build needs its own `/api/phone-token` route to use **Local backend** mode. Run `npm pack` to build a tarball for testing the package in another app.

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

For a local live run, put the same keys in a git-ignored `.env.e2e` file and run `npm run test:e2e:live`. After source edits, run `npm run build` to refresh the bundle that both suites load.

## Embed with Claude Code

Open a terminal in **your app’s repository**, run `claude`, and paste the prompt below. If your app installs from a private registry or uses a package tarball, give Claude its registry name or local tarball path. Configure credentials in your app’s server environment or secret manager. [Claude Code quickstart](https://code.claude.com/docs/en/quickstart)

```text
Add the VoipAppz browser phone to this app. Read the integration guide at
https://github.com/voipappz/phone first. If you cannot access it, ask me for
the README or the local checkout path.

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
