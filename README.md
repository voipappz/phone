# VoipAppz Phone for React

Embed a WebRTC softphone in a React 19 app. The widget handles registration, inbound and outbound calls, mute, hold, keypad tones, and blind transfer. Your backend supplies a phone token for the signed-in user.

## 1. Install

Install the package from the registry where your team distributes it, along with the UI peers if your app does not already provide them.

```sh
npm install @voipappz/phone @mui/material @emotion/react @emotion/styled
```

The package uses the host app’s React and React DOM 19. Serve your app over HTTPS in production. `localhost` also works for development. The browser needs microphone access and connectivity to the SIP WebSocket endpoint.

## 2. Add a phone-token endpoint

Expose an authenticated, same-origin route such as `GET /api/phone-token` in your app. On the server, resolve the signed-in user’s assigned device, call `GET /api/devices/{deviceUuid}/phone` on VoipAppz, and return `{ "token": "…" }` with `Cache-Control: no-store`. Return an appropriate HTTP error if the user cannot use the device. Keep your VoipAppz API credentials on the server.

The widget calls this endpoint on sign-in and before the token expires. Use a fresh token on each successful request. A phone token contains readable SIP credentials, so keep it out of logs, URLs, and persistent browser storage. The token expiry controls renewal in the widget. SIP credential rotation and revocation are managed separately on VoipAppz.

## 3. Render the phone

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
| `options.wssUrl` | Supply the SIP `wss://` endpoint if the token omits it. |
| `options.iceServers` | Supply your STUN or TURN servers when the network requires them. |
| `onIncomingCall`, `onCallEnded` | Receive the call object for those lifecycle events. |
| `onError` | Receive errors fetching or parsing the phone token. The phone UI also displays SIP and media errors. |

For a phone that stays connected across routes, mount one `VoipPhoneProvider` in your signed-in app shell. Render `<VoipPhone />` inside it and use `useVoipPhone()` from other components to read state or place calls. Pass the token callback and connection options to the provider.

## Run this repository locally

```sh
npm ci
npm test
npm run dev
```

The example accepts a phone token for a short manual smoke test or a token endpoint URL for automatic renewal. It takes a real VoipAppz device and browser microphone to verify a call. Use `npm pack` to build a tarball for testing in another app before registry distribution.
