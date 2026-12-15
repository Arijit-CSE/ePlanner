// Thin fetch wrapper around the ASP.NET API. Normalises ProblemDetails / ValidationProblemDetails.
const BASE = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const KEY = 'eplanner.session';

export const assetUrl = (u) => (!u ? '' : /^(https?:|data:|blob:)/i.test(u) ? u : BASE + u);

export const getSession = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
export const setSession = (s) => (s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY));

const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
// "Name" -> "name", "$.startTime" -> "startTime"; "answers[12]" is kept as is.
const normKey = (k) => lowerFirst(k.replace(/^\$\./, ''));

export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}, reason = null) {
    super(message);
    this.status = status; this.fieldErrors = fieldErrors; this.reason = reason;
  }
}

async function toError(res) {
  let body = null;
  try { body = await res.json(); } catch { /* not JSON */ }
  const fieldErrors = {};
  if (body?.errors) for (const [k, v] of Object.entries(body.errors)) fieldErrors[normKey(k)] = Array.isArray(v) ? v[0] : String(v);
  let message = body?.detail || body?.title || '';
  if (res.status === 400 && Object.keys(fieldErrors).length) message = Object.values(fieldErrors)[0];
  if (res.status === 429) message = 'Too many attempts. Please wait a minute and try again.';
  if (res.status === 403 && !message) message = 'You do not have access to this.';
  if (!message) message = res.status >= 500 ? 'Something went wrong on our side. Please try again.' : 'Request failed.';
  return new ApiError(res.status, message, fieldErrors, body?.reason || null);
}

async function request(method, path, { body, form, auth = true, blob = false, signal } = {}) {
  const headers = {};
  const s = getSession();
  if (auth && s?.token) headers.Authorization = `Bearer ${s.token}`;
  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch(BASE + path, { method, headers, body: payload, signal }); }
  catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new ApiError(0, 'Cannot reach the server. Check your connection and that the API is running.');
  }
  if (!res.ok) {
    if (res.status === 401 && auth && s?.token) window.dispatchEvent(new CustomEvent('eplanner:unauthorized'));
    throw await toError(res);
  }
  if (blob) return res.blob();
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export const qs = (o = {}) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  get: (p, o) => request('GET', p, o),
  post: (p, body, o) => request('POST', p, { body, ...o }),
  put: (p, body, o) => request('PUT', p, { body, ...o }),
  del: (p, o) => request('DELETE', p, o),
  upload: (p, file, method = 'POST') => { const f = new FormData(); f.append('file', file); return request(method, p, { form: f }); },
  form: (method, p, form, o) => request(method, p, { form, ...o }),
  async download(path, fallbackName) {
    const blob = await request('GET', path, { blob: true });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: fallbackName });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  },
};
