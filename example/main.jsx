// Try the phone without writing a backend: paste a phone token, or the URL of
// an endpoint that returns one. In your app, getPhoneToken calls YOUR backend
// (see the README); never put an API login in the browser.
import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Box, Button, Container, CssBaseline, Stack, TextField, Typography,
} from '@mui/material';
import { VoipPhone } from '@voipappz/phone';

function Example() {
  const [source, setSource] = useState('');
  const [started, setStarted] = useState(false);

  // A URL is fetched (with the page's cookies, as your own backend would be);
  // anything else is taken as the token itself.
  const getPhoneToken = async () => {
    const value = source.trim();
    if (!/^https?:\/\//.test(value) && !value.startsWith('/')) return value;
    const response = await fetch(value, { credentials: 'include' });
    if (!response.ok) throw Object.assign(new Error(`Token endpoint returned HTTP ${response.status}`), { status: response.status });
    return response.json();
  };

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>VoipAppz phone</Typography>
      {started ? (
        <Stack spacing={2} alignItems="flex-start">
          <VoipPhone
            getPhoneToken={getPhoneToken}
            options={{ logLevel: 'debug' }}
            onIncomingCall={(call) => console.log('incoming call', call)}
            onCallEnded={(call) => console.log('call ended', call)}
          />
          <Button size="small" onClick={() => setStarted(false)}>Change token</Button>
        </Stack>
      ) : (
        <Box component="form" onSubmit={(e) => { e.preventDefault(); if (source.trim()) setStarted(true); }}>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Paste a phone token from GET /api/devices/&lt;uuid&gt;/phone, or the URL of your backend endpoint that returns one.
          </Typography>
          <TextField fullWidth multiline minRows={3} label="Phone token or token URL" value={source} onChange={(e) => setSource(e.target.value)} />
          <Button type="submit" variant="contained" sx={{ mt: 2 }} disabled={!source.trim()}>Start the phone</Button>
        </Box>
      )}
    </Container>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <CssBaseline />
    <Example />
  </StrictMode>,
);
