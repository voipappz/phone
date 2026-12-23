// The phone engine: a provider and a hook. The UI is the shadcn components in
// registry/, which host apps copy in with the shadcn CLI.
export { VoipPhoneProvider, useVoipPhone } from './VoipPhoneProvider.jsx';
export { DEFAULTS as DEFAULT_OPTIONS, DEFAULT_ICE_SERVERS } from './sip/config.js';
export { checkMicrophone } from './sip/diagnostics.js';
export { useVoipCable } from './cable.js';
