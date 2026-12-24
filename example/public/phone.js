// The one-line install: <script src=".../phone.js"></script> puts the phone where the tag is.
// It adds the iframe (frame.html) with this page as its `origin`, and gives the page
// VoipAppz.dial(number), .hangup(), .answer() and `voipappz-status` / `voipappz-call` / `voipappz-event` events.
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
    debug('command', message);
    frame.contentWindow.postMessage(message, base.origin);
  };
  window.VoipAppz = {
    frame,
    dial: (number) => send({ type: 'voipappz-dial', number: String(number) }),
    hangup: () => send({ type: 'voipappz-hangup' }),
    answer: () => send({ type: 'voipappz-answer' }),
  };
  window.addEventListener('message', (event) => {
    if (event.origin !== base.origin || event.source !== frame.contentWindow) return;
    const { type } = event.data ?? {};
    if (type !== 'voipappz-size') debug('event', event.data);
    if (type === 'voipappz-status' || type === 'voipappz-call' || type === 'voipappz-event') window.dispatchEvent(new CustomEvent(type, { detail: event.data }));
    // The frame reports its height, so the phone is as tall as its content unless data-height fixed it.
    if (type === 'voipappz-size' && !script.dataset.height && event.data.height > 0) frame.style.height = `${Math.ceil(event.data.height)}px`;
  });
})();
