// Only this request uses a cookie. JSON endpoints still authenticate with JWT.
const endpoint = `${(import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '')}/media/preview-session/`;
let pending;
let current;

export async function ensureMediaPreview(access) {
  if (!access || typeof fetch !== 'function') return;
  if (current?.access === access && current.until > Date.now()) return;
  if (pending?.access === access) return pending.promise;
  const previous = pending?.promise;
  const request = { access };
  pending = request;
  request.promise = (async () => {
    await previous;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { Authorization: `Bearer ${access}` },
        signal: controller.signal,
      });
      if (pending === request) {
        current = { access, until: Date.now() + (response.ok ? 4 * 60 * 1000 : 15000) };
      }
    } catch {
      if (pending === request) current = { access, until: Date.now() + 15000 };
    } finally {
      clearTimeout(timeout);
      if (pending === request) pending = undefined;
    }
  })();
  return request.promise;
}

export function clearMediaPreview() {
  current = undefined;
  const previous = pending?.promise;
  pending = undefined;
  if (typeof fetch !== 'function') return;
  const clear = { promise: Promise.resolve(previous).then(() =>
    fetch(endpoint, { method: 'DELETE', credentials: 'include', keepalive: true }),
  ).catch(() => undefined).finally(() => {
    if (pending === clear) pending = undefined;
  }) };
  pending = clear;
}
