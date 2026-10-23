// Signs every mutating /api/ request with the per-launch dashboard token.
// The server rejects POST, PUT, PATCH, and DELETE without it, which stops
// other websites in the same browser from driving the local API.

const token = document.querySelector('meta[name="brommie-token"]')?.content || '';
const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const nativeFetch = window.fetch.bind(window);

window.fetch = (input, init = {}) => {
  const url = typeof input === 'string' ? input : input?.url || '';
  const method = String(init.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
  const sameOrigin = url.startsWith('/') || url.startsWith(window.location.origin);
  if (!MUTATING.has(method) || !sameOrigin || !new URL(url, window.location.origin).pathname.startsWith('/api/')) {
    return nativeFetch(input, init);
  }
  const headers = new Headers(init.headers || {});
  headers.set('X-Brommie-Token', token);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return nativeFetch(input, { ...init, headers });
};
