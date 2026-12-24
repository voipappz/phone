# VoipAppz Browser Phone

WebRTC softphone: the package is the engine (`VoipPhoneProvider`, `useVoipPhone`), and the UI is shadcn/ui components that React hosts copy in with the shadcn CLI. Any other page uses the standalone embed (`mountPhone`, `embed/embed.tsx`), which bundles the same components in a shadow root. There is no Material UI widget (removed 2026-12-23).

**Integrating the phone into another app?** Follow the skill at [`skills/voipappz-phone/SKILL.md`](skills/voipappz-phone/SKILL.md). It ships in the npm package and installs with `npx skills add voipappz/phone --skill voipappz-phone`.

## Commands

Node 22 is required (`mise.toml`). If `node -v` is older, prefix commands with `mise exec --`; on Node 20 vitest fails to start.

- `npm test`: unit tests (vitest, jsdom), for `src/`, `example/` and `registry/`
- `npm run typecheck`: `tsc` over the shadcn components and `types/`
- `npm run dev`: example app with a local token route (reads `.env.local`, see `example/.env.example`)
- `npm run build`: the engine and the standalone embed into `dist/`
- `npm run build:example`: shadcn registry JSON into `example/public/r`, then the example app into `example/dist` (what GitHub Pages serves)
- `npm run test:e2e`: Chromium smoke test against the built example, no credentials; run `npm run build:example` first
- `bash test/consumer.sh`: installs the components into a brand-new shadcn app and builds it (about 3 minutes, needs network; CI runs it)
- `npm run test:e2e:login`: one real user signs in and dials, needs `PHONE_E2E_LOGIN_EMAIL` and `PHONE_E2E_LOGIN_PASSWORD` in `.env.e2e`
- `npm run test:e2e:live`: real call between two users, needs `.env.e2e`

## Layout

- `src/VoipPhoneProvider.jsx`: token sign-in, renewal, context. Its tests render it through the shadcn `Phone`.
- `src/sip/useSipPhone.js`: the SIP.js engine. Unit tests mock it; only the live e2e exercises it.
- `src/cable.js`: `useVoipCable`, the optional ActionCable client for live call events (contract: the Chrome extension's `CABLE_CONTRACT.md`).
- `embed/embed.tsx`: `mountPhone`, built by `vite.embed.config.js` into one module; `example/public/embed.html` is its plain-HTML demo. Types in `types/embed.d.ts`.
- `example/frame.tsx` (`frame.html`): the phone as a page for an `<iframe>`, with sign-in inside it and `postMessage` commands and events; `example/public/iframe.html` is its demo host page, and `example/public/integrate.html` is a complete integration example that displays its own code and the framework versions in `example/public/frameworks/` (React with Material UI, Vue, Angular; not built or tested here), and `example/public/phone.js` is the one-line installer that adds the iframe and `window.VoipAppz` (including `VoipAppz.signIn(getPhoneToken)`, the token hand-over for a page that already knows its user).
- `src/token.js`: phone-token parsing. `src/index.js`: the public API; its types are hand-written in `types/index.d.ts`.
- `example/`: `index.html` is the site's central page (instructions, examples, LLM prompt, help; static HTML). The CRM-style example page is `crm.html` (`main.tsx`), example token route, `public/llms.txt` (an index that links to the skill). The e2e server serves its build.
- `registry/components/voipappz/`: the shadcn components (TSX), listed in `registry.json` and installed by consumers with the shadcn CLI. `registry/components/ui/` and `registry/lib/` are dev copies of shadcn primitives, not shipped.
- `skills/voipappz-phone/`: the integration skill for coding agents.

## Rules

- Never commit or log phone tokens, SIP passwords or API credentials. Env files are git-ignored; keep it that way.
- When a prop, hook field or component changes, update `README.md` and `skills/voipappz-phone/SKILL.md` in the same change.
- Public API is what `src/index.js` and `embed/embed.tsx` export. Keep additions out unless asked.
- The shadcn components keep plain English strings: the host owns the copied file and translates it there.
- A hook field or provider prop change also needs `types/index.d.ts` updated.
- In the shadcn components every non-submit `Button` has `type="button"`, and files import each other with relative paths.
