// Types for '@voipappz/phone/headless'. Hand-written: keep in step with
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
  /** Returns the phone token, or your token route's JSON. Throw an error with a `status` on failure. */
  getPhoneToken: () => string | { token: string } | Promise<string | { token: string }>;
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
  dial: (target: string) => Promise<void>;
  answer: () => Promise<void>;
  hangup: () => Promise<void>;
  sendDtmf: (digit: string) => void;
  setMuted: (muted: boolean) => void;
  setHeld: (held: boolean) => Promise<void>;
  setDoNotDisturb: (on: boolean) => void;
  transferBlind: (target: string) => Promise<void>;
}

export function VoipPhoneProvider(props: VoipPhoneProviderProps): ReactNode;
export function useVoipPhone(): VoipPhone;
export const DEFAULT_OPTIONS: Required<Pick<PhoneOptions, 'registerExpires' | 'logLevel' | 'reconnectMax' | 'reconnectDelayMs' | 'autoAnswer'>>;
export const DEFAULT_ICE_SERVERS: RTCIceServer[];
