// The API returns UTC DateTimes without a "Z"; treat them as UTC.
export const parseUtc = (s) => (!s ? null : new Date(/([zZ]|[+-]\d\d:?\d\d)$/.test(s) ? s : s + 'Z'));
const dateFrom = (d) => { const [y, m, day] = d.split('-').map(Number); return new Date(y, m - 1, day); };

export const fmtDate = (d, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) =>
  d ? new Intl.DateTimeFormat(undefined, opts).format(dateFrom(d)) : '';
export const fmtDay = (d) => fmtDate(d, { day: 'numeric', month: 'short' });
export const fmtTime = (t) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(2000, 0, 1, h, m));
};
export const fmtDateTime = (s) => {
  const d = parseUtc(s);
  return d ? new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(d) : '';
};
export const timeAgo = (s) => {
  const d = parseUtc(s); if (!d) return '';
  const sec = Math.round((Date.now() - d.getTime()) / 1000);
  if (sec < 60) return 'just now';
  const units = [[60, 'min'], [3600, 'hr'], [86400, 'day']];
  if (sec < 3600) return `${Math.floor(sec / 60)} min ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} hr ago`;
  if (sec < 86400 * 30) return `${Math.floor(sec / 86400)} d ago`;
  return fmtDateTime(s);
};
// <input type="time"> gives HH:mm; the API (System.Text.Json TimeOnly) wants HH:mm:ss.
export const toApiTime = (t) => (t && t.length === 5 ? t + ':00' : t || '');
export const toInputTime = (t) => (t ? t.slice(0, 5) : '');
// ISO UTC string -> value for <input type="datetime-local"> in the viewer's timezone
export const toLocalInput = (s) => {
  const d = parseUtc(s); if (!d) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
export const fromLocalInput = (v) => (v ? new Date(v).toISOString() : null);
export const todayStr = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
export const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
export const plural = (n, w, p = w + 's') => `${n} ${n === 1 ? w : p}`;
export const initials = (s = '') => s.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
export const publicLink = (slug) => `${window.location.origin}/event/${slug}`;
export const safeUrl = (u) => { try { const x = new URL(u, 'https://x.invalid'); return /^(https?:|mailto:|tel:)/.test(x.protocol) && (u.startsWith('http') || u.startsWith('mailto') || u.startsWith('tel')) ? u : ''; } catch { return ''; } };

export const STATUS = {
  Draft: { label: 'Draft', tone: 'neutral' },
  Published: { label: 'Published', tone: 'green' },
  Unpublished: { label: 'Unpublished', tone: 'amber' },
  Cancelled: { label: 'Cancelled', tone: 'red' },
};
export const CLOSED_REASONS = {
  Cancelled: 'This event has been cancelled.',
  NotPublished: 'Registration is not open for this event.',
  Closed: 'Registrations have been closed by the organizer.',
  NotStarted: 'Registration has not opened yet.',
  Ended: 'The registration period has ended.',
  SoldOut: 'All seats are taken.',
};
export const FIELD_TYPES = [
  ['ShortText', 'Short text'], ['LongText', 'Long text'], ['Email', 'Email'], ['Phone', 'Phone'], ['Number', 'Number'],
  ['Dropdown', 'Dropdown'], ['Radio', 'Radio buttons'], ['Checkbox', 'Checkboxes'], ['Date', 'Date'],
];
export const CATEGORIES = ['Conference', 'Workshop', 'Hackathon', 'Meetup', 'Webinar', 'Festival', 'Seminar', 'Sports', 'Cultural', 'Networking', 'Other'];
