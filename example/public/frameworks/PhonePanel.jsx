// VoipAppz phone in a React app with Material UI (works the same with any React UI kit).
// In Next.js, put "use client" on the first line.
import { useEffect, useRef, useState } from 'react';
import { Button, Stack, Typography } from '@mui/material';

const PHONE = 'https://voipappz.github.io';

export default function PhonePanel() {
  const frame = useRef(null);
  const [ready, setReady] = useState(false);
  const [call, setCall] = useState(null);

  // The phone reports sign-in and every call.
  useEffect(() => {
    const onMessage = (event) => {
      if (event.origin !== PHONE || event.source !== frame.current?.contentWindow) return;
      if (event.data.type === 'voipappz-status') setReady(event.data.ready);
      if (event.data.type === 'voipappz-call') setCall(event.data.call);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  // Click to call.
  const dial = (number) => frame.current.contentWindow.postMessage({ type: 'voipappz-dial', number }, PHONE);

  return (
    <Stack direction="row" spacing={3} alignItems="flex-start">
      <iframe
        ref={frame}
        title="Phone"
        allow="microphone; autoplay"
        style={{ border: 0, borderRadius: 12, width: 340, height: 620 }}
        src={`${PHONE}/phone/frame.html?origin=${window.location.origin}`}
      />
      <Stack spacing={1} alignItems="flex-start">
        <Button variant="contained" disabled={!ready} onClick={() => dial('100')}>
          Call Dana (100)
        </Button>
        <Typography role="status">
          {call ? `${call.remote}: ${call.state}` : ready ? 'Ready' : 'Sign in on the phone'}
        </Typography>
      </Stack>
    </Stack>
  );
}
