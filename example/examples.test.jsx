import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ClickToCall } from './examples.jsx';

// A registered SIP engine: the test is about the example reaching dial().
const engine = vi.hoisted(() => ({ value: null }));
vi.mock('../src/sip/useSipPhone.js', () => ({ useSipPhone: () => engine.value }));
vi.mock('../src/sip/useCallAlerts.js', () => ({ useCallAlerts: () => {} }));

it('click to call dials the contact through the shared phone', () => {
  engine.value = {
    status: 'registered', call: null, muted: false, held: false, lastError: null, logs: [],
    register: vi.fn(async () => {}), unregister: vi.fn(async () => {}), dial: vi.fn(async () => {}),
  };
  render(<ClickToCall getPhoneToken={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Call Support (200)' }));
  expect(engine.value.dial).toHaveBeenCalledWith('200');
});
