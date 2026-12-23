import { Fragment, useEffect, useId, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { checkMicrophone } from './sip/diagnostics.js';

const SAMPLE_INTERVAL_MS = 2000;

const DEFAULT_LABELS = {
  title: 'Diagnostics',
  token: 'Phone token',
  network: 'Browser network',
  secureContext: 'Secure page',
  webRtc: 'WebRTC supported',
  microphoneApi: 'Microphone API',
  transport: 'SIP WebSocket',
  registration: 'SIP.js registration',
  registerResponse: 'Initial REGISTER response',
  peer: 'Media connection',
  ice: 'ICE connection',
  packetsSent: 'Audio packets sent',
  packetsReceived: 'Audio packets received',
  loss: 'Inbound packet loss',
  jitter: 'Inbound jitter',
  roundTrip: 'Round-trip time',
  duringCall: 'Start a call to see media statistics.',
  checkMic: 'Check microphone',
  micChecking: 'Checking microphone…',
  micAvailable: 'Microphone can capture audio.',
  micDenied: 'Microphone permission was blocked.',
  micUnavailable: 'Microphone capture is unavailable.',
  micFailed: 'Microphone check failed.',
  download: 'Download report',
  unavailable: 'Diagnostics are unavailable.',
  yes: 'Yes',
  no: 'No',
};

function Rows({ rows }) {
  return (
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 0.5, m: 0 }}>
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
          <Typography component="dd" variant="body2" dir="ltr" sx={{ m: 0 }}>{value ?? '—'}</Typography>
        </Fragment>
      ))}
    </Box>
  );
}

function downloadReport(report) {
  const json = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(json);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'voipappz-phone-diagnostics.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function PhoneDiagnostics({ labels, getDiagnostics, callActive }) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [report, setReport] = useState(null);
  const [unavailable, setUnavailable] = useState(false);
  const [micResult, setMicResult] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    let stopped = false;
    let timer;
    async function sample() {
      try {
        const next = await getDiagnostics();
        if (!stopped) { setReport(next); setUnavailable(false); }
      } catch {
        if (!stopped) { setReport(null); setUnavailable(true); }
      }
      if (!stopped) timer = setTimeout(sample, SAMPLE_INTERVAL_MS);
    }
    void sample();
    return () => { stopped = true; clearTimeout(timer); };
  }, [getDiagnostics, open]);

  const runMicCheck = async () => {
    setMicResult('checking');
    setMicResult(await checkMicrophone());
  };

  const yesNo = (value) => value == null ? null : (value ? L.yes : L.no);
  const withUnit = (value, unit) => value == null ? null : `${value}${unit}`;
  const micMessage = {
    checking: L.micChecking,
    available: L.micAvailable,
    'permission-denied': L.micDenied,
    unavailable: L.micUnavailable,
    failed: L.micFailed,
  }[micResult];

  return (
    <Box sx={{ mt: 1 }}>
      <Button size="small" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        {L.title}
      </Button>
      <Stack component="section" id={panelId} aria-label={L.title} spacing={1} sx={{ display: open ? 'flex' : 'none', p: 1 }}>
        {unavailable && <Alert severity="warning">{L.unavailable}</Alert>}
        {report && (
          <>
            <Rows rows={[
              [L.token, report.tokenState],
              [L.network, yesNo(report.networkAvailable)],
              [L.secureContext, yesNo(report.secureContext)],
              [L.webRtc, yesNo(report.webRtcAvailable)],
              [L.microphoneApi, yesNo(report.microphoneApiAvailable)],
              [L.transport, report.transportState],
              [L.registration, report.registererState],
              [L.registerResponse, report.initialRegisterResponseCode],
            ]} />
            {report.media ? <Rows rows={[
              [L.peer, report.media.peerState],
              [L.ice, report.media.iceState],
              [L.packetsSent, report.media.packetsSent],
              [L.packetsReceived, report.media.packetsReceived],
              [L.loss, withUnit(report.media.packetLossPercent, '%')],
              [L.jitter, withUnit(report.media.jitterMs, ' ms')],
              [L.roundTrip, withUnit(report.media.roundTripMs, ' ms')],
            ]} /> : <Typography variant="body2" color="text.secondary">{L.duringCall}</Typography>}
          </>
        )}
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Button size="small" onClick={runMicCheck} disabled={callActive || micResult === 'checking'}>{L.checkMic}</Button>
          <Button size="small" onClick={() => downloadReport({ ...report, microphoneCheck: micResult })} disabled={!report}>{L.download}</Button>
        </Stack>
        {micMessage && <Typography variant="body2" role="status">{micMessage}</Typography>}
      </Stack>
    </Box>
  );
}
