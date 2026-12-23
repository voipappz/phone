export async function fetchPhoneToken(url = '/api/phone-token') {
  const response = await fetch(url, { cache: 'no-store', credentials: 'same-origin', redirect: 'error' });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof payload?.error === 'string' ? payload.error : `Token endpoint returned HTTP ${response.status}`;
    throw Object.assign(new Error(message), { status: response.status });
  }
  return payload;
}
