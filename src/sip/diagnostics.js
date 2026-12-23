const add = (total, value) => Number.isFinite(value) ? (total ?? 0) + value : total;
const max = (current, value) => Number.isFinite(value) ? Math.max(current ?? 0, value) : current;
const milliseconds = (seconds) => seconds === null ? null : Math.round(seconds * 1000);

// Select numeric measurements only. Raw reports include network addresses and SDP-related IDs.
export async function readAudioDiagnostics(peer) {
  if (!peer) return null;
  const media = {
    peerState: peer.connectionState ?? null,
    iceState: peer.iceConnectionState ?? null,
    packetsSent: null,
    packetsReceived: null,
    packetsLost: null,
    packetLossPercent: null,
    jitterMs: null,
    roundTripMs: null,
  };
  let reports;
  try {
    reports = await peer.getStats();
  } catch {
    // An ended call or a browser with limited stats still has a connection state.
    return media;
  }

  let jitter = null;
  let audioRoundTrip = null;
  let candidateRoundTrip = null;
  for (const report of reports.values()) {
    if (report.type === 'transport' && report.selectedCandidatePairId) {
      const pair = reports.get(report.selectedCandidatePairId);
      candidateRoundTrip = max(candidateRoundTrip, pair?.currentRoundTripTime);
    }
    if ((report.kind ?? report.mediaType) !== 'audio') continue;
    if (report.type === 'inbound-rtp') {
      media.packetsReceived = add(media.packetsReceived, report.packetsReceived);
      media.packetsLost = add(media.packetsLost, report.packetsLost);
      jitter = max(jitter, report.jitter);
    } else if (report.type === 'outbound-rtp') {
      media.packetsSent = add(media.packetsSent, report.packetsSent);
    } else if (report.type === 'remote-inbound-rtp') {
      audioRoundTrip = max(audioRoundTrip, report.roundTripTime);
    }
  }

  if (media.packetsLost !== null && media.packetsReceived !== null) {
    const lost = Math.max(0, media.packetsLost);
    const total = media.packetsReceived + lost;
    if (total > 0) media.packetLossPercent = Math.round(lost / total * 1000) / 10;
  }
  media.jitterMs = milliseconds(jitter);
  media.roundTripMs = milliseconds(audioRoundTrip ?? candidateRoundTrip);
  return media;
}

export function sipResponseCode(response) {
  const code = response?.message?.statusCode;
  return Number.isInteger(code) && code >= 200 && code <= 699 ? code : null;
}

export async function checkMicrophone() {
  const devices = globalThis.navigator?.mediaDevices;
  if (!devices?.getUserMedia) return 'unavailable';
  try {
    const stream = await devices.getUserMedia({ audio: true });
    const hasAudio = stream.getAudioTracks().some((track) => track.readyState === 'live');
    stream.getTracks().forEach((track) => track.stop());
    return hasAudio ? 'available' : 'unavailable';
  } catch (error) {
    if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'permission-denied';
    if (error?.name === 'NotFoundError' || error?.name === 'NotReadableError') return 'unavailable';
    return 'failed';
  }
}
