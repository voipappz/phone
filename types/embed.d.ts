import type { VoipPhone, VoipPhoneProviderProps } from './index.js';

export type MountPhoneOptions = Omit<VoipPhoneProviderProps, 'children'> & {
  /** "dark" shows the dark panel. Defaults to "light". */
  theme?: 'light' | 'dark';
  /** The Diagnostics button in the phone header. Default true; false removes it. */
  diagnostics?: boolean;
  /**
   * No card of its own: no border, rounding or background, and the full width of your container.
   * For a host panel or drawer that already frames the phone. Give that panel the theme's colour
   * (dark: #1b2430, light: white).
   */
  flush?: boolean;
  /** For a page whose Content Security Policy allows styles by nonce. */
  styleNonce?: string;
};

/**
 * Renders the phone in `container`, in an element of its own with a shadow root, in any web page.
 * What the container already holds is left alone. Call it from the frame that holds the container.
 * `autoConnect` defaults to false here: the user selects Sign in.
 */
export function mountPhone(container: Element, options: MountPhoneOptions): MountedPhone;

export interface MountedPhone {
  /** What `useVoipPhone()` returns inside the embed: state and actions. Null until the phone's first render. */
  getPhone(): VoipPhone | null;
  /** Calls `listener` with each new phone state. Returns a function that stops it. */
  subscribe(listener: (phone: VoipPhone) => void): () => void;
  destroy(): void;
}
