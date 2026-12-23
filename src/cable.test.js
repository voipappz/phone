import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { cableIdentifiers, cableUrl, classifyCableFrame, routeCableNotification, useVoipCable } from './cable.js';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('builds a wss cable URL and refuses plain ws to a remote host', () => {
  expect(cableUrl('https://pbx.example/')).toBe('wss://pbx.example/cable');
  expect(cableUrl('https://pbx.example', 'wss://node.example/cable')).toBe('wss://node.example/cable');
  expect(cableUrl('http://pbx.example')).toBeNull();
});

it('routes both notification shapes', () => {
  expect(routeCableNotification({ action: 'tab:new', url: 'https://crm.example/c/1' })).toEqual({ kind: 'tab', url: 'https://crm.example/c/1' });
  expect(routeCableNotification({ action: 'call:ringing', call: { id: 'a' } })).toEqual({ kind: 'call', event: 'ringing', call: { id: 'a' } });
  expect(routeCableNotification({ type: 'agent', message: { type: 'answer', call: { id: 'a' }, screen: { x: 1 } } }))
    .toEqual({ kind: 'call', event: 'answer', call: { id: 'a', screen: { x: 1 } } });
  expect(routeCableNotification({ type: 'agent', message: { type: 'reminder' } }).kind).toBe('other');
});

it('classifies frames by type, then by exact identifier', () => {
  const ids = cableIdentifiers('u-1');
  expect(classifyCableFrame('{"type":"disconnect","reason":"unauthorized","reconnect":false}', ids)).toEqual({ kind: 'disconnect', reason: 'unauthorized', reconnect: false });
  expect(classifyCableFrame(JSON.stringify({ identifier: ids.state, message: { s: 1 } }), ids)).toEqual({ kind: 'state', message: { s: 1 } });
  expect(classifyCableFrame('not json', ids)).toEqual({ kind: 'unknown' });
});

class FakeSocket {
  static last;
  sent = [];
  readyState = 1;
  constructor(url, protocols) { this.url = url; this.protocols = protocols; FakeSocket.last = this; }
  send(data) { this.sent.push(JSON.parse(data)); }
  close() { this.readyState = 3; this.onclose?.(); }
  receive(frame) { this.onmessage({ data: JSON.stringify(frame) }); }
}

it('subscribes after welcome, delivers notifications, reconnects, and stops when refused', () => {
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', FakeSocket);
  const onNotification = vi.fn();
  const ids = cableIdentifiers('u-1');
  const { result } = renderHook(() => useVoipCable({ origin: 'https://pbx.example', token: 'a b', userUuid: 'u-1', onNotification }));

  const first = FakeSocket.last;
  expect(first.url).toBe('wss://pbx.example/cable?token=a%20b');
  expect(first.protocols).toEqual(['actioncable-v1-json']);
  expect(first.sent).toEqual([]); // nothing before welcome
  act(() => first.receive({ type: 'welcome' }));
  expect(first.sent.map((command) => command.identifier)).toEqual([ids.notifications, ids.state]);
  expect(result.current.status).toBe('connected');
  act(() => first.receive({ type: 'confirm_subscription', identifier: ids.notifications }));
  expect(result.current.status).toBe('ready');
  act(() => first.receive({ identifier: ids.notifications, message: { action: 'call:hangup', call: { id: 'a' } } }));
  expect(onNotification).toHaveBeenCalledWith({ kind: 'call', event: 'hangup', call: { id: 'a' } });

  // Silence for longer than two pings: the socket is reopened.
  act(() => { vi.advanceTimersByTime(8000); });
  expect(first.readyState).toBe(3);
  act(() => { vi.advanceTimersByTime(3000); });
  const second = FakeSocket.last;
  expect(second).not.toBe(first);

  act(() => second.receive({ type: 'disconnect', reason: 'unauthorized', reconnect: false }));
  expect(result.current.status).toBe('refused');
  act(() => { second.close(); vi.advanceTimersByTime(10000); });
  expect(FakeSocket.last).toBe(second); // no retry with a refused token
});

it('stays off without a token', () => {
  const { result } = renderHook(() => useVoipCable({ origin: 'https://pbx.example', userUuid: 'u-1' }));
  expect(result.current.status).toBe('off');
});
