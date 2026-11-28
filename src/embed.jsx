import { createRoot } from 'react-dom/client';
import { VoipPhone } from './VoipPhone.jsx';

const mounts = new WeakMap();

export function mountPhone(container, { getPhoneToken, autoConnect = false, ...props } = {}) {
  if (container?.nodeType !== 1) throw new TypeError('mountPhone needs a container element');
  if (typeof getPhoneToken !== 'function') throw new TypeError('mountPhone needs a getPhoneToken function');
  if (mounts.has(container)) throw new Error('A phone is already mounted in this element');

  const root = createRoot(container);
  mounts.set(container, root);
  root.render(<VoipPhone {...props} autoConnect={autoConnect} getPhoneToken={getPhoneToken} />);

  return {
    destroy() {
      if (mounts.get(container) !== root) return;
      root.unmount();
      mounts.delete(container);
    },
  };
}
