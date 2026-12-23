// VoipPhone: a ready phone (status, dialpad, call controls, transfer).
//
//   <VoipPhone getPhoneToken={getPhoneToken} />
//
// Used alone it brings its own VoipPhoneProvider. Inside a provider you
// already mounted, it uses that one (and ignores the provider props).
// Every word on it can be replaced with `labels`.
import { useContext, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, IconButton, Paper, Stack, TextField, Tooltip, Typography,
} from '@mui/material';
import { VoipPhoneContext, VoipPhoneProvider, useVoipPhone } from './VoipPhoneProvider.jsx';
import { PhoneDiagnostics } from './PhoneDiagnostics.jsx';

export const DEFAULT_LABELS = {
  title: 'Phone',
  status: {
    idle: 'Signed out', connecting: 'Connecting', registered: 'Ready', unregistered: 'Not registered',
    reconnecting: 'Reconnecting', failed: 'Connection failed',
  },
  numberPlaceholder: 'Number or extension',
  call: 'Call',
  answer: 'Answer',
  decline: 'Decline',
  hangup: 'Hang up',
  mute: 'Mute',
  unmute: 'Unmute',
  hold: 'Hold',
  resume: 'Resume',
  keypad: 'Keypad',
  transfer: 'Transfer',
  transferTo: 'Transfer to',
  incoming: 'Incoming call',
  calling: 'Calling…',
  ringing: 'Ringing…',
  signIn: 'Sign in',
  signOut: 'Sign out',
  backspace: 'Delete last digit',
};

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
const STATUS_COLOR = { registered: 'success', connecting: 'warning', reconnecting: 'warning', failed: 'error' };

function mergeLabels(labels) {
  return { ...DEFAULT_LABELS, ...labels, status: { ...DEFAULT_LABELS.status, ...labels?.status } };
}

function useElapsed(since) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!since) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [since]);
  if (!since) return '';
  const s = Math.max(0, Math.floor((now - since) / 1000));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return s >= 3600 ? `${Math.floor(s / 3600)}:${mm.slice(-2)}:${ss}` : `${mm}:${ss}`;
}

function Keypad({ onKey }) {
  return (
    <Box dir="ltr" sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
      {KEYS.map((k) => (
        <Button key={k} variant="outlined" onClick={() => onKey(k)} sx={{ fontSize: '1.2rem', py: 1 }}>{k}</Button>
      ))}
    </Box>
  );
}

function PhonePanel({ labels, sx, diagnostics }) {
  const L = mergeLabels(labels);
  const {
    status, call, muted, held, lastError, account, connected,
    dial, answer, hangup, sendDtmf, setMuted, setHeld, transferBlind, signIn, signOut,
    getDiagnostics,
  } = useVoipPhone();
  const [number, setNumber] = useState('');
  const [showKeypad, setShowKeypad] = useState(false);
  const [transferTarget, setTransferTarget] = useState('');
  const [showTransfer, setShowTransfer] = useState(false);
  const elapsed = useElapsed(call?.state === 'active' ? call.connectedAt : null);

  const live = call && call.state !== 'ended';
  const incoming = live && call.direction === 'inbound' && call.state === 'ringing';

  useEffect(() => { if (!live) { setShowKeypad(false); setShowTransfer(false); setTransferTarget(''); } }, [live]);

  const placeCall = () => { if (number.trim()) dial(number.trim()).catch(() => {}); };
  const doTransfer = () => {
    if (!transferTarget.trim()) return;
    transferBlind(transferTarget.trim()).catch(() => {});
    setShowTransfer(false);
  };

  let callLine = '';
  if (incoming) callLine = L.incoming;
  else if (live && call.state === 'connecting') callLine = L.calling;
  else if (live && call.state === 'ringing') callLine = L.ringing;
  else if (live && call.state === 'active') callLine = elapsed;

  return (
    <Paper variant="outlined" sx={{ p: 2, width: '100%', maxWidth: 360, boxSizing: 'border-box', ...sx }} data-testid="voip-phone">
      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ mb: 1.5 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>{account?.displayName || L.title}</Typography>
          {account?.username && <Typography variant="caption" color="text.secondary" dir="ltr">{account.username}</Typography>}
        </Box>
        <Chip size="small" label={L.status[status] || status} color={STATUS_COLOR[status] || 'default'} data-testid="voip-phone-status" />
      </Stack>

      {lastError && <Alert severity="error" sx={{ mb: 1.5 }}>{lastError}</Alert>}

      {live ? (
        <Stack spacing={1.5}>
          <Box sx={{ textAlign: 'center' }}>
            <Typography variant="h6" dir="ltr" data-testid="voip-phone-remote">{call.remote}</Typography>
            <Typography variant="body2" color="text.secondary">{callLine}</Typography>
          </Box>

          {incoming ? (
            <Stack direction="row" spacing={1}>
              <Button fullWidth variant="contained" color="success" onClick={() => answer().catch(() => {})}>{L.answer}</Button>
              <Button fullWidth variant="contained" color="error" onClick={() => hangup().catch(() => {})}>{L.decline}</Button>
            </Stack>
          ) : (
            <>
              <Stack direction="row" spacing={1}>
                <Button fullWidth variant={muted ? 'contained' : 'outlined'} onClick={() => setMuted(!muted)} disabled={call.state !== 'active'}>
                  {muted ? L.unmute : L.mute}
                </Button>
                <Button fullWidth variant={held ? 'contained' : 'outlined'} onClick={() => setHeld(!held).catch(() => {})} disabled={call.state !== 'active'}>
                  {held ? L.resume : L.hold}
                </Button>
              </Stack>
              <Stack direction="row" spacing={1}>
                <Button fullWidth variant={showKeypad ? 'contained' : 'outlined'} onClick={() => setShowKeypad((v) => !v)} disabled={call.state !== 'active'}>{L.keypad}</Button>
                <Button fullWidth variant={showTransfer ? 'contained' : 'outlined'} onClick={() => setShowTransfer((v) => !v)} disabled={call.state !== 'active'}>{L.transfer}</Button>
              </Stack>
              {showKeypad && <Keypad onKey={sendDtmf} />}
              {showTransfer && (
                <Stack direction="row" spacing={1}>
                  <TextField
                    size="small" fullWidth autoFocus label={L.transferTo} value={transferTarget}
                    onChange={(e) => setTransferTarget(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && doTransfer()}
                    inputProps={{ dir: 'ltr', inputMode: 'tel' }}
                  />
                  <Button variant="contained" onClick={doTransfer}>{L.transfer}</Button>
                </Stack>
              )}
              <Button fullWidth variant="contained" color="error" onClick={() => hangup().catch(() => {})}>{L.hangup}</Button>
            </>
          )}
        </Stack>
      ) : (
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1} alignItems="center">
            <TextField
              size="small" fullWidth placeholder={L.numberPlaceholder} value={number}
              onChange={(e) => setNumber(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && placeCall()}
              inputProps={{ dir: 'ltr', inputMode: 'tel', 'aria-label': L.numberPlaceholder }}
            />
            <Tooltip title={L.backspace}>
              <span>
                <IconButton aria-label={L.backspace} onClick={() => setNumber((n) => n.slice(0, -1))} disabled={!number}>⌫</IconButton>
              </span>
            </Tooltip>
          </Stack>
          <Keypad onKey={(k) => setNumber((n) => n + k)} />
          <Button fullWidth variant="contained" color="success" onClick={placeCall} disabled={!connected || !number.trim()}>{L.call}</Button>
          {status === 'idle' || status === 'failed'
            ? <Button fullWidth size="small" onClick={() => signIn().catch(() => {})}>{L.signIn}</Button>
            : <Button fullWidth size="small" color="inherit" onClick={() => signOut().catch(() => {})}>{L.signOut}</Button>}
        </Stack>
      )}
      {diagnostics && <PhoneDiagnostics labels={labels?.diagnostics} getDiagnostics={getDiagnostics} callActive={Boolean(live)} />}
    </Paper>
  );
}

export function VoipPhone({ labels, sx, diagnostics = false, ...providerProps }) {
  const existing = useContext(VoipPhoneContext);
  if (existing) return <PhonePanel labels={labels} sx={sx} diagnostics={diagnostics} />;
  return (
    <VoipPhoneProvider {...providerProps}>
      <PhonePanel labels={labels} sx={sx} diagnostics={diagnostics} />
    </VoipPhoneProvider>
  );
}

export default VoipPhone;
