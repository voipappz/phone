// Types for '@voipappz/phone'. Hand-written: keep in step with
// src/VoipPhoneProvider.jsx and the object src/sip/useSipPhone.js returns.
import type { ReactNode } from 'react';

export type PhoneStatus = 'idle' | 'connecting' | 'registered' | 'unregistered' | 'reconnecting' | 'failed';

export interface PhoneCall {
  id: string;
  direction: 'inbound' | 'outbound';
  remote: string;
  state: 'ringing' | 'connecting' | 'active' | 'ended';
  connectedAt?: number;
  failureReason?: string;
}

export interface PhoneOptions {
  wssUrl?: string;
  iceServers?: RTCIceServer[];
  registerExpires?: number;
  reconnectMax?: number;
  reconnectDelayMs?: number;
  logLevel?: 'error' | 'warn' | 'log' | 'debug';
  autoAnswer?: boolean;
}

export interface VoipPhoneProviderProps {
  /**
   * Returns the phone token, or your token route's JSON. Throw an error with a `status` on failure.
   * Leave it out only when your app manages sign-in itself with `register` and `unregister`.
   */
  getPhoneToken?: () => string | { token: string } | Promise<string | { token: string }>;
  options?: PhoneOptions;
  /** Sign in on mount. Default true. */
  autoConnect?: boolean;
  /** Ringtone, ringback and browser notifications. Default true. */
  alerts?: boolean;
  onIncomingCall?: (call: PhoneCall) => void;
  onCallEnded?: (call: PhoneCall) => void;
  onError?: (error: Error) => void;
  children?: ReactNode;
}

export interface VoipPhone {
  status: PhoneStatus;
  /** True when status is 'registered': calls can be placed and received. */
  connected: boolean;
  account: { username: string; displayName: string; deviceUuid: string | null; tokenExp: number } | null;
  call: PhoneCall | null;
  muted: boolean;
  held: boolean;
  doNotDisturb: boolean;
  networkAvailable: boolean;
  lastError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  /**
   * For an app that manages sign-in itself (no `getPhoneToken`, `autoConnect={false}`): register with SIP
   * credentials it already holds, and unregister. Do not mix with `signIn` and `signOut`.
   */
  register: (
    credentials: { username: string; password: string; domain?: string; displayName?: string },
    overrides?: PhoneOptions & { domain?: string },
  ) => Promise<void>;
  unregister: () => Promise<void>;
  /** The current transfer, if any, and the consult call of an attended transfer. */
  transfer: { kind: string; target: string; phase: string; code?: number; reason?: string } | null;
  consult: PhoneCall | null;
  startAttendedTransfer: (target: string) => Promise<void>;
  completeAttendedTransfer: () => Promise<void>;
  cancelAttendedTransfer: () => Promise<void>;
  /** Recent SIP log entries, newest last. */
  logs: { ts: number; level: string; category: string; content: string }[];
  clearLogs: () => void;
  dial: (target: string) => Promise<void>;
  answer: () => Promise<void>;
  hangup: () => Promise<void>;
  sendDtmf: (digit: string) => void;
  setMuted: (muted: boolean) => void;
  setHeld: (held: boolean) => Promise<void>;
  setDoNotDisturb: (on: boolean) => void;
  transferBlind: (target: string) => Promise<void>;
  /** A snapshot of connection and audio state. Holds no numbers, tokens, credentials or addresses. */
  getDiagnostics: () => Promise<PhoneDiagnosticsReport>;
}

export interface PhoneDiagnosticsReport {
  reportVersion: number;
  sampledAt: string;
  tokenState: string;
  status: PhoneStatus;
  networkAvailable: boolean;
  secureContext: boolean | null;
  webRtcAvailable: boolean;
  microphoneApiAvailable: boolean;
  transportState: string | null;
  registererState: string | null;
  initialRegisterResponseCode: number | null;
  media: {
    peerState: string | null;
    iceState: string | null;
    packetsSent: number | null;
    packetsReceived: number | null;
    packetLossPercent: number | null;
    jitterMs: number | null;
    roundTripMs: number | null;
  } | null;
}

export type MicrophoneCheck = 'available' | 'unavailable' | 'permission-denied' | 'failed';

export function VoipPhoneProvider(props: VoipPhoneProviderProps): ReactNode;
export function useVoipPhone(): VoipPhone;
export const DEFAULT_OPTIONS: Required<Pick<PhoneOptions, 'registerExpires' | 'logLevel' | 'reconnectMax' | 'reconnectDelayMs' | 'autoAnswer'>>;
export const DEFAULT_ICE_SERVERS: RTCIceServer[];
/** Opens the microphone briefly to confirm capture works, then releases it. */
export function checkMicrophone(): Promise<MicrophoneCheck>;

/** What a cable notification asks for. */
export type CableNotification =
  | { kind: 'tab'; url: string }
  | { kind: 'call'; event: 'ringing' | 'answer' | 'hangup'; call: Record<string, unknown> | undefined }
  | { kind: 'other'; data: unknown };

export interface VoipCableOptions {
  /** The VoipAppz API origin, e.g. https://switch.example. The socket goes to wss://<host>/cable. */
  origin?: string;
  /** A cable URL, when it is not <origin>/cable. */
  url?: string;
  /** The user's session token, as POST /auth/user_qr_login or /auth/user_login returns it. */
  token?: string | null;
  userUuid?: string | null;
  onNotification?: (notification: CableNotification) => void;
  /** Raw messages of the user's StateChannel. */
  onState?: (message: unknown) => void;
}

/**
 * Live events for the signed-in user over a VoipAppz node's ActionCable: calls
 * ringing, answered and hung up, screen pops, state changes. Optional, and
 * separate from VoipPhoneProvider. `ready` means events are flowing.
 */
export function useVoipCable(options: VoipCableOptions): { status: 'off' | 'connecting' | 'connected' | 'ready' | 'refused' };
