import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowDown, ArrowLeft, ArrowUp, ChevronDown, ChevronRight, Eye, EyeOff, Monitor, Palette, Plus, Rocket, Save, Smartphone, Tablet, Trash2, Type, Layers, Image as ImageIcon, Check } from 'lucide-react';
import { api } from '../lib/api.js';
import { useFetch, useTitle } from '../lib/hooks.js';
import { FONTS, SECTION_TYPES } from '../lib/lp.js';
import { fromEvent, toInput } from '../components/EventForm.jsx';
import LandingView, { LandingSkeleton } from '../components/LandingView.jsx';
import RegistrationForm from '../components/RegistrationForm.jsx';
import MediaManager from '../components/MediaManager.jsx';
import SectionEditor from '../components/SectionEditors.jsx';
import Logo from '../components/Logo.jsx';
import { Button, Empty, ErrorState, Field, IconButton, Input, Skeleton, Textarea, useConfirm, useToast } from '../components/ui.jsx';

const HEX = /^#[0-9A-Fa-f]{6}$/;
function ColorField({ label, value, onChange }) {
  const [t, setT] = useState(value); useEffect(() => setT(value), [value]);
  return (
    <Field label={label} error={t && !HEX.test(t) ? 'Use a hex color like #1A2B3C' : ''}>{(a) => (
      <div className="row" style={{ gap: 8 }}><input type="color" className="swatch" aria-label={`${label} picker`} value={HEX.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        <input className="input" {...a} value={t} maxLength={7} onChange={(e) => { setT(e.target.value); if (HEX.test(e.target.value)) onChange(e.target.value.toUpperCase()); }} style={{ fontFamily: 'ui-monospace, monospace' }} /></div>)}</Field>
  );
}
const TABS = [['design', 'Design', Palette], ['content', 'Content', Type], ['sections', 'Sections', Layers], ['media', 'Media', ImageIcon]];
const DEVICES = [['desktop', 'Desktop', Monitor, '100%'], ['tablet', 'Tablet', Tablet, '768px'], ['mobile', 'Phone', Smartphone, '390px']];

export default function Builder() {
  const { id } = useParams(); const nav = useNavigate(); const toast = useToast(); const confirm = useConfirm();
  const ed = useFetch(() => api.get(`/api/events/${id}/landing-page`), [id]);
  const base = useFetch(() => api.get(`/api/events/${id}/preview`), [id]);
  const ev = useFetch(() => api.get(`/api/events/${id}`), [id]);
  const tpls = useFetch(() => api.get('/api/landing-templates', { auth: false }), []);
  useTitle(ev.data ? `Page builder · ${ev.data.name}` : 'Page builder');

  const [tab, setTab] = useState('design'); const [device, setDevice] = useState('desktop'); const [mobileView, setMobileView] = useState('edit');
  const [page, setPage] = useState(null); const [secs, setSecs] = useState([]); const [dirtySecs, setDirtySecs] = useState(() => new Set()); const [pageDirty, setPageDirty] = useState(false);
  const [desc, setDesc] = useState(null); const [openId, setOpenId] = useState(null); const [saving, setSaving] = useState(false); const [publishing, setPublishing] = useState(false); const [menu, setMenu] = useState(false); const [busyId, setBusyId] = useState(null);
  const init = useRef(false);
  useEffect(() => { if (ed.data && !init.current) { init.current = true; setPage(ed.data.page); setSecs(ed.data.sections); } }, [ed.data]);
  const dirty = pageDirty || dirtySecs.size > 0 || desc !== null;
  useEffect(() => { if (!dirty) return; const h = (e) => { e.preventDefault(); e.returnValue = ''; }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h); }, [dirty]);

  const editPage = (patch) => { setPage((p) => ({ ...p, ...patch })); setPageDirty(true); };
  const editSec = (sid, patch) => { setSecs((l) => l.map((s) => (s.id === sid ? { ...s, ...patch } : s))); setDirtySecs((d) => new Set(d).add(sid)); };

  const applyTemplate = (t) => editPage({ template: t.id, primaryColor: t.primaryColor, secondaryColor: t.secondaryColor, backgroundColor: t.backgroundColor, textColor: t.textColor, fontFamily: t.fontFamily });
  const tplDefault = tpls.data?.find((t) => t.id === page?.template);

  const addSection = async (type) => {
    setMenu(false); const d = SECTION_TYPES[type]; setBusyId('add');
    try { const s = await api.post(`/api/events/${id}/landing-page/sections`, { type, title: d.title, isVisible: true, content: d.content() }); setSecs((l) => [...l, s]); setOpenId(s.id); toast.success(`${d.label} section added`); }
    catch (x) { toast.error(x.message); } finally { setBusyId(null); }
  };
  const removeSection = async (s) => {
    if (!(await confirm({ title: `Remove "${s.title}"?`, message: 'This section will be removed from your page.', confirmText: 'Remove', danger: true }))) return;
    setBusyId(s.id); try { await api.del(`/api/events/${id}/landing-page/sections/${s.id}`); setSecs((l) => l.filter((x) => x.id !== s.id)); setDirtySecs((d) => { const n = new Set(d); n.delete(s.id); return n; }); toast.success('Section removed'); } catch (x) { toast.error(x.message); } finally { setBusyId(null); }
  };
  const moveSection = async (s, dir) => {
    setBusyId(s.id);
    try { const list = await api.post(`/api/events/${id}/landing-page/sections/${s.id}/move?direction=${dir}`); setSecs((l) => list.map((r) => l.find((x) => x.id === r.id) || r)); }
    catch (x) { toast.error(x.message); } finally { setBusyId(null); }
  };

  const save = useCallback(async () => {
    if (!page) return true;
    const bad = []; if (page.highlights.length > 12) bad.push('At most 12 highlights.'); if (page.highlights.some((h) => h.length > 200)) bad.push('Highlights must be 200 characters or fewer.');
    [...HEX_KEYS].forEach((k) => { if (!HEX.test(page[k])) bad.push('Fix the invalid color value.'); });
    secs.forEach((s) => { if (dirtySecs.has(s.id) && !s.title.trim()) bad.push('Every section needs a title.'); });
    if (bad.length) { toast.error([...new Set(bad)][0]); return false; }
    setSaving(true);
    try {
      if (pageDirty) await api.put(`/api/events/${id}/landing-page`, { ...page, heading: page.heading?.trim() || null, subheading: page.subheading?.trim() || null, highlights: page.highlights.map((h) => h.trim()).filter(Boolean) });
      await Promise.all(secs.filter((s) => dirtySecs.has(s.id)).map((s) => api.put(`/api/events/${id}/landing-page/sections/${s.id}`, { title: s.title.trim(), isVisible: s.isVisible, content: s.content })));
      if (desc !== null && ev.data) { const r = await api.put(`/api/events/${id}`, toInput({ ...fromEvent(ev.data), description: desc }, { withSlug: ev.data.status === 'Draft' })); ev.setData((o) => ({ ...o, ...r })); }
      setPageDirty(false); setDirtySecs(new Set()); setDesc(null); toast.success('Landing page saved'); return true;
    } catch (x) { toast.error(x.message); return false; } finally { setSaving(false); }
  }, [page, secs, dirtySecs, pageDirty, desc, id, ev, toast]);

  const publish = async () => {
    if (!(await save())) return; setPublishing(true);
    try { const r = await api.post(`/api/events/${id}/publish`); ev.setData((o) => ({ ...o, ...r })); toast.success('Published. Your page is live!'); }
    catch (x) { toast.error(x.message); } finally { setPublishing(false); }
  };
  const goBack = async (to) => { if (dirty && !(await confirm({ title: 'Leave without saving?', message: 'You have unsaved changes to your landing page.', confirmText: 'Leave', cancelText: 'Stay', danger: true }))) return; nav(to); };
  const openPreview = async () => { if (dirty) { if (!(await save())) return; } nav(`/events/${id}/preview`); };

  const previewData = useMemo(() => (!base.data || !page ? null : {
    ...base.data, page, description: desc ?? (ev.data?.description ?? base.data.description), bannerUrl: ev.data ? ev.data.bannerUrl : base.data.bannerUrl, logoUrl: ev.data ? ev.data.logoUrl : base.data.logoUrl,
    gallery: ev.data ? ev.data.images : base.data.gallery, sections: secs.filter((s) => s.isVisible),
  }), [base.data, page, secs, desc, ev.data]);

  const err = ed.error || base.error || ev.error;
  if (err) return <div style={{ padding: 40 }}><ErrorState error={err} onRetry={() => { ed.reload(); base.reload(); ev.reload(); }} /></div>;
  const loading = !page || !previewData; const published = ev.data?.status === 'Published';

  return (
    <div className={`builder ${mobileView === 'edit' ? 'show-edit' : 'show-prev'}`}>
      <div className="builder-bar">
        <button className="btn btn-ghost btn-sm" style={{ color: '#fff' }} onClick={() => goBack(`/events/${id}`)}><ArrowLeft size={16} />Event</button>
        <Logo theme="dark" mark size={32} />
        <div className="grow truncate" style={{ minWidth: 100 }}><b>Landing page builder</b><span className="small hide-sm" style={{ color: '#9fbba8', marginLeft: 10 }}>{ev.data?.name}</span></div>
        <span className="small" style={{ color: dirty ? '#ffd27a' : '#8bf9f2', display: 'inline-flex', gap: 6, alignItems: 'center' }}>{dirty ? <><AlertCircle size={14} />Unsaved changes</> : <><Check size={14} />All changes saved</>}</span>
        <Button size="sm" variant="secondary" icon={Eye} onClick={openPreview}>Preview</Button>
        <Button size="sm" variant="primary" icon={Save} loading={saving} disabled={!dirty} onClick={save}>Save</Button>
        {ev.data && !published && ev.data.status !== 'Cancelled' && <Button size="sm" variant="dark" style={{ border: '1.5px solid #5ff28b', color: '#5ff28b' }} icon={Rocket} loading={publishing} onClick={publish}>Save & publish</Button>}
      </div>
      <div className="stage-tabs"><div className="seg" style={{ width: '100%' }}><button style={{ flex: 1, justifyContent: 'center' }} aria-pressed={mobileView === 'edit'} onClick={() => setMobileView('edit')}>Edit</button><button style={{ flex: 1, justifyContent: 'center' }} aria-pressed={mobileView === 'prev'} onClick={() => setMobileView('prev')}>Live preview</button></div></div>

      <aside className="builder-panel" aria-label="Page editor">
        <div className="tabs" role="tablist">{TABS.map(([k, l, I]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}><I size={16} />{l}</button>)}</div>
        <div className="panel-body stack lg">
          {loading ? <><Skeleton h={90} r={12} /><Skeleton h={90} r={12} /><Skeleton h={200} r={12} /></> : (<>
            {tab === 'design' && (<>
              <div className="stack sm"><h4>Layout</h4><div className="grid c3 keep2" style={{ gap: 10 }}>
                {(tpls.data || [{ id: 'classic', name: 'Classic', primaryColor: '#4F46E5', secondaryColor: '#0EA5E9', backgroundColor: '#FFFFFF', textColor: '#111827' }]).map((t) => (
                  <button key={t.id} type="button" className="tpl" aria-pressed={page.template === t.id} onClick={() => applyTemplate(t)} title={t.description}>
                    <span className={`thumb thumb-${t.id}`} style={{ background: t.backgroundColor, border: '1px solid var(--line)' }}><span style={{ height: 6, width: '60%', background: t.textColor, borderRadius: 3 }} /><span style={{ height: 5, width: '40%', background: t.primaryColor, borderRadius: 3 }} /><span style={{ height: 5, width: '25%', background: t.secondaryColor, borderRadius: 3 }} /></span>
                    <b className="small">{t.name}</b></button>))}</div>
                <p className="hint">Choosing a layout applies its starting colors and font. You can adjust them below.</p></div>
              <div className="stack"><div className="row between"><h4>Colors</h4>{tplDefault && <button className="btn btn-ghost btn-sm" onClick={() => applyTemplate(tplDefault)}>Reset to layout</button>}</div>
                <div className="grid c2"><ColorField label="Primary (buttons)" value={page.primaryColor} onChange={(v) => editPage({ primaryColor: v })} /><ColorField label="Secondary (accents)" value={page.secondaryColor} onChange={(v) => editPage({ secondaryColor: v })} />
                  <ColorField label="Background" value={page.backgroundColor} onChange={(v) => editPage({ backgroundColor: v })} /><ColorField label="Text" value={page.textColor} onChange={(v) => editPage({ textColor: v })} /></div></div>
              <Field label="Font"><select className="select" value={page.fontFamily} onChange={(e) => editPage({ fontFamily: e.target.value })}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></Field>
            </>)}

            {tab === 'content' && (<>
              <Input label="Page heading" value={page.heading || ''} onChange={(e) => editPage({ heading: e.target.value })} maxLength={200} hint={`Leave blank to use the event name (${ev.data?.name || ''}).`} />
              <Input label="Subheading" value={page.subheading || ''} onChange={(e) => editPage({ subheading: e.target.value })} maxLength={300} hint="A one-line pitch under the heading." />
              <Textarea label="Event description" value={desc ?? ev.data?.description ?? ''} onChange={(e) => setDesc(e.target.value)} maxLength={5000} style={{ minHeight: 130 }} hint="Shown on your page when it has no About section." />
              <div className="stack sm"><div className="row between"><h4>Highlights</h4><span className="small muted">{page.highlights.length}/12</span></div>
                {page.highlights.map((h, i) => (<div className="row" key={i} style={{ gap: 6 }}><input className="input" aria-label={`Highlight ${i + 1}`} value={h} maxLength={200} onChange={(e) => editPage({ highlights: page.highlights.map((x, k) => (k === i ? e.target.value : x)) })} placeholder="e.g. 20+ expert speakers" /><IconButton icon={Trash2} label={`Remove highlight ${i + 1}`} onClick={() => editPage({ highlights: page.highlights.filter((_, k) => k !== i) })} /></div>))}
                {page.highlights.length < 12 && <Button variant="secondary" size="sm" icon={Plus} onClick={() => editPage({ highlights: [...page.highlights, ''] })}>Add highlight</Button>}</div>
            </>)}

            {tab === 'sections' && (<>
              <div className="row between" style={{ position: 'relative' }}><div><h4>Page sections</h4><p className="hint">Shown in this order. Hidden sections stay saved.</p></div>
                <Button size="sm" icon={Plus} loading={busyId === 'add'} onClick={() => setMenu(!menu)} aria-expanded={menu}>Add section</Button>
                {menu && (<><div style={{ position: 'fixed', inset: 0, zIndex: 40 }} onClick={() => setMenu(false)} /><div className="menu" role="menu" style={{ top: '100%' }}>{Object.entries(SECTION_TYPES).map(([k, d]) => <button key={k} role="menuitem" onClick={() => addSection(k)}><Plus size={15} />{d.label}</button>)}</div></>)}</div>
              {secs.length === 0 ? <Empty icon={Layers} title="No sections" text="Add About, Schedule, Speakers and more." /> : (
                <div className="stack sm">{secs.map((s, i) => { const open = openId === s.id; const Ic = open ? ChevronDown : ChevronRight; return (
                  <div key={s.id} className={`sec-card ${open ? 'open' : ''} ${s.isVisible ? '' : 'hidden-sec'}`}>
                    <div className="sec-head">
                      <button className="sec-title" aria-expanded={open} onClick={() => setOpenId(open ? null : s.id)}><Ic size={16} /><span className="truncate">{s.title || '(untitled)'}</span>{dirtySecs.has(s.id) && <span className="badge amber">edited</span>}{!s.isVisible && <span className="badge">hidden</span>}</button>
                      <IconButton icon={ArrowUp} label={`Move ${s.title} up`} disabled={i === 0 || !!busyId} onClick={() => moveSection(s, 'up')} /><IconButton icon={ArrowDown} label={`Move ${s.title} down`} disabled={i === secs.length - 1 || !!busyId} onClick={() => moveSection(s, 'down')} />
                      <IconButton icon={s.isVisible ? Eye : EyeOff} label={s.isVisible ? `Hide ${s.title}` : `Show ${s.title}`} onClick={() => editSec(s.id, { isVisible: !s.isVisible })} /><IconButton icon={Trash2} label={`Remove ${s.title}`} disabled={!!busyId} onClick={() => removeSection(s)} /></div>
                    {open && <div className="sec-body"><SectionEditor section={s} eventId={id} onTitle={(title) => editSec(s.id, { title })} onContent={(content) => editSec(s.id, { content })} /></div>}
                  </div>); })}</div>)}
            </>)}

            {tab === 'media' && (<><div><h4>Banner, logo & gallery</h4><p className="hint">Uploads save immediately and appear in the preview.</p></div>{ev.data ? <MediaManager layout="stack" event={ev.data} onChange={(e) => ev.setData((o) => ({ ...o, ...e }))} /> : <Skeleton h={200} r={12} />}</>)}
          </>)}
        </div>
      </aside>

      <section className="builder-stage" aria-label="Live preview">
        <div className="stage-bar"><span className="small muted"><Eye size={14} style={{ verticalAlign: -2 }} /> Live preview · updates as you type</span>
          <div className="seg">{DEVICES.map(([k, l, I]) => <button key={k} aria-pressed={device === k} onClick={() => setDevice(k)} aria-label={l}><I size={16} /><span className="hide-sm">{l}</span></button>)}</div></div>
        <div className="stage-scroll"><div className="device" style={{ maxWidth: DEVICES.find((d) => d[0] === device)[3] }}>
          {loading ? <LandingSkeleton /> : <LandingView data={previewData} registration={<RegistrationForm data={previewData} disabled />} />}</div></div>
      </section>
    </div>
  );
}
const HEX_KEYS = ['primaryColor', 'secondaryColor', 'backgroundColor', 'textColor'];
