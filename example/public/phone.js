// The one-line install: <script src=".../phone.js"></script> puts the phone where the tag is.
// It adds the iframe (frame.html) with this page as its `origin`, and gives the page
// VoipAppz.dial(number), .hangup(), .answer() and `voipappz-status` / `voipappz-call` / `voipappz-event` events.
// A page that already knows its user calls VoipAppz.signIn(getPhoneToken): the phone signs in with that
// token and the user does not sign in again. VoipAppz.signOut() signs the phone out.
(() => {
  const script = document.currentScript;
  const base = new URL('.', script.src);
  const src = new URL('frame.html', base);
  src.searchParams.set('origin', location.origin);
  for (const key of ['theme', 'server']) if (script.dataset[key]) src.searchParams.set(key, script.dataset[key]);

  const frame = document.createElement('iframe');
  frame.src = src;
  frame.title = 'Phone';
  frame.allow = 'microphone; autoplay';
  frame.style.cssText = `border:0;border-radius:12px;max-width:100%;width:${script.dataset.width || '340px'};height:${script.dataset.height || '620px'}`;
  const target = script.dataset.target && document.querySelector(script.dataset.target);
  if (target) target.append(frame);
  else script.after(frame);

  // data-debug: every command sent to the phone and every event from it goes to the console.
  const debug = 'debug' in script.dataset ? (...args) => console.log('[VoipAppz]', ...args) : () => {};
  debug('phone added', String(src));
  const send = (message) => {
    debug('command', message.token ? { ...message, token: '(hidden)' } : message);
    frame.contentWindow.postMessage(message, base.origin);
  };
  window.VoipAppz = {
    frame,
    dial: (number) => send({ type: 'voipappz-dial', number: String(number) }),
    hangup: () => send({ type: 'voipappz-hangup' }),
    answer: () => send({ type: 'voipappz-answer' }),
    // getPhoneToken: async () => the phone token (or the API's { token } response) for the signed-in user.
    signIn: (getPhoneToken) => {
      tokenSource = getPhoneToken;
      if (listening) send({ type: 'voipappz-sign-in' });
    },
    signOut: () => send({ type: 'voipappz-sign-out' }),
  };
  let tokenSource = null;
  let listening = false;
  window.addEventListener('message', (event) => {
    if (event.origin !== base.origin || event.source !== frame.contentWindow) return;
    const { type } = event.data ?? {};
    if (type !== 'voipappz-size') debug('event', event.data);
    // The frame's first message means it is listening: a signIn() called before that goes out now.
    if (!listening) {
      listening = true;
      if (tokenSource) send({ type: 'voipappz-sign-in' });
    }
    if (type === 'voipappz-token-request' && tokenSource) {
      const { id } = event.data;
      Promise.resolve()
        .then(tokenSource)
        .then((result) => send({ type: 'voipappz-token', id, token: typeof result === 'string' ? result : result?.token }))
        .catch((error) => send({ type: 'voipappz-token', id, error: String(error?.message || error) }));
    }
    if (type === 'voipappz-status' || type === 'voipappz-call' || type === 'voipappz-event') window.dispatchEvent(new CustomEvent(type, { detail: event.data }));
    // The frame reports its height, so the phone is as tall as its content unless data-height fixed it.
    if (type === 'voipappz-size' && !script.dataset.height && event.data.height > 0) frame.style.height = `${Math.ceil(event.data.height)}px`;
  });
})();
