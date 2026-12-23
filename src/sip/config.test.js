import { describe, expect, it } from 'vitest';
import { loadSipConfig, sipWebSocketUrl } from './config.js';

describe('SIP security defaults', () => {
  it('accepts secure WebSockets and permits plaintext only for local development', () => {
    expect(sipWebSocketUrl('wss://sip.example.com:8443/ws', 'app.example.com')).toBe('wss://sip.example.com:8443/ws');
    expect(sipWebSocketUrl('ws://127.0.0.1:8443/ws', 'localhost')).toBe('ws://127.0.0.1:8443/ws');
    expect(sipWebSocketUrl('ws://sip.example.com/ws', 'localhost')).toBeNull();
    expect(sipWebSocketUrl('ws://127.0.0.1:8443/ws', 'app.example.com')).toBeNull();
    expect(sipWebSocketUrl('wss://user:pass@sip.example.com/', 'app.example.com')).toBeNull();
  });

  it('requires an explicit boolean opt-in for auto-answer', () => {
    expect(loadSipConfig().autoAnswer).toBe(false);
    expect(loadSipConfig({ autoAnswer: 'true' }).autoAnswer).toBe(false);
    expect(loadSipConfig({ autoAnswer: true }).autoAnswer).toBe(true);
  });
});
