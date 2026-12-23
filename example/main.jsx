import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Box, Button, Container, CssBaseline, Link, Stack, TextField, Typography,
} from '@mui/material';
import { VoipPhone } from '@voipappz/phone';
import { fetchPhoneToken } from './get-phone-token.js';
import { loginPhoneToken } from './login-phone-token.js';
import { CallEvents, ClickToCall, CustomLabels } from './examples.jsx';

const sipOptions = {
  registerExpires: 300,
  // wssUrl: 'wss://sip.example.com:8443', // Fallback if the token omits it.
  // iceServers: [{ urls: ['stun:stun.example.com:3478'] }],
};

function SupportPhone({ getPhoneToken = fetchPhoneToken }) {
  return <VoipPhone getPhoneToken={getPhoneToken} options={sipOptions} autoConnect={false} diagnostics />;
}

const EXAMPLES = {
  Basic: SupportPhone,
  'Click to call': ClickToCall,
  'Call events': CallEvents,
  'Hebrew labels': CustomLabels,
};

function Choice({ label, options, value, onChange }) {
  return (
    <Stack direction="row" spacing={1} useFlexGap sx={{ my: 2, flexWrap: 'wrap' }} role="group" aria-label={label}>
      {Object.entries(options).map(([key, text]) => (
        <Button key={key} variant={value === key ? 'contained' : 'outlined'} aria-pressed={value === key} onClick={() => onChange(key)}>{text}</Button>
      ))}
    </Stack>
  );
}

function ManualPhone({ Phone }) {
  const [input, setInput] = useState('');
  const [source, setSource] = useState('');

  if (source) {
    const getPhoneToken = () => /^https?:\/\//.test(source) || source.startsWith('/')
      ? fetchPhoneToken(source)
      : source;
    return (
      <Stack spacing={2} alignItems="flex-start">
        <Phone getPhoneToken={getPhoneToken} />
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

function LoginPhone({ Phone }) {
  const [creds, setCreds] = useState(null);

  if (creds) {
    return (
      <Stack spacing={2} alignItems="flex-start">
        <Phone getPhoneToken={() => loginPhoneToken(creds)} />
        <Button onClick={() => setCreds(null)}>Change user</Button>
      </Stack>
    );
  }

  return (
    <Stack component="form" spacing={2} onSubmit={(event) => {
      event.preventDefault();
      // The password stays in memory, for token renewal, until the page closes or the user changes.
      setCreds(Object.fromEntries(new FormData(event.currentTarget)));
    }}>
      <TextField required name="origin" label="VoipAppz server" type="url" defaultValue="https://switch.voipappz.io" />
      <TextField required name="email" label="Username" autoComplete="username" slotProps={{ htmlInput: { spellCheck: false } }} />
      <TextField required name="password" label="Password" type="password" autoComplete="current-password" />
      <Button type="submit" variant="contained" sx={{ alignSelf: 'flex-start' }}>Use this user</Button>
    </Stack>
  );
}

function Example() {
  // A static deployment (GitHub Pages) has no /api/phone-token route.
  const [mode, setMode] = useState(import.meta.env.DEV ? 'backend' : 'login');
  const [example, setExample] = useState('Basic');
  const Phone = EXAMPLES[example];

  return (
    <Container component="main" maxWidth="sm" sx={{ py: 4 }}>
      <Typography component="h1" variant="h5" sx={{ fontWeight: 700 }}>VoipAppz phone example</Typography>
      <Link href="./embed.html">Plain HTML example</Link> · <Link href="./shadcn.html">shadcn components</Link> · <Link href="./llms.txt">Instructions for LLMs</Link>
      <Choice label="Example" options={Object.fromEntries(Object.keys(EXAMPLES).map((name) => [name, name]))} value={example} onChange={setExample} />
      <Choice label="Phone token source" options={{ login: 'User login', backend: 'Local backend', manual: 'Manual token' }} value={mode} onChange={setMode} />
      {mode === 'backend' && <Phone getPhoneToken={() => fetchPhoneToken()} />}
      {mode === 'manual' && <ManualPhone Phone={Phone} />}
      {mode === 'login' && <LoginPhone Phone={Phone} />}
    </Container>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <CssBaseline />
    <Example />
  </StrictMode>,
);
