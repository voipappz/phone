import { StrictMode } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { VoipPhone, VoipPhoneProvider, useVoipPhone } from './index.js';
import { mountPhone } from './embed.jsx';
import { makeToken } from '../test/makeToken.js';

// The SIP engine is replaced: these tests are about signing in, the screen and
// the callbacks, not about SIP.
const engine = vi.hoisted(() => ({ value: null }));
vi.mock('./sip/useSipPhone.js', () => ({ useSipPhone: () => engine.value }));
vi.mock('./sip/useCallAlerts.js', () => ({ useCallAlerts: () => {} }));

const future = () => Math.floor(Date.now() / 1000) + 3600;
const token = (claims = {}) => makeToken({
  sub: 'dev-1', username: '305', password: 'sip-secret', domain: 'd.example',
  wss_server: 'wss://sbc.example:8443', display_name: 'Dana', exp: future(),
  ...claims,
});

const fakeEngine = (overrides = {}) => ({
  status: 'idle', call: null, muted: false, held: false, lastError: null, logs: [],
  register: vi.fn(async () => {}), unregister: vi.fn(async () => {}),
  dial: vi.fn(async () => {}), answer: vi.fn(async () => {}), hangup: vi.fn(async () => {}),
  sendDtmf: vi.fn(), setMuted: vi.fn(), setHeld: vi.fn(async () => {}), transferBlind: vi.fn(async () => {}),
  ...overrides,
});

describe('VoipPhone', () => {
  beforeEach(() => { engine.value = fakeEngine(); });

  it('signs in with the token from getPhoneToken and registers with its claims', async () => {
    const getPhoneToken = vi.fn(async () => ({ token: token(), expires_in: 3600 }));
    render(<VoipPhone getPhoneToken={getPhoneToken} />);
    await waitFor(() => expect(engine.value.register).toHaveBeenCalledOnce());
    expect(engine.value.register).toHaveBeenCalledWith(
      { username: '305', password: 'sip-secret', domain: 'd.example', displayName: 'Dana' },
      { wssUrl: 'wss://sbc.example:8443', domain: 'd.example' },
    );
    expect(await screen.findByText('Dana')).toBeInTheDocument();
  });

  it('does not sign in by itself when autoConnect is off', async () => {
    const getPhoneToken = vi.fn(async () => token());
    render(<VoipPhone getPhoneToken={getPhoneToken} autoConnect={false} />);
    await act(async () => {});
    expect(getPhoneToken).not.toHaveBeenCalled();
  });

  it('mounts in a plain DOM element and waits for the user to sign in', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    const getPhoneToken = vi.fn(async () => token());
    let phone;
    try {
      await act(async () => { phone = mountPhone(container, { getPhoneToken }); });
      expect(getPhoneToken).not.toHaveBeenCalled();
      expect(() => mountPhone(container, { getPhoneToken })).toThrow('already mounted');
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
      await waitFor(() => expect(engine.value.register).toHaveBeenCalledOnce());
      await act(async () => { phone.destroy(); });
      expect(container).toBeEmptyDOMElement();
    } finally {
      await act(async () => { phone?.destroy(); });
      container.remove();
    }
  });

  it('signs in under React Strict Mode', async () => {
    render(
      <StrictMode>
        <VoipPhone getPhoneToken={async () => token()} />
      </StrictMode>,
    );
    await waitFor(() => expect(engine.value.register).toHaveBeenCalledOnce());
    expect(await screen.findByText('Dana')).toBeInTheDocument();
  });

  it('leaves SIP options in place when the token omits its WebSocket endpoint', async () => {
    render(<VoipPhone getPhoneToken={async () => token({ wss_server: undefined })} />);
    await waitFor(() => expect(engine.value.register).toHaveBeenCalledWith(
      expect.objectContaining({ username: '305' }),
      { domain: 'd.example' },
    ));
  });

  it('shows the error and calls onError when the token is refused, without retrying', async () => {
    const refused = Object.assign(new Error('Forbidden'), { status: 403 });
    const getPhoneToken = vi.fn(async () => { throw refused; });
    const onError = vi.fn();
    render(<VoipPhone getPhoneToken={getPhoneToken} onError={onError} />);
    expect(await screen.findByText('Forbidden')).toBeInTheDocument();
    expect(onError).toHaveBeenCalledWith(refused);
    expect(getPhoneToken).toHaveBeenCalledOnce();
  });

  it('dials the typed number', async () => {
    engine.value = fakeEngine({ status: 'registered' });
    render(<VoipPhone getPhoneToken={async () => token()} autoConnect={false} />);
    fireEvent.change(screen.getByRole('textbox', { name: 'Number or extension' }), { target: { value: '201' } });
    fireEvent.click(screen.getByRole('button', { name: 'Call' }));
    expect(engine.value.dial).toHaveBeenCalledWith('201');
  });

  it('answers a ringing call and reports it through onIncomingCall once', () => {
    const call = { id: 'c1', direction: 'inbound', remote: '0501234567', state: 'ringing' };
    engine.value = fakeEngine({ status: 'registered', call });
    const onIncomingCall = vi.fn();
    const { rerender } = render(<VoipPhone getPhoneToken={async () => token()} autoConnect={false} onIncomingCall={onIncomingCall} />);
    rerender(<VoipPhone getPhoneToken={async () => token()} autoConnect={false} onIncomingCall={onIncomingCall} />);
    expect(onIncomingCall).toHaveBeenCalledOnce();
    expect(onIncomingCall).toHaveBeenCalledWith(call);
    fireEvent.click(screen.getByRole('button', { name: 'Answer' }));
    expect(engine.value.answer).toHaveBeenCalled();
  });

  it('reports a finished call through onCallEnded', () => {
    engine.value = fakeEngine({ status: 'registered', call: { id: 'c2', direction: 'outbound', remote: '201', state: 'ended' } });
    const onCallEnded = vi.fn();
    render(<VoipPhone getPhoneToken={async () => token()} autoConnect={false} onCallEnded={onCallEnded} />);
    expect(onCallEnded).toHaveBeenCalledWith(expect.objectContaining({ id: 'c2' }));
  });

  it('uses your own labels', () => {
    engine.value = fakeEngine({ status: 'registered' });
    render(<VoipPhone getPhoneToken={async () => token()} autoConnect={false} labels={{ call: 'חייג', status: { registered: 'מוכן' } }} />);
    expect(screen.getByRole('button', { name: 'חייג' })).toBeInTheDocument();
    expect(screen.getByTestId('voip-phone-status')).toHaveTextContent('מוכן');
  });

  it('shares one provider: useVoipPhone and VoipPhone see the same phone', () => {
    engine.value = fakeEngine({ status: 'registered' });
    const Status = () => <span data-testid="mine">{useVoipPhone().status}</span>;
    render(
      <VoipPhoneProvider getPhoneToken={async () => token()} autoConnect={false}>
        <Status />
        <VoipPhone />
      </VoipPhoneProvider>,
    );
    expect(screen.getByTestId('mine')).toHaveTextContent('registered');
    expect(screen.getByTestId('voip-phone-status')).toHaveTextContent('Ready');
  });
});
