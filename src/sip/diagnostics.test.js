import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkMicrophone, readAudioDiagnostics, sipResponseCode } from './diagnostics.js';

describe('phone diagnostics', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('returns only audio counters and connection states from the WebRTC report', async () => {
    const getStats = vi.fn(async () => new Map([
      ['rx', { type: 'inbound-rtp', kind: 'audio', packetsReceived: 190, packetsLost: 10, jitter: 0.012 }],
      ['tx', { type: 'outbound-rtp', kind: 'audio', packetsSent: 200 }],
      ['video', { type: 'inbound-rtp', kind: 'video', packetsReceived: 1000, packetsLost: 500 }],
      ['transport', { type: 'transport', selectedCandidatePairId: 'pair' }],
      ['pair', { type: 'candidate-pair', address: '192.0.2.10', currentRoundTripTime: 0.05 }],
    ]));
    expect(await readAudioDiagnostics({ connectionState: 'connected', iceConnectionState: 'connected', getStats }))
      .toEqual({
        peerState: 'connected', iceState: 'connected', packetsReceived: 190, packetsLost: 10, packetsSent: 200,
        packetLossPercent: 5, jitterMs: 12, roundTripMs: 50,
      });
  });

  it('leaves unavailable metrics empty when the peer connection closes during sampling', async () => {
    const getStats = vi.fn(async () => { throw new Error('Connection closed'); });
    expect(await readAudioDiagnostics({ connectionState: 'closed', getStats }))
      .toMatchObject({ peerState: 'closed', packetsReceived: null, packetLossPercent: null, roundTripMs: null });
    expect(await readAudioDiagnostics()).toBeNull();
  });

  it('records numeric final SIP response codes only', () => {
    expect(sipResponseCode({ message: { statusCode: 403, reasonPhrase: 'sensitive server details' } })).toBe(403);
    expect(sipResponseCode({ message: { statusCode: '403' } })).toBeNull();
    expect(sipResponseCode({ message: { statusCode: 100 } })).toBeNull();
  });

  it('stops the microphone stream as soon as capture is checked', async () => {
    const track = { readyState: 'live', stop: vi.fn() };
    const getUserMedia = vi.fn(async () => ({ getAudioTracks: () => [track], getTracks: () => [track] }));
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    expect(await checkMicrophone()).toBe('available');
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(track.stop).toHaveBeenCalledOnce();
  });
});
