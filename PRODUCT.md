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

- Three ways in: the `VoipPhone` React component (Material UI), the standalone `mountPhone` module for plain HTML, and separate shadcn components copied into the host app (`registry/`, for apps such as a CRM built on shadcn/ui). `VoipPhoneProvider` and `useVoipPhone()` let a host build its own controls (click to call).
- Sign-in is by phone token only. API credentials never reach the browser; the token must not be logged or stored.
- Needs HTTPS (or localhost), a `wss://` SIP endpoint and microphone permission.
- Every word on the widget is replaceable through `labels`; styling is overridable through `sx`. A Hebrew, right-to-left example exists, but Hebrew/RTL was not confirmed as a fixed requirement.
- The widget is currently built on Material UI 7. This is a fact of the implementation, not a confirmed commitment.
- Terminology in use: phone token, device, extension, Sign in / Sign out, Ready, Diagnostics.
- Undecided: whether the GitHub site should be more than the example switcher (for instance a landing page).

## Brand Commitments

- **Blends into host apps.** The widget stays neutral and themeable so it fits inside any customer's application.
- **Matches the VoipAppz app by default.** Out of the box the widget should look like the phone in the VoipAppz console; the host can then restyle it.
- Name: "VoipAppz Browser Phone", package `@voipappz/phone`.

## Evidence on Hand

- Working example site with a real sign-in and real calls: https://voipappz.github.io/phone/ (`example/`).
- Widget screenshot: `docs/phone-preview.png`.
- Live tests against a real VoipAppz switch (`test/e2e/login.spec.js`, `test/e2e/live.spec.js`).
- The reference phone UI to match: `~/voipappz/app/src/components/Phone/` and that app's theme.
- No customer names, testimonials, usage numbers, pricing or benchmarks exist here. Do not invent them.

## Product Principles

1. **The agent's call comes first.** Nothing in the phone may slow down answering, dialling or hanging up.
2. **A guest in someone else's app.** The phone takes its place quietly and yields to the host's layout, theme and language.
3. **One look across VoipAppz.** By default the embedded phone and the console phone are recognisably the same product.
4. **Integration is a short, safe path.** One token route, one component; credentials stay on the server.
5. **State is always legible.** Signed out, connecting, ready, ringing, on a call and failed are each unmistakable at a glance.
