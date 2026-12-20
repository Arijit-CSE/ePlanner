// In-memory mock of the ePlanner ASP.NET API. For local UI development and tests only.
// Run: npm run mock   (listens on :5270, same as the real API's http profile)
import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PORT = process.env.PORT || 5270;
const UP = path.join(process.cwd(), 'mock-api', 'uploads'); fs.mkdirSync(UP, { recursive: true });
const upload = multer({ dest: UP, limits: { fileSize: 5 * 1024 * 1024 } });
const app = express(); app.use(express.json({ limit: '2mb' })); app.use('/uploads', express.static(UP));

const db = { orgs: [], events: [], regs: [], seq: { org: 1, ev: 1, sec: 1, ff: 1, tk: 1, reg: 1, img: 1 }, sessions: new Map(), revoked: new Set() };
const ADMIN = { email: 'admin@platform.local', password: 'Admin@12345' };
const PHONE = /^\+?[0-9\s\-()]{7,20}$/, PASS = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,100}$/, SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/, EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/, COLOR = /^#[0-9A-Fa-f]{6}$/;
const FONTS = ['Inter', 'Roboto', 'Poppins', 'Open Sans', 'Montserrat', 'Lato', 'Nunito', 'Playfair Display', 'Merriweather'];
const TEMPLATES = [
  { id: 'classic', name: 'Classic', description: 'Banner on top, centered content, clear sections.', primaryColor: '#4F46E5', secondaryColor: '#0EA5E9', backgroundColor: '#FFFFFF', textColor: '#111827', fontFamily: 'Inter' },
  { id: 'modern', name: 'Modern', description: 'Bold full-width hero with a dark theme and accent colours.', primaryColor: '#F97316', secondaryColor: '#EC4899', backgroundColor: '#0F172A', textColor: '#F8FAFC', fontFamily: 'Poppins' },
  { id: 'minimal', name: 'Minimal', description: 'Clean, text-first layout with lots of whitespace.', primaryColor: '#111827', secondaryColor: '#6B7280', backgroundColor: '#FAFAF9', textColor: '#1C1917', fontFamily: 'Merriweather' },
  { id: 'aurora', name: 'Aurora', description: 'A colorful, centered hero with soft gradient accents.', primaryColor: '#7C3AED', secondaryColor: '#06B6D4', backgroundColor: '#F5F3FF', textColor: '#1E1B4B', fontFamily: 'Poppins' },
  { id: 'split', name: 'Split', description: 'A balanced two-column hero with event details beside the banner.', primaryColor: '#0F766E', secondaryColor: '#F59E0B', backgroundColor: '#F8FAFC', textColor: '#0F172A', fontFamily: 'Inter' },
  { id: 'editorial', name: 'Editorial', description: 'A refined, typography-led page with an inset event banner.', primaryColor: '#9A3412', secondaryColor: '#BE123C', backgroundColor: '#FFFBEB', textColor: '#292524', fontFamily: 'Playfair Display' }];
const PRESETS = [['College / University', 'ShortText'], ['Course / Branch', 'ShortText'], ['Year of study', 'Dropdown', ['1st year', '2nd year', '3rd year', '4th year']], ['Company', 'ShortText'], ['Designation', 'ShortText'], ['Age', 'Number'], ['Gender', 'Radio', ['Female', 'Male', 'Other', 'Prefer not to say']], ['Address', 'LongText']].map(([label, type, options = []]) => ({ label, type, isRequired: false, options }));

// ---- helpers
const iso = (d) => d.toISOString().replace('Z', ''); const now = () => iso(new Date()); const today = () => new Date().toISOString().slice(0, 10);
const problem = (res, status, title, extra = {}) => res.status(status).json({ type: 'about:blank', title, status, ...extra });
const invalid = (res, errors) => res.status(400).json({ type: 'about:blank', title: 'One or more validation errors occurred.', status: 400, errors });
const lc = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, [v]]));
const pc = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k[0].toUpperCase() + k.slice(1), [v]])); // model-binding style keys
const tt = (t) => (t && t.length === 5 ? t + ':00' : t); const bad = (t) => !/^\d\d:\d\d:\d\d$/.test(t || '');
const code = (n = 8) => [...crypto.randomBytes(n)].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const fileUrl = (f) => (f ? `/uploads/${f.filename}` : null);
const checkFile = (f) => (!f ? 'Please choose an image.' : !/\.(jpe?g|png|gif|webp)$/i.test(f.originalname) ? 'Only JPG, PNG, GIF or WEBP images are allowed.' : '');

const auth = (role) => (req, res, next) => {
  const t = (req.headers.authorization || '').replace('Bearer ', ''); const s = db.sessions.get(t);
  if (!s || db.revoked.has(t)) return problem(res, 401, 'Unauthorized');
  if (s.role === 'Organization') { const o = db.orgs.find((x) => x.id === s.orgId); if (!o?.isActive) return problem(res, 401, 'Unauthorized'); req.org = o; }
  if (role && s.role !== role) return problem(res, 403, 'Forbidden'); req.token = t; req.session = s; next();
};
const orgDto = (o) => ({ id: o.id, name: o.name, email: o.email, phone: o.phone, logoUrl: o.logoUrl, description: o.description, isActive: o.isActive, createdAt: o.createdAt });
const tokenFor = (s) => { const t = crypto.randomUUID(); db.sessions.set(t, s); return { token: t, expiresAt: iso(new Date(Date.now() + 8 * 3600e3)) }; };
const mine = (req, res, next) => { const e = db.events.find((x) => x.id === +req.params.id && x.orgId === req.org.id); if (!e) return problem(res, 404, 'Not found'); req.ev = e; next(); };
const confirmed = (e) => db.regs.filter((r) => r.eventId === e.id && r.status === 'Confirmed');
const seatInfo = (e) => {
  const total = e.tickets.reduce((a, t) => a + t.quantity, 0); const cap = e.maxRegistrations ? Math.min(total, e.maxRegistrations) : total; const used = confirmed(e).length;
  return { total: cap, used, remaining: Math.max(0, cap - used) };
};
function regStatus(e) {
  const s = seatInfo(e); const t = new Date(); let reason = null;
  if (e.status === 'Cancelled') reason = 'Cancelled'; else if (e.status !== 'Published' || e.isTakenDown) reason = 'NotPublished'; else if (e.registrationsClosed) reason = 'Closed';
  else if (e.registrationStart && t < new Date(e.registrationStart + 'Z')) reason = 'NotStarted'; else if (e.registrationEnd && t > new Date(e.registrationEnd + 'Z')) reason = 'Ended'; else if (s.remaining <= 0) reason = 'SoldOut';
  return { isOpen: !reason, reason, seatsRemaining: s.remaining, totalSeats: s.total, startsAt: e.registrationStart, endsAt: e.registrationEnd };
}
const evDto = (e) => ({ id: e.id, name: e.name, slug: e.slug, publicUrl: `${BASE}/event/${e.slug}`, description: e.description, category: e.category, date: e.date, startTime: e.startTime, endTime: e.endTime, venue: e.venue, isOnline: e.isOnline, onlineLink: e.onlineLink,
  organizerName: e.organizerName, contactEmail: e.contactEmail, contactPhone: e.contactPhone, bannerUrl: e.bannerUrl, logoUrl: e.logoUrl, videoUrl: e.videoUrl, status: e.status, registrationsClosed: e.registrationsClosed, isTakenDown: e.isTakenDown, takedownReason: e.takedownReason,
  maxRegistrations: e.maxRegistrations, registrationStart: e.registrationStart, registrationEnd: e.registrationEnd, registrationCount: confirmed(e).length, createdAt: e.createdAt, images: e.images });
const ffDto = (f, i) => ({ ...f, sortOrder: i });
const pageDto = (p) => ({ template: p.template, heading: p.heading, subheading: p.subheading, highlights: p.highlights, primaryColor: p.primaryColor, secondaryColor: p.secondaryColor, backgroundColor: p.backgroundColor, textColor: p.textColor, fontFamily: p.fontFamily });
const secDto = (s, i) => ({ id: s.id, type: s.type, title: s.title, isVisible: s.isVisible, sortOrder: i, content: s.content });
function publicDto(e, preview) {
  const o = db.orgs.find((x) => x.id === e.orgId); const rs = regStatus(e);
  return { slug: e.slug, publicUrl: `${BASE}/event/${e.slug}`, name: e.name, description: e.description, category: e.category, date: e.date, startTime: e.startTime, endTime: e.endTime, isOnline: e.isOnline, venue: e.isOnline ? null : e.venue, videoUrl: e.videoUrl, bannerUrl: e.bannerUrl, logoUrl: e.logoUrl, gallery: e.images,
    organizer: { organizationName: o.name, organizationLogoUrl: o.logoUrl, organizerName: e.organizerName, contactEmail: e.contactEmail, contactPhone: e.contactPhone }, page: pageDto(e.page), sections: e.sections.filter((s) => s.isVisible).map(secDto), formFields: e.fields.map(ffDto),
    tickets: e.tickets.map((t) => { const left = Math.min(Math.max(0, t.quantity - confirmed(e).filter((r) => r.ticketId === t.id).length), rs.seatsRemaining); return { id: t.id, name: t.name, description: t.description, remaining: left, soldOut: left <= 0 }; }), registration: rs, isPreview: preview };
}
function eventInput(b, res, { create, existing } = {}) {
  const e = {}; const s = (k) => (typeof b[k] === 'string' ? b[k].trim() : b[k]);
  if (!s('name') || s('name').length < 3 || s('name').length > 200) e.name = 'The field Name must be a string with a minimum length of 3 and a maximum length of 200.';
  if (!s('category')) e.category = 'The Category field is required.';
  if (!b.date) e.date = 'The Date field is required.'; if (!b.startTime) e.startTime = 'The StartTime field is required.'; if (!b.endTime) e.endTime = 'The EndTime field is required.';
  if (b.startTime && bad(b.startTime)) e['$.startTime'] = 'The JSON value could not be converted to System.Nullable`1[System.TimeOnly].'; if (b.endTime && bad(b.endTime)) e['$.endTime'] = 'The JSON value could not be converted to System.Nullable`1[System.TimeOnly].';
  if (!s('organizerName')) e.organizerName = 'The OrganizerName field is required.'; if (!s('contactEmail') || !EMAIL.test(s('contactEmail'))) e.contactEmail = 'The ContactEmail field is not a valid e-mail address.';
  if (b.contactPhone && !PHONE.test(b.contactPhone)) e.contactPhone = 'Enter a valid phone number.'; if (b.slug && (!SLUG.test(b.slug) || b.slug.length < 3)) e.slug = 'Use lower-case letters, digits and hyphens.';
  if (Object.keys(e).length) return invalid(res, Object.fromEntries(Object.entries(e).map(([k, v]) => [k.startsWith('$') ? k : k[0].toUpperCase() + k.slice(1), [v]])));
  const l = {};
  if (create && b.date < today()) l.date = 'Event date cannot be in the past.'; if (tt(b.endTime) !== 0 && tt(b.endTime) <= tt(b.startTime)) l.endTime = 'End time must be after start time.'; if (!b.isOnline && !s('venue')) l.venue = 'Venue is required for offline events.';
  if (Object.keys(l).length) return invalid(res, lc(l));
  return { name: s('name'), description: s('description') || null, category: s('category'), date: b.date, startTime: tt(b.startTime), endTime: tt(b.endTime), venue: s('venue') || null, isOnline: !!b.isOnline, onlineLink: b.isOnline ? b.onlineLink || null : null, organizerName: s('organizerName'), contactEmail: s('contactEmail'), contactPhone: s('contactPhone') || null, videoUrl: b.videoUrl || null };
}
const uniqueSlug = (base, exclude) => { let s = base || 'event', n = 2; while (db.events.some((e) => e.slug === s && e.id !== exclude)) s = `${base}-${n++}`; return s; };

// ---- auth
app.post('/api/auth/register', upload.single('Logo'), (req, res) => {
  const b = req.body; const e = {};
  if (!b.Name || b.Name.trim().length < 2) e.Name = 'The field Name must be a string with a minimum length of 2.'; if (!EMAIL.test(b.Email || '')) e.Email = 'The Email field is not a valid e-mail address.';
  if (!PHONE.test(b.Phone || '')) e.Phone = 'Enter a valid phone number.'; if (!PASS.test(b.Password || '')) e.Password = 'Password must be 8+ characters with upper-case, lower-case and a digit.';
  if (req.file && checkFile(req.file)) e.Logo = checkFile(req.file); if (Object.keys(e).length) return invalid(res, lc(e));
  if (db.orgs.some((o) => o.email.toLowerCase() === b.Email.toLowerCase())) return invalid(res, { email: ['This email is already registered.'] });
  const o = { id: db.seq.org++, name: b.Name.trim(), email: b.Email.trim(), phone: b.Phone.trim(), password: b.Password, description: b.Description || null, logoUrl: fileUrl(req.file), isActive: true, createdAt: now() }; db.orgs.push(o);
  res.status(201).json({ ...tokenFor({ role: 'Organization', orgId: o.id }), organization: orgDto(o) });
});
app.post('/api/auth/login', (req, res) => {
  const o = db.orgs.find((x) => x.email.toLowerCase() === (req.body.email || '').toLowerCase());
  if (!o || o.password !== req.body.password) return problem(res, 401, 'Invalid email or password.'); if (!o.isActive) return problem(res, 403, 'This account has been deactivated. Contact the platform administrator.');
  res.json({ ...tokenFor({ role: 'Organization', orgId: o.id }), organization: orgDto(o) });
});
app.post('/api/auth/admin/login', (req, res) => (req.body.email?.toLowerCase() === ADMIN.email && req.body.password === ADMIN.password ? res.json({ ...tokenFor({ role: 'Admin' }), email: ADMIN.email }) : problem(res, 401, 'Invalid email or password.')));
app.post('/api/auth/logout', auth(), (req, res) => { db.revoked.add(req.token); res.status(204).end(); });
app.get('/api/auth/me', auth('Organization'), (req, res) => res.json(orgDto(req.org)));
app.put('/api/auth/me', auth('Organization'), upload.single('Logo'), (req, res) => {
  const b = req.body; const e = {}; if (!b.Name || b.Name.trim().length < 2) e.Name = 'Name is required.'; if (!PHONE.test(b.Phone || '')) e.Phone = 'Enter a valid phone number.'; if (Object.keys(e).length) return invalid(res, lc(e));
  Object.assign(req.org, { name: b.Name.trim(), phone: b.Phone.trim(), description: b.Description || null }); if (req.file) req.org.logoUrl = fileUrl(req.file); res.json(orgDto(req.org));
});

// ---- dashboard
app.get('/api/dashboard', auth('Organization'), (req, res) => {
  const evs = db.events.filter((e) => e.orgId === req.org.id); const item = (e) => ({ id: e.id, name: e.name, slug: e.slug, date: e.date, status: e.status, registrationCount: confirmed(e).length });
  const recent = db.regs.filter((r) => evs.some((e) => e.id === r.eventId) && r.status === 'Confirmed').sort((a, b) => b.registeredAt.localeCompare(a.registeredAt)).slice(0, 8).map((r) => { const e = evs.find((x) => x.id === r.eventId); return { registrationId: r.code, participantName: r.name, email: r.email, eventId: e.id, eventName: e.name, ticketCategory: e.tickets.find((t) => t.id === r.ticketId)?.name, registeredAt: r.registeredAt }; });
  res.json({ totalEvents: evs.length, activeEvents: evs.filter((e) => e.status === 'Published' && e.date >= today()).length, totalRegistrations: evs.reduce((a, e) => a + confirmed(e).length, 0),
    upcomingEvents: evs.filter((e) => e.date >= today() && e.status !== 'Cancelled').sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5).map(item), pastEvents: evs.filter((e) => e.date < today()).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5).map(item), recentRegistrations: recent });
});

// ---- events
const org = auth('Organization');
app.get('/api/events', org, (req, res) => {
  const { status, search, timing } = req.query; const page = +req.query.page || 1, size = +req.query.pageSize || 20;
  let l = db.events.filter((e) => e.orgId === req.org.id); if (status) l = l.filter((e) => e.status === status); if (search) l = l.filter((e) => e.name.toLowerCase().includes(search.toLowerCase()));
  if (timing === 'upcoming') l = l.filter((e) => e.date >= today()); if (timing === 'past') l = l.filter((e) => e.date < today()); l.sort((a, b) => b.date.localeCompare(a.date));
  res.json({ items: l.slice((page - 1) * size, page * size).map(evDto), page, pageSize: size, total: l.length });
});
app.post('/api/events', org, (req, res) => {
  const v = eventInput(req.body, res, { create: true }); if (!v) return; if (res.headersSent) return;
  const base = req.body.slug || slugify(v.name); const slug = uniqueSlug(base); if (req.body.slug && slug !== base) return invalid(res, lc({ slug: 'This link is already taken.' }));
  const t = TEMPLATES[0]; const S = (type, title, content) => ({ id: db.seq.sec++, type, title, isVisible: true, content });
  const e = { id: db.seq.ev++, orgId: req.org.id, ...v, slug, bannerUrl: null, logoUrl: null, status: 'Draft', registrationsClosed: false, isTakenDown: false, takedownReason: null, maxRegistrations: null, registrationStart: null, registrationEnd: null, createdAt: now(), images: [], tickets: [],
    page: { template: 'classic', heading: null, subheading: null, highlights: [], primaryColor: t.primaryColor, secondaryColor: t.secondaryColor, backgroundColor: t.backgroundColor, textColor: t.textColor, fontFamily: t.fontFamily },
    sections: [S('About', 'About the Event', { text: v.description || '' }), S('Schedule', 'Event Schedule', { items: [] }), S('Venue', 'Venue Details', { address: v.venue || '', mapUrl: '', notes: '' }), S('Contact', 'Contact Information', { email: v.contactEmail, phone: v.contactPhone || '', website: '' })],
    fields: [{ id: db.seq.ff++, label: 'Full name', type: 'ShortText', isRequired: true, options: [], helpText: null, minLength: null, maxLength: null, minValue: null, maxValue: null, isProtected: true }, { id: db.seq.ff++, label: 'Email', type: 'Email', isRequired: true, options: [], helpText: null, minLength: null, maxLength: null, minValue: null, maxValue: null, isProtected: true }, { id: db.seq.ff++, label: 'Phone', type: 'Phone', isRequired: true, options: [], helpText: null, minLength: null, maxLength: null, minValue: null, maxValue: null, isProtected: false }] };
  db.events.push(e); res.status(201).json(evDto(e));
});
app.get('/api/events/:id', org, mine, (req, res) => res.json(evDto(req.ev)));
app.put('/api/events/:id', org, mine, (req, res) => { const v = eventInput(req.body, res, {}); if (!v || res.headersSent) return; Object.assign(req.ev, v); if (req.body.slug && req.ev.status === 'Draft') { const s = uniqueSlug(req.body.slug, req.ev.id); if (s !== req.body.slug) return invalid(res, lc({ slug: 'This link is already taken.' })); req.ev.slug = s; } res.json(evDto(req.ev)); });
app.delete('/api/events/:id', org, mine, (req, res) => { db.events = db.events.filter((e) => e.id !== req.ev.id); db.regs = db.regs.filter((r) => r.eventId !== req.ev.id); res.status(204).end(); });
const act = (name, fn) => app.post(`/api/events/:id/${name}`, org, mine, (req, res) => { const m = fn(req.ev); if (m) return problem(res, 409, m); res.json(evDto(req.ev)); });
act('publish', (e) => (e.isTakenDown ? 'This event was taken down by an administrator.' : e.status === 'Cancelled' ? 'A cancelled event cannot be published.' : !e.tickets.length ? 'Add at least one ticket category before publishing.' : void (e.status = 'Published')));
act('unpublish', (e) => (e.status !== 'Published' ? 'Only a published event can be unpublished.' : void (e.status = 'Unpublished')));
act('close-registrations', (e) => void (e.registrationsClosed = true)); act('open-registrations', (e) => void (e.registrationsClosed = false)); act('cancel', (e) => void (e.status = 'Cancelled'));
app.get('/api/events/:id/preview', org, mine, (req, res) => res.json(publicDto(req.ev, true)));
const img = (field) => (req, res) => { const m = checkFile(req.file); if (m) return invalid(res, lc({ file: m })); if (field === 'images') { if (req.ev.images.length >= 10) return invalid(res, lc({ file: 'At most 10 gallery images.' })); const i = { id: db.seq.img++, url: fileUrl(req.file), sortOrder: req.ev.images.length }; req.ev.images.push(i); return res.json(i); } req.ev[field === 'banner' ? 'bannerUrl' : 'logoUrl'] = fileUrl(req.file); res.json(evDto(req.ev)); };
['banner', 'logo', 'images'].forEach((k) => app.post(`/api/events/:id/${k}`, org, mine, upload.single('file'), img(k)));
app.delete('/api/events/:id/images/:imageId', org, mine, (req, res) => { req.ev.images = req.ev.images.filter((i) => i.id !== +req.params.imageId); res.status(204).end(); });
app.get('/api/events/:id/stats', org, mine, (req, res) => {
  const e = req.ev; const s = seatInfo(e); const days = {}; confirmed(e).forEach((r) => { const d = r.registeredAt.slice(0, 10); days[d] = (days[d] || 0) + 1; });
  res.json({ totalRegistrations: s.used, cancelled: db.regs.filter((r) => r.eventId === e.id && r.status === 'Cancelled').length, totalSeats: s.total, seatsRemaining: s.remaining,
    perCategory: e.tickets.map((t) => { const n = confirmed(e).filter((r) => r.ticketId === t.id).length; return { ticketCategoryId: t.id, name: t.name, quantity: t.quantity, registered: n, remaining: t.quantity - n }; }), registrationsOverTime: Object.entries(days).sort().map(([date, count]) => ({ date, count })) });
});

// ---- landing page
app.get('/api/landing-templates', (req, res) => res.json(TEMPLATES));
app.get('/api/events/:id/landing-page', org, mine, (req, res) => res.json({ page: pageDto(req.ev.page), sections: req.ev.sections.map(secDto) }));
app.put('/api/events/:id/landing-page', org, mine, (req, res) => {
  const b = req.body; const e = {}; if (!TEMPLATES.some((t) => t.id === b.template)) e.template = 'Unknown template.'; if (!FONTS.includes(b.fontFamily)) e.fontFamily = 'Unsupported font.';
  ['primaryColor', 'secondaryColor', 'backgroundColor', 'textColor'].forEach((k) => { if (!COLOR.test(b[k] || '')) e[k] = 'Use a hex colour like #1A2B3C.'; });
  const h = (b.highlights || []).map((x) => x.trim()).filter(Boolean); if (h.length > 12 || h.some((x) => x.length > 200)) e.highlights = 'At most 12 highlights of 200 characters each.'; if (Object.keys(e).length) return invalid(res, lc(e));
  Object.assign(req.ev.page, { template: b.template, heading: b.heading || null, subheading: b.subheading || null, highlights: h, primaryColor: b.primaryColor, secondaryColor: b.secondaryColor, backgroundColor: b.backgroundColor, textColor: b.textColor, fontFamily: b.fontFamily }); res.json(pageDto(req.ev.page));
});
app.post('/api/events/:id/landing-page/images', org, mine, upload.single('file'), (req, res) => { const m = checkFile(req.file); if (m) return invalid(res, lc({ file: m })); res.json(fileUrl(req.file)); });
app.post('/api/events/:id/landing-page/sections', org, mine, (req, res) => { const b = req.body; if (!b.title?.trim()) return invalid(res, pc({ title: 'The Title field is required.' })); const s = { id: db.seq.sec++, type: b.type, title: b.title.trim(), isVisible: b.isVisible !== false, content: b.content || {} }; req.ev.sections.push(s); res.status(201).json(secDto(s, req.ev.sections.length - 1)); });
app.put('/api/events/:id/landing-page/sections/order', org, mine, (req, res) => { const ids = req.body; if (ids.length !== req.ev.sections.length) return invalid(res, lc({ orderedIds: 'Provide every section id exactly once.' })); req.ev.sections = ids.map((i) => req.ev.sections.find((s) => s.id === i)); res.json(req.ev.sections.map(secDto)); });
app.put('/api/events/:id/landing-page/sections/:sid', org, mine, (req, res) => { const s = req.ev.sections.find((x) => x.id === +req.params.sid); if (!s) return problem(res, 404, 'Not found'); if (!req.body.title?.trim()) return invalid(res, pc({ title: 'The Title field is required.' })); Object.assign(s, { title: req.body.title.trim(), isVisible: !!req.body.isVisible, content: req.body.content ?? {} }); res.json(secDto(s, req.ev.sections.indexOf(s))); });
app.delete('/api/events/:id/landing-page/sections/:sid', org, mine, (req, res) => { req.ev.sections = req.ev.sections.filter((s) => s.id !== +req.params.sid); res.status(204).end(); });
app.post('/api/events/:id/landing-page/sections/:sid/move', org, mine, (req, res) => { const l = req.ev.sections; const i = l.findIndex((s) => s.id === +req.params.sid); const j = req.query.direction === 'up' ? i - 1 : i + 1; if (i < 0) return problem(res, 404, 'Not found'); if (j >= 0 && j < l.length) [l[i], l[j]] = [l[j], l[i]]; res.json(l.map(secDto)); });

// ---- form fields
app.get('/api/form-presets', org, (req, res) => res.json(PRESETS));
app.get('/api/events/:id/form-fields', org, mine, (req, res) => res.json(req.ev.fields.map(ffDto)));
const fieldBody = (b, res) => {
  const e = {}; if (!b.label?.trim()) e.label = 'The Label field is required.'; if (!b.type) e.type = 'The Type field is required.'; const o = (b.options || []).map((x) => x.trim()).filter(Boolean);
  if (['Dropdown', 'Radio', 'Checkbox'].includes(b.type) && !o.length) e.options = 'Add at least one option.'; if (b.minLength != null && b.maxLength != null && b.minLength > b.maxLength) e.minLength = 'Min length cannot exceed max length.'; if (Object.keys(e).length) { invalid(res, lc(e)); return null; }
  return { label: b.label.trim(), type: b.type, isRequired: !!b.isRequired, options: ['Dropdown', 'Radio', 'Checkbox'].includes(b.type) ? o : [], helpText: b.helpText || null, minLength: b.minLength ?? null, maxLength: b.maxLength ?? null, minValue: b.minValue ?? null, maxValue: b.maxValue ?? null };
};
app.post('/api/events/:id/form-fields', org, mine, (req, res) => { const v = fieldBody(req.body, res); if (!v) return; const f = { id: db.seq.ff++, ...v, isProtected: false }; req.ev.fields.push(f); res.status(201).json(ffDto(f, req.ev.fields.length - 1)); });
app.put('/api/events/:id/form-fields/order', org, mine, (req, res) => { req.ev.fields = req.body.map((i) => req.ev.fields.find((f) => f.id === i)); res.json(req.ev.fields.map(ffDto)); });
app.put('/api/events/:id/form-fields/:fid', org, mine, (req, res) => { const f = req.ev.fields.find((x) => x.id === +req.params.fid); if (!f) return problem(res, 404, 'Not found'); const v = fieldBody(req.body, res); if (!v) return; if (f.isProtected) { v.type = f.type; v.isRequired = true; } Object.assign(f, v); res.json(ffDto(f, 0)); });
app.delete('/api/events/:id/form-fields/:fid', org, mine, (req, res) => { const f = req.ev.fields.find((x) => x.id === +req.params.fid); if (f?.isProtected) return problem(res, 409, 'The name and email fields cannot be removed.'); req.ev.fields = req.ev.fields.filter((x) => x.id !== +req.params.fid); res.status(204).end(); });

// ---- tickets
const tkDto = (e, t, i) => { const n = confirmed(e).filter((r) => r.ticketId === t.id).length; return { id: t.id, name: t.name, description: t.description, quantity: t.quantity, registered: n, remaining: Math.max(0, t.quantity - n), sortOrder: i }; };
const tkBody = (b, res) => { const e = {}; if (!b.name?.trim()) e.name = 'The Name field is required.'; if (!Number.isInteger(b.quantity) || b.quantity < 1) e.quantity = 'The field Quantity must be between 1 and 1000000.'; if (Object.keys(e).length) { invalid(res, lc(e)); return null; } return { name: b.name.trim(), description: b.description || null, quantity: b.quantity }; };
app.get('/api/events/:id/tickets', org, mine, (req, res) => res.json(req.ev.tickets.map((t, i) => tkDto(req.ev, t, i))));
app.post('/api/events/:id/tickets', org, mine, (req, res) => { const v = tkBody(req.body, res); if (!v) return; if (req.ev.tickets.some((t) => t.name.toLowerCase() === v.name.toLowerCase())) return invalid(res, lc({ name: 'A category with this name already exists.' })); const t = { id: db.seq.tk++, ...v }; req.ev.tickets.push(t); res.status(201).json(tkDto(req.ev, t, 0)); });
app.put('/api/events/:id/tickets/:tid', org, mine, (req, res) => { const t = req.ev.tickets.find((x) => x.id === +req.params.tid); if (!t) return problem(res, 404, 'Not found'); const v = tkBody(req.body, res); if (!v) return; const n = confirmed(req.ev).filter((r) => r.ticketId === t.id).length; if (v.quantity < n) return invalid(res, lc({ quantity: `${n} people have already registered for this category.` })); Object.assign(t, v); res.json(tkDto(req.ev, t, 0)); });
app.delete('/api/events/:id/tickets/:tid', org, mine, (req, res) => { if (db.regs.some((r) => r.eventId === req.ev.id && r.ticketId === +req.params.tid)) return problem(res, 409, 'This category has registrations and cannot be deleted.'); req.ev.tickets = req.ev.tickets.filter((t) => t.id !== +req.params.tid); res.status(204).end(); });
const settings = (e) => { const s = seatInfo(e); return { maxRegistrations: e.maxRegistrations, registrationStart: e.registrationStart, registrationEnd: e.registrationEnd, totalSeats: s.total, registered: s.used, seatsRemaining: s.remaining, registrationsClosed: e.registrationsClosed }; };
app.get('/api/events/:id/registration-settings', org, mine, (req, res) => res.json(settings(req.ev)));
app.put('/api/events/:id/registration-settings', org, mine, (req, res) => { const b = req.body; if (b.registrationStart && b.registrationEnd && new Date(b.registrationEnd) <= new Date(b.registrationStart)) return invalid(res, lc({ registrationEnd: 'End must be after start.' })); if (b.maxRegistrations != null && b.maxRegistrations < confirmed(req.ev).length) return invalid(res, lc({ maxRegistrations: 'Cannot be lower than current registrations.' })); Object.assign(req.ev, { maxRegistrations: b.maxRegistrations ?? null, registrationStart: b.registrationStart ? iso(new Date(b.registrationStart)) : null, registrationEnd: b.registrationEnd ? iso(new Date(b.registrationEnd)) : null }); res.json(settings(req.ev)); });

// ---- public
const visible = (e) => e && !e.isTakenDown && (e.status === 'Published' || e.status === 'Cancelled');
app.get('/api/public/events/:slug', (req, res) => { const e = db.events.find((x) => x.slug === req.params.slug); return visible(e) ? res.json(publicDto(e, false)) : problem(res, 404, 'This event page is not available.'); });
app.post('/api/public/events/:slug/register', (req, res) => {
  const e = db.events.find((x) => x.slug === req.params.slug); if (!visible(e)) return problem(res, 404, 'This event page is not available.');
  const b = req.body; const errors = {}; const t = e.tickets.find((x) => x.id === b.ticketCategoryId); if (!t) errors.ticketCategoryId = ['Choose a valid ticket category.'];
  const ans = {}; (b.answers || []).forEach((a) => (ans[a.fieldId] = a));
  e.fields.forEach((f) => {
    const a = ans[f.id] || {}; const vals = f.type === 'Checkbox' ? (a.values || []) : a.value ? [a.value.trim()] : []; const k = `answers[${f.id}]`;
    if (!vals.length) { if (f.isRequired) errors[k] = [`${f.label} is required.`]; return; } const v = vals[0];
    if (f.type === 'Email' && !EMAIL.test(v)) errors[k] = [`${f.label} must be a valid email address.`]; else if (f.type === 'Phone' && !PHONE.test(v)) errors[k] = [`${f.label} must be a valid phone number.`];
    else if (f.type === 'Number' && (Number.isNaN(+v) || (f.minValue != null && +v < f.minValue) || (f.maxValue != null && +v > f.maxValue))) errors[k] = [`${f.label} is out of range.`];
    else if (['ShortText', 'LongText'].includes(f.type) && ((f.minLength != null && v.length < f.minLength) || (f.maxLength != null && v.length > f.maxLength))) errors[k] = [`${f.label} length is invalid.`];
    else if (['Dropdown', 'Radio'].includes(f.type) && !f.options.includes(v)) errors[k] = [`Choose a valid option for ${f.label}.`];
  });
  if (Object.keys(errors).length) return invalid(res, errors);
  const rs = regStatus(e); if (!rs.isOpen) return problem(res, 409, 'Registrations are closed.', { detail: rs.reason, reason: rs.reason });
  if (confirmed(e).filter((r) => r.ticketId === t.id).length >= t.quantity) return problem(res, 409, `'${t.name}' is sold out.`, { reason: 'TicketSoldOut' });
  const emailF = e.fields.find((f) => f.type === 'Email' && f.isProtected); const nameF = e.fields.find((f) => f.isProtected && f.type === 'ShortText'); const phoneF = e.fields.find((f) => f.type === 'Phone');
  const email = (ans[emailF.id]?.value || '').trim(); if (confirmed(e).some((r) => r.email.toLowerCase() === email.toLowerCase())) return problem(res, 409, 'This email address is already registered for the event.', { reason: 'Duplicate' });
  const r = { id: db.seq.reg++, eventId: e.id, ticketId: t.id, code: `EVT-${code(8)}`, name: ans[nameF.id].value.trim(), email, phone: phoneF ? (ans[phoneF.id]?.value || null) : null, status: 'Confirmed', registeredAt: now(), answers: e.fields.map((f) => ({ label: f.label, value: f.type === 'Checkbox' ? (ans[f.id]?.values || []).join(', ') : ans[f.id]?.value?.trim() || '' })) };
  db.regs.push(r); console.log(`[mock email] confirmation -> ${email} (${r.code})`); res.status(201).json(confirmation(r));
});
const confirmation = (r) => { const e = db.events.find((x) => x.id === r.eventId); return { registrationId: r.code, eventName: e.name, eventSlug: e.slug, date: e.date, startTime: e.startTime, endTime: e.endTime, venue: e.venue, isOnline: e.isOnline, onlineLink: e.onlineLink, ticketCategory: e.tickets.find((t) => t.id === r.ticketId).name, participantName: r.name, email: r.email, registeredAt: r.registeredAt, status: r.status, ticketQrUrl: `/api/public/registrations/${r.code}/ticket` }; };
app.get('/api/public/registrations/:code', (req, res) => { const r = db.regs.find((x) => x.code === req.params.code); return r ? res.json(confirmation(r)) : problem(res, 404, 'Not found'); });
app.get('/api/public/registrations/:code/ticket', (req, res) => {
  const r = db.regs.find((x) => x.code === req.params.code && x.status === 'Confirmed'); if (!r) return problem(res, 404, 'Not found');
  const cells = [...r.code].flatMap((c, i) => [...Array(7)].map((_, j) => ((c.charCodeAt(0) * (j + 3) + i * j) % 3 ? `<rect x="${i * 10 + 10}" y="${j * 10 + 10}" width="9" height="9"/>` : ''))).join('');
  res.set('Content-Type', 'image/svg+xml'); if (req.query.download === 'true') res.set('Content-Disposition', `attachment; filename="ticket-${r.code}.svg"`); res.send(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200"><rect width="100" height="100" fill="#fff"/><g fill="#0e2515">${cells}</g></svg>`);
});

// ---- participants
const filt = (e, q) => db.regs.filter((r) => r.eventId === e.id).filter((r) => (!q.status || r.status === q.status) && (!q.ticketCategoryId || r.ticketId === +q.ticketCategoryId) && (!q.from || r.registeredAt.slice(0, 10) >= q.from) && (!q.to || r.registeredAt.slice(0, 10) <= q.to)
  && (!q.search || [r.name, r.email, r.phone || '', r.code].some((x) => x.toLowerCase().includes(q.search.toLowerCase())))).sort((a, b) => b.registeredAt.localeCompare(a.registeredAt));
const pItem = (e, r) => ({ id: r.id, registrationId: r.code, name: r.name, email: r.email, phone: r.phone, ticketCategoryId: r.ticketId, ticketCategory: e.tickets.find((t) => t.id === r.ticketId)?.name, status: r.status, registeredAt: r.registeredAt });
app.get('/api/events/:id/participants/export', org, mine, (req, res) => { const rows = filt(req.ev, req.query); const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`; res.set('Content-Type', 'text/csv'); res.send(['Registration ID,Name,Email,Phone,Ticket,Status,Registered at', ...rows.map((r) => [r.code, r.name, r.email, r.phone, pItem(req.ev, r).ticketCategory, r.status, r.registeredAt].map(q).join(','))].join('\n')); });
app.get('/api/events/:id/participants', org, mine, (req, res) => { const page = +req.query.page || 1, size = +req.query.pageSize || 25; const l = filt(req.ev, req.query); res.json({ items: l.slice((page - 1) * size, page * size).map((r) => pItem(req.ev, r)), page, pageSize: size, total: l.length }); });
app.get('/api/events/:id/participants/:rid', org, mine, (req, res) => { const r = db.regs.find((x) => x.id === +req.params.rid && x.eventId === req.ev.id); return r ? res.json({ ...pItem(req.ev, r), answers: r.answers }) : problem(res, 404, 'Not found'); });
app.post('/api/events/:id/participants/:rid/cancel', org, mine, (req, res) => { const r = db.regs.find((x) => x.id === +req.params.rid && x.eventId === req.ev.id); if (!r) return problem(res, 404, 'Not found'); r.status = 'Cancelled'; res.status(204).end(); });

// ---- admin
const adm = auth('Admin');
app.get('/api/admin/stats', adm, (req, res) => res.json({ organizations: db.orgs.length, activeOrganizations: db.orgs.filter((o) => o.isActive).length, events: db.events.length, publishedEvents: db.events.filter((e) => e.status === 'Published' && !e.isTakenDown).length, totalRegistrations: db.regs.filter((r) => r.status === 'Confirmed').length }));
app.get('/api/admin/organizations', adm, (req, res) => { const { search, isActive } = req.query; const page = +req.query.page || 1, size = +req.query.pageSize || 25; let l = db.orgs.filter((o) => (!search || (o.name + o.email).toLowerCase().includes(search.toLowerCase())) && (isActive === undefined || isActive === '' || o.isActive === (isActive === 'true')));
  res.json({ items: l.slice((page - 1) * size, page * size).map((o) => ({ id: o.id, name: o.name, email: o.email, phone: o.phone, isActive: o.isActive, createdAt: o.createdAt, eventCount: db.events.filter((e) => e.orgId === o.id).length, registrationCount: db.events.filter((e) => e.orgId === o.id).reduce((a, e) => a + confirmed(e).length, 0) })), page, pageSize: size, total: l.length }); });
['activate', 'deactivate'].forEach((a) => app.post(`/api/admin/organizations/:id/${a}`, adm, (req, res) => { const o = db.orgs.find((x) => x.id === +req.params.id); if (!o) return problem(res, 404, 'Not found'); o.isActive = a === 'activate'; res.status(204).end(); }));
app.get('/api/admin/events', adm, (req, res) => { const { search, status, takenDown } = req.query; const page = +req.query.page || 1, size = +req.query.pageSize || 25; const l = db.events.filter((e) => (!search || e.name.toLowerCase().includes(search.toLowerCase())) && (!status || e.status === status) && (takenDown === undefined || takenDown === '' || e.isTakenDown === (takenDown === 'true')));
  res.json({ items: l.slice((page - 1) * size, page * size).map((e) => ({ id: e.id, name: e.name, slug: e.slug, organizationId: e.orgId, organizationName: db.orgs.find((o) => o.id === e.orgId).name, date: e.date, status: e.status, isTakenDown: e.isTakenDown, takedownReason: e.takedownReason, registrationCount: confirmed(e).length })), page, pageSize: size, total: l.length }); });
app.post('/api/admin/events/:id/takedown', adm, (req, res) => { const e = db.events.find((x) => x.id === +req.params.id); if (!e) return problem(res, 404, 'Not found'); if ((req.body.reason || '').trim().length < 3) return invalid(res, pc({ reason: 'The field Reason must be a string with a minimum length of 3.' })); e.isTakenDown = true; e.takedownReason = req.body.reason.trim(); res.status(204).end(); });
app.post('/api/admin/events/:id/restore', adm, (req, res) => { const e = db.events.find((x) => x.id === +req.params.id); if (!e) return problem(res, 404, 'Not found'); e.isTakenDown = false; e.takedownReason = null; res.status(204).end(); });

app.listen(PORT, () => console.log(`ePlanner mock API on http://localhost:${PORT}  (admin: ${ADMIN.email} / ${ADMIN.password})`));
