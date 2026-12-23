# VoipAppz Browser Phone

Embeddable WebRTC softphone: `VoipPhone` (React 19 + MUI), `mountPhone` (standalone module), `useVoipPhone` hook.

**Integrating the phone into another app?** Follow the skill at [`skills/voipappz-phone/SKILL.md`](skills/voipappz-phone/SKILL.md). It ships in the npm package and installs with `npx skills add voipappz/phone --skill voipappz-phone`.

## Commands

Node 22 is required (`mise.toml`). If `node -v` is older, prefix commands with `mise exec --`; on Node 20 vitest fails to start.

- `npm test`: unit tests (vitest, jsdom), for `src/` and `example/`
- `npm run dev`: example app with a local token route (reads `.env.local`, see `example/.env.example`)
- `npm run build`: library and standalone embed into `dist/`
- `npm run build:example`: example app into `example/dist` (what GitHub Pages serves)
- `npm run test:e2e`: Chromium smoke test, no credentials; run `npm run build` first
- `npm run test:e2e:live`: real call between two users, needs `.env.e2e`

## Layout

- `src/VoipPhone.jsx`: the widget. `src/VoipPhoneProvider.jsx`: token sign-in, renewal, context.
- `src/sip/useSipPhone.js`: the SIP.js engine. Unit tests mock it; only the live e2e exercises it.
- `src/token.js`: phone-token parsing. `src/embed.jsx`: `mountPhone`.
- `example/`: runnable examples (`examples.jsx`), example token route, `public/llms.txt` (an index that links to the skill).
- `skills/voipappz-phone/`: the integration skill for coding agents.

## Rules

- Never commit or log phone tokens, SIP passwords or API credentials. Env files are git-ignored; keep it that way.
- When a prop, hook field or label changes, update `README.md` and `skills/voipappz-phone/SKILL.md` in the same change.
- Public API is what `src/index.js` and `src/embed.jsx` export. Keep additions out unless asked.
- UI text goes through `DEFAULT_LABELS` so integrators can translate it.
