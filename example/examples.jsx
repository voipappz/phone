// Integration examples. Each takes the getPhoneToken callback your app would write.
import { useState } from 'react';
import { Box, Button, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import { VoipPhone, VoipPhoneProvider, useVoipPhone } from '@voipappz/phone';

// Click to call: one provider in the app shell, dial buttons anywhere below it.
const CONTACTS = [ // Replace with numbers from your CRM.
  { name: 'Sales', number: '100' },
  { name: 'Support', number: '200' },
];

function Contacts() {
  const { connected, call, dial } = useVoipPhone();
  return (
    <Stack direction="row" spacing={1}>
      {CONTACTS.map(({ name, number }) => (
        <Button
          key={number} variant="outlined" disabled={!connected || Boolean(call)}
          onClick={() => dial(number).catch(() => { /* the phone shows lastError */ })}
        >
          Call {name} ({number})
        </Button>
      ))}
    </Stack>
  );
}

export function ClickToCall({ getPhoneToken }) {
  return (
    <VoipPhoneProvider getPhoneToken={getPhoneToken} autoConnect={false}>
      <Stack spacing={2} alignItems="flex-start">
        <Contacts />
        <VoipPhone />
      </Stack>
    </VoipPhoneProvider>
  );
}

// Call events: the hook point for a CRM screen-pop or call log.
export function CallEvents({ getPhoneToken }) {
  const [events, setEvents] = useState([]);
  const log = (text) => setEvents((list) => [`${new Date().toLocaleTimeString()} ${text}`, ...list]);
  return (
    <Stack spacing={2} alignItems="flex-start">
      <VoipPhone
        getPhoneToken={getPhoneToken} autoConnect={false}
        onIncomingCall={(call) => log(`Incoming call from ${call.remote}`)}
        onCallEnded={(call) => log(`Call ended: ${call.direction} ${call.remote}`)}
        onError={(error) => log(`Error: ${error.message}`)}
      />
      <List dense aria-label="Call events">
        {events.length === 0 && <Typography color="text.secondary">No events yet.</Typography>}
        {events.map((text, i) => <ListItem key={events.length - i} disableGutters><ListItemText primary={text} /></ListItem>)}
      </List>
    </Stack>
  );
}

// Custom labels and style: every word on the widget can be replaced.
const HEBREW = {
  title: 'טלפון',
  status: {
    idle: 'מנותק', connecting: 'מתחבר', registered: 'מוכן', unregistered: 'לא רשום',
    reconnecting: 'מתחבר מחדש', failed: 'החיבור נכשל',
  },
  numberPlaceholder: 'מספר או שלוחה',
  call: 'חייג',
  answer: 'ענה',
  decline: 'דחה',
  hangup: 'נתק',
  mute: 'השתק',
  unmute: 'בטל השתקה',
  hold: 'המתנה',
  resume: 'המשך',
  keypad: 'מקלדת',
  transfer: 'העבר',
  transferTo: 'העבר אל',
  incoming: 'שיחה נכנסת',
  calling: 'מחייג…',
  ringing: 'מצלצל…',
  signIn: 'התחבר',
  signOut: 'התנתק',
  backspace: 'מחק ספרה אחרונה',
};

export function CustomLabels({ getPhoneToken }) {
  return (
    <Box dir="rtl" lang="he">
      <VoipPhone
        getPhoneToken={getPhoneToken} autoConnect={false} labels={HEBREW}
        sx={{ borderRadius: 4, border: '2px solid', borderColor: 'primary.main', boxShadow: 6 }}
      />
    </Box>
  );
}
