import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Box, Button, Container, CssBaseline, Link, Stack, TextField, Typography,
} from '@mui/material';
import { VoipPhone } from '@voipappz/phone';
import { fetchPhoneToken } from './get-phone-token.js';

const sipOptions = {
  registerExpires: 300,
  // wssUrl: 'wss://sip.example.com:8443', // Fallback if the token omits it.
  // iceServers: [{ urls: ['stun:stun.example.com:3478'] }],
};

function SupportPhone({ getPhoneToken = fetchPhoneToken }) {
  return <VoipPhone getPhoneToken={getPhoneToken} options={sipOptions} autoConnect={false} />;
}

function ManualPhone() {
  const [input, setInput] = useState('');
  const [source, setSource] = useState('');

  if (source) {
    const getPhoneToken = () => /^https?:\/\//.test(source) || source.startsWith('/')
      ? fetchPhoneToken(source)
      : source;
    return (
      <Stack spacing={2} alignItems="flex-start">
        <SupportPhone getPhoneToken={getPhoneToken} />
        <Button onClick={() => setSource('')}>Change token source</Button>
      </Stack>
    );
  }

  return (
    <Box component="form" onSubmit={(event) => {
      event.preventDefault();
      if (!input.trim()) return;
      setSource(input.trim());
      setInput('');
    }}>
      <TextField
        fullWidth label="Phone token or endpoint URL" value={input}
        onChange={(event) => setInput(event.target.value)}
        slotProps={{ htmlInput: { autoComplete: 'off', spellCheck: false } }}
        type="password"
      />
      <Button type="submit" variant="contained" sx={{ mt: 2 }} disabled={!input.trim()}>Use token source</Button>
    </Box>
  );
}

function Example() {
  const [mode, setMode] = useState('backend');

  return (
    <Container component="main" maxWidth="sm" sx={{ py: 4 }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 700 }}>VoipAppz phone example</Typography>
      <Link href="./embed.html">Plain HTML example</Link>
      <Stack direction="row" spacing={1} sx={{ my: 2 }} role="group" aria-label="Phone token source">
        <Button variant={mode === 'backend' ? 'contained' : 'outlined'} aria-pressed={mode === 'backend'} onClick={() => setMode('backend')}>Local backend</Button>
        <Button variant={mode === 'manual' ? 'contained' : 'outlined'} aria-pressed={mode === 'manual'} onClick={() => setMode('manual')}>Manual token</Button>
      </Stack>
      {mode === 'backend' ? <SupportPhone /> : <ManualPhone />}
    </Container>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <CssBaseline />
    <Example />
  </StrictMode>,
);
