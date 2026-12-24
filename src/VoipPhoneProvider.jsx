// VoipPhoneProvider: one phone for your whole app. Mount it once, high in the
// tree (above your router), so the registration and a live call survive page
// navigation. Read it anywhere with useVoipPhone().
//
// It needs ONE thing from you: getPhoneToken, an async function that returns
// the phone token your backend got from GET /api/devices/:uuid/phone (the
// token string, or that endpoint's whole JSON). It is called to sign in and
// again shortly before each token expires.
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from 'react';
import { useSipPhone } from './sip/useSipPhone.js';
import { useCallAlerts } from './sip/useCallAlerts.js';
import {
  isPermanentTokenError, MAX_TIMEOUT_MS, refreshDelayMs, settingsFromToken, tokenFrom, withRetry,
} from './token.js';

export const VoipPhoneContext = createContext(null);

export function useVoipPhone() {
  const ctx = useContext(VoipPhoneContext);
  if (!ctx) throw new Error('useVoipPhone must be used inside <VoipPhoneProvider>');
  return ctx;
}

// A renewal retries after this long when it failed for a reason that may pass.
const RENEW_RETRY_MS = 30000;

export function VoipPhoneProvider({
  getPhoneToken,
  options,
  autoConnect = true,
  alerts = true,
  onIncomingCall,
  onCallEnded,
  onError,
  children,
}) {
  // The engine reads its options when it builds the connection. Keep the object
  // stable while its content is, so an inline `options={{...}}` does not rebuild
  // the phone on every render of your component.
  const optionsKey = JSON.stringify(options || {});
  const stableOptions = useMemo(() => options || {}, [optionsKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const phone = useSipPhone(stableOptions);
  const { getDiagnostics: getSipDiagnostics, register: registerSip, unregister: unregisterSip } = phone;

  const [account, setAccount] = useState(null); // { username, displayName, deviceUuid, tokenExp }
  const [tokenError, setTokenError] = useState('');

  // Latest callbacks, so passing new functions each render changes nothing.
  const props = useRef({});
  props.current = { getPhoneToken, onIncomingCall, onCallEnded, onError };

  const genRef = useRef(0);       // bumped by every sign-in and sign-out
  const timer = useRef(null);
  const expiryTimer = useRef(null);
  const settingsRef = useRef(null);
  const tokenState = useRef('idle');
  const inFlight = useRef(false);
  const failed = useRef(false);   // the last sign-in failed: don't auto-retry it
  const heldOff = useRef(false);  // signOut() was called: don't auto sign in

  const stopRenewal = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const fail = useCallback((err, fallback) => {
    const message = err?.message || fallback;
    setTokenError(message);
    props.current.onError?.(err instanceof Error ? err : new Error(message));
  }, []);

  const clearAuthorization = useCallback((nextTokenState) => {
    heldOff.current = true;
    genRef.current += 1;
    inFlight.current = false;
    stopRenewal();
    clearTimeout(expiryTimer.current);
    settingsRef.current = null;
    tokenState.current = nextTokenState;
    setAccount(null);
    return unregisterSip();
  }, [stopRenewal, unregisterSip]);

  const revoke = useCallback((message) => {
    void clearAuthorization('failed').catch(() => {});
    fail(new Error(message), message);
  }, [clearAuthorization, fail]);

  const acceptSettings = useCallback((settings) => {
    settingsRef.current = settings;
    setAccount({
      username: settings.username, displayName: settings.displayName,
      deviceUuid: settings.deviceUuid, tokenExp: settings.tokenExp,
    });
    clearTimeout(expiryTimer.current);
    const remaining = () => settings.tokenExp * 1000 - Date.now();
    const expire = () => {
      if (settingsRef.current !== settings) return;
      const delay = remaining();
      if (delay > 0) expiryTimer.current = setTimeout(expire, Math.min(delay, MAX_TIMEOUT_MS));
      else revoke('Phone access expired. Sign in again.');
    };
    expiryTimer.current = setTimeout(expire, Math.min(Math.max(0, remaining()), MAX_TIMEOUT_MS));
  }, [revoke]);

  const fetchSettings = useCallback(async (gen) => {
    tokenState.current = 'requesting';
    try {
      const result = await withRetry(() => props.current.getPhoneToken(), {
        shouldStop: () => gen !== genRef.current,
      });
      const settings = settingsFromToken(tokenFrom(result));
      if (gen === genRef.current) tokenState.current = 'accepted';
      return settings;
    } catch (error) {
      if (gen === genRef.current) tokenState.current = 'failed';
      throw error;
    }
  }, []);

  const register = useCallback((s) => registerSip(
    { username: s.username, password: s.password, domain: s.domain, displayName: s.displayName },
    { domain: s.domain, ...(s.wssUrl && { wssUrl: s.wssUrl }) },
  ), [registerSip]);

  const scheduleRenewal = useCallback((gen, exp) => {
    if (gen !== genRef.current) return;
    stopRenewal();
    const run = async () => {
      if (gen !== genRef.current) return;
      try {
        const next = await fetchSettings(gen);
        if (gen !== genRef.current) return;
        const prev = settingsRef.current;
        acceptSettings(next);
        setTokenError('');
        // Same account on the same server: the registration carries on. A
        // rotated password or a moved server needs a new registration.
        if (['username', 'password', 'domain', 'wssUrl'].some((k) => next[k] !== prev?.[k])) await register(next);
        scheduleRenewal(gen, next.tokenExp);
      } catch (err) {
        if (gen !== genRef.current) return;
        if (isPermanentTokenError(err)) {
          revoke('Phone access was denied. Sign in again.');
        } else {
          fail(err, 'Could not renew the phone sign-in');
          timer.current = setTimeout(run, RENEW_RETRY_MS);
        }
      }
    };
    timer.current = setTimeout(run, refreshDelayMs(exp));
  }, [acceptSettings, fail, fetchSettings, register, revoke, stopRenewal]);

  const signIn = useCallback(async () => {
    if (!props.current.getPhoneToken) throw new Error('VoipPhoneProvider needs a getPhoneToken function to sign in');
    const gen = ++genRef.current;
    stopRenewal();
    heldOff.current = false;
    inFlight.current = true;
    setTokenError('');
    try {
      const s = await fetchSettings(gen);
      if (gen !== genRef.current) return;
      acceptSettings(s);
      failed.current = false;
      await register(s);
      scheduleRenewal(gen, s.tokenExp);
    } catch (err) {
      if (gen === genRef.current) {
        if (settingsRef.current && isPermanentTokenError(err)) {
          revoke('Phone access was denied. Sign in again.');
        } else {
          failed.current = true;
          fail(err, 'Could not sign the phone in');
        }
      }
      throw err;
    } finally {
      if (gen === genRef.current) inFlight.current = false;
    }
  }, [acceptSettings, fail, fetchSettings, register, revoke, scheduleRenewal, stopRenewal]);

  const signOut = useCallback(() => {
    setTokenError('');
    return clearAuthorization('idle');
  }, [clearAuthorization]);

  useEffect(() => () => {
    genRef.current += 1;
    inFlight.current = false;
    stopRenewal();
    clearTimeout(expiryTimer.current);
  }, [stopRenewal]);

  // Sign in by itself while idle, unless told not to, signed out on purpose,
  // or the last attempt failed (a refused token must not storm your backend).
  useEffect(() => {
    if (!autoConnect || phone.status !== 'idle' || inFlight.current || heldOff.current || failed.current) return;
    signIn().catch(() => { /* reported through lastError and onError */ });
  }, [autoConnect, phone.status, signIn]);

  // Ringtone, ringback and the hidden-tab notification.
  useCallAlerts(alerts ? phone.call : null);

  // onIncomingCall once per ringing inbound call; onCallEnded once per call.
  const announced = useRef({ incoming: null, ended: null });
  useEffect(() => {
    const call = phone.call;
    if (!call) return;
    if (call.direction === 'inbound' && call.state === 'ringing' && announced.current.incoming !== call.id) {
      announced.current.incoming = call.id;
      props.current.onIncomingCall?.(call);
    }
    if (call.state === 'ended' && announced.current.ended !== call.id) {
      announced.current.ended = call.id;
      props.current.onCallEnded?.(call);
    }
  }, [phone.call]);

  const getDiagnostics = useCallback(async () => ({
    reportVersion: 1,
    sampledAt: new Date().toISOString(),
    tokenState: tokenState.current,
    ...await getSipDiagnostics(),
  }), [getSipDiagnostics]);

  const value = useMemo(() => ({
    ...phone,
    account,
    connected: phone.status === 'registered',
    lastError: tokenError || phone.lastError,
    signIn,
    signOut,
    getDiagnostics,
  }), [phone, account, tokenError, signIn, signOut, getDiagnostics]);

  return <VoipPhoneContext.Provider value={value}>{children}</VoipPhoneContext.Provider>;
}
