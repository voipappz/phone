import type { VoipPhoneProviderProps } from './index';

export type MountPhoneOptions = Omit<VoipPhoneProviderProps, 'children'> & {
  /** "dark" shows the dark panel. Defaults to "light". */
  theme?: 'light' | 'dark';
  /** Show the diagnostics panel under the phone. */
  diagnostics?: boolean;
};

/**
 * Renders the phone in `container`, inside a shadow root, in any web page.
 * `autoConnect` defaults to false here: the user selects Sign in.
 */
export function mountPhone(container: Element, options: MountPhoneOptions): { destroy(): void };
