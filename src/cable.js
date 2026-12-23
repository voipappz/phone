// Live events over a VoipAppz node's ActionCable (`/cable`): calls ringing,
// answered and hung up for the signed-in user, screen pops, and state changes.
// Optional and separate from calling, which runs over SIP. Same contract as the
// VoipAppz Chrome extension: the socket is admitted with the user's session
// token, and the node streams the user that token belongs to.
import { useEffect, useRef, useState } from 'react';
import { sipWebSocketUrl } from './sip/config.js';

// Required: a socket that does not ask for it is dropped before `welcome`,
// which looks exactly like a bad token.
const PROTOCOL = 'actioncable-v1-json';
// The server pings every 3s; two missed pings and the link is treated as dead.
const STALE_AFTER_MS = 7000;
const RETRY_MS = 3000;

// wss://<api host>/cable unless a cable URL is given. Browsers cannot set
// headers on a WebSocket handshake, so the token goes in the query.
export function cableUrl(origin, explicit) {
  const base = (explicit || `${String(origin || '').replace(/\/+$/, '')}/cable`).trim().replace(/^http/, 'ws');
  return sipWebSocketUrl(base); // wss only, or ws between loopback hosts
}

// An identifier is matched by its exact JSON string (the server echoes it back
// verbatim), so key order is part of the identity. Current nodes ignore
// `user_uuid` and stream the token's user; older nodes pick the stream from it.
export function cableIdentifiers(userUuid) {
  return {
    notifications: JSON.stringify({ channel: 'Notifications', user_uuid: userUuid }),
    state: JSON.stringify({ channel: 'StateChannel', scope: 'user', id: userUuid }),
  };
}

export function classifyCableFrame(raw, ids) {
  let frame;
  try { frame = JSON.parse(typeof raw === 'string' ? raw : ''); } catch { return { kind: 'unknown' }; }
  if (!frame || typeof frame !== 'object') return { kind: 'unknown' };
  if (frame.type === 'welcome' || frame.type === 'ping') return { kind: frame.type };
  if (frame.type === 'confirm_subscription') return { kind: 'confirm', identifier: frame.identifier };
  if (frame.type === 'reject_subscription') return { kind: 'reject', identifier: frame.identifier };
  if (frame.type === 'disconnect') return { kind: 'disconnect', reason: frame.reason, reconnect: frame.reconnect !== false };
  if (frame.identifier === ids.notifications) return { kind: 'notification', message: frame.message };
  if (frame.identifier === ids.state) return { kind: 'state', message: frame.message };
  return { kind: 'unknown' };
}

const CALL_EVENTS = { ringing: 'ringing', answer: 'answer', hangup: 'hangup' };

// What a notification asks for. Two payload shapes arrive and both are honoured:
//   legacy:  { action: 'tab:new', url } | { action: 'call:ringing', call }
//   current: { type: 'agent', message: { type: 'ringing', call, screen } }
export function routeCableNotification(data) {
  if (!data || typeof data !== 'object') return { kind: 'other', data };
  if (data.action === 'tab:new' && data.url) return { kind: 'tab', url: data.url };
  const legacy = /^call:(ringing|answer|hangup)$/.exec(data.action || '');
  if (legacy) return { kind: 'call', event: legacy[1], call: data.call };
  const message = data.message;
  if (message && typeof message === 'object' && message.type) {
    const event = CALL_EVENTS[message.type];
    return event ? { kind: 'call', event, call: { ...(message.call || {}), screen: message.screen } } : { kind: 'other', data };
  }
  return { kind: 'other', data };
}

// status: 'off' (nothing to connect with) | 'connecting' | 'connected' (socket
// up, not subscribed) | 'ready' (events are flowing) | 'refused' (the token was
// rejected; it stops until the token changes).
export function useVoipCable({ origin, url, token, userUuid, onNotification, onState } = {}) {
  const [status, setStatus] = useState('off');
  const handlers = useRef({});
  handlers.current = { onNotification, onState };
  const target = token && userUuid ? cableUrl(origin, url) : null;

  useEffect(() => {
    if (!target) { setStatus('off'); return undefined; }
    const ids = cableIdentifiers(userUuid);
    let socket;
    let retry;
    let lastSeen = 0;
    let stopped = false;

    const connect = () => {
      setStatus('connecting');
      lastSeen = Date.now();
      const ws = new WebSocket(`${target}${target.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`, [PROTOCOL]);
      socket = ws;
      ws.onmessage = (event) => {
        if (socket !== ws) return;
        lastSeen = Date.now();
        const frame = classifyCableFrame(event.data, ids);
        if (frame.kind === 'welcome') {
          // Nothing may be sent before welcome.
          setStatus('connected');
          ws.send(JSON.stringify({ command: 'subscribe', identifier: ids.notifications }));
          ws.send(JSON.stringify({ command: 'subscribe', identifier: ids.state }));
        } else if (frame.kind === 'confirm' && frame.identifier === ids.notifications) {
          setStatus('ready'); // nothing published before this is delivered
        } else if (frame.kind === 'reject' && frame.identifier === ids.notifications) {
          setStatus('connected');
        } else if (frame.kind === 'disconnect' && !frame.reconnect) {
          stopped = true;
          setStatus('refused');
        } else if (frame.kind === 'notification') {
          handlers.current.onNotification?.(routeCableNotification(frame.message));
        } else if (frame.kind === 'state') {
          handlers.current.onState?.(frame.message);
        }
      };
      ws.onclose = () => {
        if (socket !== ws || stopped) return;
        setStatus('connecting');
        retry = setTimeout(connect, RETRY_MS);
      };
    };
    connect();
    // A half-open socket (a laptop that slept) never closes by itself.
    const watchdog = setInterval(() => {
      if (!stopped && socket?.readyState === 1 && Date.now() - lastSeen > STALE_AFTER_MS) socket.close();
    }, 1000);

    return () => {
      stopped = true;
      clearInterval(watchdog);
      clearTimeout(retry);
      socket?.close();
    };
  }, [target, token, userUuid]);

  return { status };
}
