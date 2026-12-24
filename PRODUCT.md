# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two audiences, in this order (confirmed 2026-12-23):

1. **Call-center agents** who make and take calls all day in the phone, inside a VoipAppz customer's own web app. They are mid-task in that app (a CRM, a help desk) when a call rings or they need to dial; the phone is a tool beside their real work.
2. **Developers and IT at VoipAppz customers** who evaluate the package on the GitHub site and README, then embed it. Increasingly they hand the integration to a coding agent.

## Product Purpose

`@voipappz/phone` is an embeddable WebRTC softphone for a web page or a React 19 app. It registers to the VoipAppz SIP gateway and handles inbound and outbound calls, mute, hold, keypad tones and transfer. Success for an agent is a call placed or answered without leaving their work; success for a developer is a working phone in their app after adding one token route and one component.

## Positioning

One component, signed in with a short-lived phone token from the customer's own backend, so a customer adds VoipAppz calling to their app without learning SIP. (Confirmed as written.)

## Operating Context

- The phone lives inside someone else's application, usually in a signed-in area, a sidebar or a panel. It is rarely the whole page.
- Agents use it for hours, with a headset, often while reading or typing in the host app. Incoming calls arrive while they are looking elsewhere.
- Developers meet it through the README, the example site (https://voipappz.github.io/phone/), the agent skill (`skills/voipappz-phone/SKILL.md`) and `llms.txt`.
- The same phone engine originated in the VoipAppz console (`~/voipappz/app`), which has its own fuller phone UI (call dock, calls tab, presence, attended transfer).

## Capabilities and Constraints

- shadcn only (decided 2026-12-23, modelled on the Pipecat UI kit): the package is the engine, and the interface is separate shadcn/ui components copied into the host app (`registry/`). The Material UI widget was removed. A standalone embed (`mountPhone`) came back on 2026-12-24, built from the same shadcn components in a shadow root, because the phone must embed in any application, not only shadcn React apps. `VoipPhoneProvider` and `useVoipPhone()` let a host build its own controls (click to call).
- Sign-in is by phone token only. API credentials never reach the browser; the token must not be logged or stored.
- Needs HTTPS (or localhost), a `wss://` SIP endpoint and microphone permission.
- Text and styling are changed by editing the copied component files; they take the host's shadcn theme automatically. There is no Hebrew or right-to-left variant; it was not confirmed as a fixed requirement.
- Terminology in use: phone token, device, extension, Sign in / Sign out, Ready, Diagnostics.
- Undecided: whether the GitHub site should be more than the example switcher (for instance a landing page).

## Brand Commitments

- **Blends into host apps.** The components carry no palette of their own and fit inside any customer's application.
- **Open question:** "matches the VoipAppz app by default" was confirmed earlier on 2026-12-23, but the console is Material UI and the phone is now shadcn only. The components inherit the host's theme instead; whether the console should move to them is undecided.
- Name: "VoipAppz Browser Phone", package `@voipappz/phone`.

## Evidence on Hand

- Working example site with a real sign-in and real calls: https://voipappz.github.io/phone/ (`example/`).
- Phone panel screenshot: `docs/phone-preview.png`.
- Live tests against a real VoipAppz switch (`test/e2e/login.spec.js`, `test/e2e/live.spec.js`).
- The reference phone UI to match: `~/voipappz/app/src/components/Phone/` and that app's theme.
- No customer names, testimonials, usage numbers, pricing or benchmarks exist here. Do not invent them.

## Product Principles

1. **The agent's call comes first.** Nothing in the phone may slow down answering, dialling or hanging up.
2. **A guest in someone else's app.** The phone takes its place quietly and yields to the host's layout, theme and language.
3. **The host's look, not ours.** The components are built from the host's own primitives and are theirs to edit.
4. **Integration is a short, safe path.** One token route, one component; credentials stay on the server.
5. **State is always legible.** Signed out, connecting, ready, ringing, on a call and failed are each unmistakable at a glance.
