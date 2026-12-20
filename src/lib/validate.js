// Client-side validation mirrors the API rules (the server remains the authority).
export const PHONE = /^\+?[0-9\s\-()]{7,20}$/;
export const PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,100}$/;
export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const URL_OK = (v) => { try { const u = new URL(v); return u.protocol === 'http:' || u.protocol === 'https:'; } catch { return false; } };
const blank = (v) => v === undefined || v === null || String(v).trim() === '';
const timeMinutes = (v) => {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(String(v || ''));
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

export function validateLogin(v) {
  const e = {};
  if (blank(v.email) || !EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address.';
  if (blank(v.password)) e.password = 'Enter your password.';
  return e;
}
export function validateOrg(v, { withPassword = true } = {}) {
  const e = {};
  if (blank(v.name) || v.name.trim().length < 2) e.name = 'Organization name must be at least 2 characters.';
  else if (v.name.length > 150) e.name = 'Keep the name under 150 characters.';
  if (withPassword) {
    if (blank(v.email) || !EMAIL.test(v.email.trim())) e.email = 'Enter a valid email address.';
    if (!PASSWORD.test(v.password || '')) e.password = 'Use 8+ characters with an upper-case letter, a lower-case letter and a digit.';
    if (v.confirm !== v.password) e.confirm = 'Passwords do not match.';
  }
  if (!PHONE.test((v.phone || '').trim())) e.phone = 'Enter a valid phone number (7-20 digits, may start with +).';
  if ((v.description || '').length > 2000) e.description = 'Keep the description under 2000 characters.';
  return e;
}
// part: 'basics' | 'organizer' | 'all'
export function validateEvent(v, part = 'all', { isCreate = true, today } = {}) {
  const e = {};
  if (part !== 'organizer') {
    if (blank(v.name) || v.name.trim().length < 3) e.name = 'Event name must be at least 3 characters.';
    if (blank(v.category)) e.category = 'Choose or type a category.';
    if (blank(v.date)) e.date = 'Pick the event date.';
    else if (isCreate && today && v.date < today) e.date = 'Event date cannot be in the past.';
    if (blank(v.startTime)) e.startTime = 'Pick a start time.';
    if (blank(v.endTime)) e.endTime = 'Pick an end time.';
    else if (v.startTime) {
      const start = timeMinutes(v.startTime);
      const end = timeMinutes(v.endTime);
      const endsAtMidnight = end === 0;
      if (start !== null && end !== null && !endsAtMidnight && end <= start) e.endTime = 'End time must be after the start time.';
    }
    if (!v.isOnline && blank(v.venue)) e.venue = 'Venue is required for offline events.';
    if (v.isOnline && !blank(v.onlineLink) && !URL_OK(v.onlineLink)) e.onlineLink = 'Enter a valid link starting with http:// or https://';
    if (!blank(v.slug) && (!SLUG.test(v.slug) || v.slug.length < 3)) e.slug = 'Use 3+ lower-case letters, digits and single hyphens.';
    if ((v.description || '').length > 5000) e.description = 'Keep the description under 5000 characters.';
  }
  if (part !== 'basics') {
    if (blank(v.organizerName)) e.organizerName = 'Enter the organizer name.';
    if (blank(v.contactEmail) || !EMAIL.test(v.contactEmail.trim())) e.contactEmail = 'Enter a valid contact email.';
    if (!blank(v.contactPhone) && !PHONE.test(v.contactPhone.trim())) e.contactPhone = 'Enter a valid phone number.';
    if (!blank(v.videoUrl) && !URL_OK(v.videoUrl)) e.videoUrl = 'Enter a valid link starting with http:// or https://';
  }
  return e;
}
export function validateTicket(v) {
  const e = {};
  if (blank(v.name)) e.name = 'Give the category a name.';
  const q = Number(v.quantity);
  if (!Number.isInteger(q) || q < 1 || q > 1_000_000) e.quantity = 'Quantity must be a whole number of at least 1.';
  return e;
}
export function validateField(f, existingOptions = []) {
  const e = {};
  if (blank(f.label)) e.label = 'Give the field a label.';
  if (['Dropdown', 'Radio', 'Checkbox'].includes(f.type)) {
    const o = (f.options || []).map((x) => x.trim()).filter(Boolean);
    if (!o.length) e.options = 'Add at least one option.';
    else if (new Set(o.map((x) => x.toLowerCase())).size !== o.length) e.options = 'Options must be unique.';
  }
  const num = (x) => (x === '' || x === null || x === undefined ? null : Number(x));
  if (['ShortText', 'LongText'].includes(f.type) && num(f.minLength) !== null && num(f.maxLength) !== null && num(f.minLength) > num(f.maxLength)) e.minLength = 'Min length cannot exceed max length.';
  if (f.type === 'Number' && num(f.minValue) !== null && num(f.maxValue) !== null && num(f.minValue) > num(f.maxValue)) e.minValue = 'Min value cannot exceed max value.';
  return e;
}
// Validate one registration answer against a FormFieldDto (same rules as FormValidator on the server).
export function validateAnswer(f, raw) {
  const vals = (Array.isArray(raw) ? raw : [raw]).map((x) => (x ?? '').toString().trim()).filter(Boolean);
  if (!vals.length) return f.isRequired ? `${f.label} is required.` : '';
  const v = vals[0];
  switch (f.type) {
    case 'ShortText': case 'LongText': {
      const max = f.maxLength ?? (f.type === 'ShortText' ? 500 : 5000);
      if (v.length > max) return `${f.label} must be at most ${max} characters.`;
      if (f.minLength != null && v.length < f.minLength) return `${f.label} must be at least ${f.minLength} characters.`;
      return '';
    }
    case 'Email': return v.length > 200 || !EMAIL.test(v) ? `${f.label} must be a valid email address.` : '';
    case 'Phone': return PHONE.test(v) ? '' : `${f.label} must be a valid phone number.`;
    case 'Number': {
      const n = Number(v);
      if (Number.isNaN(n)) return `${f.label} must be a number.`;
      if (f.minValue != null && n < f.minValue) return `${f.label} must be at least ${f.minValue}.`;
      if (f.maxValue != null && n > f.maxValue) return `${f.label} must be at most ${f.maxValue}.`;
      return '';
    }
    case 'Date': return /^\d{4}-\d{2}-\d{2}$/.test(v) ? '' : `${f.label} must be a valid date.`;
    case 'Dropdown': case 'Radio': return f.options.includes(v) ? '' : `Choose a valid option for ${f.label}.`;
    case 'Checkbox': return vals.every((x) => f.options.includes(x)) ? '' : `Choose valid options for ${f.label}.`;
    default: return '';
  }
}
