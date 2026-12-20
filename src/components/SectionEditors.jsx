import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { ITEM_SCHEMA } from '../lib/lp.js';
import { IconButton, ImageUpload, Input, Button, Textarea } from './ui.jsx';

function ItemsEditor({ type, eventId, items, onChange }) {
  const sch = ITEM_SCHEMA[type];
  const upd = (i, k, v) => onChange(items.map((it, x) => (x === i ? { ...it, [k]: v } : it)));
  const mv = (i, d) => { const a = [...items]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
  return (
    <div className="stack">
      {items.map((it, i) => (
        <div className="item-card" key={i}>
          <div className="row between"><b className="small">{sch.noun[0].toUpperCase() + sch.noun.slice(1)} {i + 1}</b>
            <div className="row" style={{ gap: 2 }}><IconButton icon={ArrowUp} label={`Move ${sch.noun} ${i + 1} up`} disabled={i === 0} onClick={() => mv(i, -1)} /><IconButton icon={ArrowDown} label={`Move ${sch.noun} ${i + 1} down`} disabled={i === items.length - 1} onClick={() => mv(i, 1)} /><IconButton icon={Trash2} label={`Remove ${sch.noun} ${i + 1}`} onClick={() => onChange(items.filter((_, x) => x !== i))} /></div></div>
          {sch.fields.map(([k, label, kind, ph]) => kind === 'image'
            ? <ImageUpload key={k} label={label} height={86} compact value={it[k]} onFile={async (f) => upd(i, k, await api.upload(`/api/events/${eventId}/landing-page/images`, f))} onRemove={it[k] ? () => upd(i, k, '') : undefined} />
            : kind === 'textarea' ? <Textarea key={k} label={label} value={it[k] || ''} onChange={(e) => upd(i, k, e.target.value)} style={{ minHeight: 70 }} maxLength={1000} />
            : <Input key={k} label={label} value={it[k] || ''} onChange={(e) => upd(i, k, e.target.value)} placeholder={ph} maxLength={300} />)}
        </div>))}
      <Button variant="secondary" size="sm" icon={Plus} onClick={() => onChange([...items, Object.fromEntries(sch.fields.map(([k]) => [k, '']))])}>Add {sch.noun}</Button>
    </div>
  );
}

export default function SectionEditor({ section, eventId, onContent, onTitle }) {
  const c = section.content || {}; const set = (k, v) => onContent({ ...c, [k]: v }); const t = section.type;
  return (
    <>
      <Input label="Section title" value={section.title} onChange={(e) => onTitle(e.target.value)} maxLength={150} error={!section.title.trim() ? 'Title is required.' : ''} />
      {(t === 'About' || t === 'Custom') && <Textarea label="Text" value={c.text || ''} onChange={(e) => set('text', e.target.value)} style={{ minHeight: 150 }} hint="Line breaks are kept." />}
      {ITEM_SCHEMA[t] && <ItemsEditor type={t} eventId={eventId} items={Array.isArray(c.items) ? c.items : []} onChange={(items) => set('items', items)} />}
      {t === 'Venue' && (<><Input label="Address" value={c.address || ''} onChange={(e) => set('address', e.target.value)} maxLength={300} /><Input label="Map link" type="url" value={c.mapUrl || ''} onChange={(e) => set('mapUrl', e.target.value)} placeholder="https://maps.google.com/..." hint="Shows an 'Open in maps' button." /><Textarea label="Directions / notes" value={c.notes || ''} onChange={(e) => set('notes', e.target.value)} style={{ minHeight: 80 }} /></>)}
      {t === 'Contact' && (<><Input label="Email" type="email" value={c.email || ''} onChange={(e) => set('email', e.target.value)} /><Input label="Phone" type="tel" value={c.phone || ''} onChange={(e) => set('phone', e.target.value)} /><Input label="Website" type="url" value={c.website || ''} onChange={(e) => set('website', e.target.value)} placeholder="https://" /></>)}
    </>
  );
}
