export const FONTS = ['Inter', 'Roboto', 'Poppins', 'Open Sans', 'Montserrat', 'Lato', 'Nunito', 'Playfair Display', 'Merriweather'];
export const SERIF = ['Playfair Display', 'Merriweather'];
export const SECTION_TYPES = {
  About: { label: 'About the Event', title: 'About the Event', content: () => ({ text: '' }) },
  Schedule: { label: 'Event Schedule', title: 'Event Schedule', content: () => ({ items: [] }) },
  Speakers: { label: 'Speakers / Guests', title: 'Speakers & Guests', content: () => ({ items: [] }) },
  Sponsors: { label: 'Sponsors', title: 'Our Sponsors', content: () => ({ items: [] }) },
  Venue: { label: 'Venue Details', title: 'Venue Details', content: () => ({ address: '', mapUrl: '', notes: '' }) },
  Faqs: { label: 'FAQs', title: 'Frequently Asked Questions', content: () => ({ items: [] }) },
  Contact: { label: 'Contact Information', title: 'Contact Information', content: () => ({ email: '', phone: '', website: '' }) },
  Custom: { label: 'Custom text block', title: 'More information', content: () => ({ text: '' }) },
};
// Item schemas for list-style sections
export const ITEM_SCHEMA = {
  Schedule: { noun: 'session', fields: [['time', 'Time', 'text', 'e.g. 10:30 AM'], ['title', 'Session title', 'text'], ['description', 'Description', 'textarea']] },
  Speakers: { noun: 'speaker', fields: [['photoUrl', 'Photo', 'image'], ['name', 'Name', 'text'], ['title', 'Role / company', 'text'], ['bio', 'Short bio', 'textarea']] },
  Sponsors: { noun: 'sponsor', fields: [['logoUrl', 'Logo', 'image'], ['name', 'Name', 'text'], ['tier', 'Tier (e.g. Gold)', 'text'], ['website', 'Website', 'text', 'https://...']] },
  Faqs: { noun: 'question', fields: [['question', 'Question', 'text'], ['answer', 'Answer', 'textarea']] },
};
// Readable text colour (black/white) for a given background hex.
export function onColor(hex) {
  const h = (hex || '#000000').replace('#', ''); const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? '#0b1410' : '#ffffff';
}
export function embedUrl(u) {
  try {
    const x = new URL(u); const h = x.hostname.replace('www.', '');
    if (h === 'youtu.be') return `https://www.youtube.com/embed/${x.pathname.slice(1)}`;
    if (h.endsWith('youtube.com')) { const id = x.searchParams.get('v') || x.pathname.split('/').pop(); return id ? `https://www.youtube.com/embed/${id}` : ''; }
    if (h === 'vimeo.com') return `https://player.vimeo.com/video/${x.pathname.split('/').pop()}`;
  } catch { /* not a url */ }
  return '';
}
