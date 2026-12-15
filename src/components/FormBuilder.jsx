import { useState } from 'react';
import { ArrowDown, ArrowUp, FileText, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useFetch } from '../lib/hooks.js';
import { FIELD_TYPES } from '../lib/format.js';
import { validateField } from '../lib/validate.js';
import { Badge, Button, Empty, ErrorState, FormError, IconButton, Input, Modal, Select, Skeleton, Switch, Textarea, useConfirm, useToast } from './ui.jsx';
import { FieldInput } from './RegistrationForm.jsx';

const OPT = ['Dropdown', 'Radio', 'Checkbox']; const TXT = ['ShortText', 'LongText'];
const typeLabel = (t) => FIELD_TYPES.find(([k]) => k === t)?.[1] || t;

function FieldModal({ eventId, field, onClose, onSaved }) {
  const [v, setV] = useState(field ? { label: field.label, type: field.type, isRequired: field.isRequired, helpText: field.helpText || '', options: field.options.join('\n'), minLength: field.minLength ?? '', maxLength: field.maxLength ?? '', minValue: field.minValue ?? '', maxValue: field.maxValue ?? '' }
    : { label: '', type: 'ShortText', isRequired: false, helpText: '', options: '', minLength: '', maxLength: '', minValue: '', maxValue: '' });
  const [err, setErr] = useState({}); const [fe, setFe] = useState(''); const [busy, setBusy] = useState(false);
  const locked = field?.isProtected; const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const save = async (e) => {
    e?.preventDefault(); const opts = v.options.split('\n').map((x) => x.trim()).filter(Boolean);
    const ve = validateField({ ...v, options: opts }); setErr(ve); setFe(''); if (Object.keys(ve).length) return;
    const n = (x) => (x === '' || x === null ? null : Number(x));
    const body = { label: v.label.trim(), type: v.type, isRequired: locked ? true : v.isRequired, helpText: v.helpText.trim() || null, options: OPT.includes(v.type) ? opts : [],
      minLength: TXT.includes(v.type) ? n(v.minLength) : null, maxLength: TXT.includes(v.type) ? n(v.maxLength) : null, minValue: v.type === 'Number' ? n(v.minValue) : null, maxValue: v.type === 'Number' ? n(v.maxValue) : null };
    setBusy(true);
    try { const r = field ? await api.put(`/api/events/${eventId}/form-fields/${field.id}`, body) : await api.post(`/api/events/${eventId}/form-fields`, body); onSaved(r); }
    catch (x) { setErr(x.fieldErrors || {}); setFe(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal wide title={field ? 'Edit field' : 'Add a field'} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{field ? 'Save field' : 'Add field'}</Button></>}>
      <form className="stack" onSubmit={save} noValidate>
        <FormError>{fe}</FormError>
        {locked && <div className="alert info"><Lock size={16} />This is a core field (name or email). It is always required and its type cannot change.</div>}
        <div className="grid c2"><Input label="Field label" required value={v.label} onChange={set('label')} error={err.label} maxLength={100} placeholder="e.g. College / University" />
          <Select label="Field type" value={v.type} onChange={set('type')} disabled={locked} error={err.type}>{FIELD_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
        {OPT.includes(v.type) && <Textarea label="Options" required value={v.options} onChange={set('options')} error={err.options} hint="One option per line." placeholder={'First year\nSecond year\nThird year'} />}
        {TXT.includes(v.type) && <div className="grid c2"><Input label="Minimum length" type="number" min={0} value={v.minLength} onChange={set('minLength')} error={err.minLength} hint="Optional" /><Input label="Maximum length" type="number" min={1} value={v.maxLength} onChange={set('maxLength')} error={err.maxLength} hint="Optional" /></div>}
        {v.type === 'Number' && <div className="grid c2"><Input label="Minimum value" type="number" value={v.minValue} onChange={set('minValue')} error={err.minValue} hint="Optional" /><Input label="Maximum value" type="number" value={v.maxValue} onChange={set('maxValue')} error={err.maxValue} hint="Optional" /></div>}
        <Input label="Help text" value={v.helpText} onChange={set('helpText')} error={err.helpText} maxLength={200} hint="Optional hint shown under the field." />
        <Switch checked={locked ? true : v.isRequired} disabled={locked} onChange={(c) => setV({ ...v, isRequired: c })} label="Mandatory field" />
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

export default function FormBuilder({ eventId }) {
  const toast = useToast(); const confirm = useConfirm();
  const f = useFetch(() => api.get(`/api/events/${eventId}/form-fields`), [eventId]);
  const presets = useFetch(() => api.get('/api/form-presets'), []);
  const [modal, setModal] = useState(null); const [busy, setBusy] = useState(false); const [pv, setPv] = useState({});
  const fields = f.data || [];
  const run = async (fn) => { setBusy(true); try { await fn(); } catch (x) { toast.error(x.message); } finally { setBusy(false); } };

  const addPreset = (p) => run(async () => { const r = await api.post(`/api/events/${eventId}/form-fields`, { label: p.label, type: p.type, isRequired: p.isRequired, options: p.options }); f.setData((l) => [...l, r]); toast.success(`${p.label} added`); });
  const remove = async (fl) => {
    if (!(await confirm({ title: `Remove "${fl.label}"?`, message: 'Existing registrations keep the answers they already submitted.', confirmText: 'Remove field', danger: true }))) return;
    run(async () => { await api.del(`/api/events/${eventId}/form-fields/${fl.id}`); f.setData((l) => l.filter((x) => x.id !== fl.id)); toast.success('Field removed'); });
  };
  const move = (i, d) => run(async () => {
    const ids = fields.map((x) => x.id); const j = i + d; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]];
    f.setData(await api.put(`/api/events/${eventId}/form-fields/order`, ids));
  });
  const unused = (presets.data || []).filter((p) => !fields.some((x) => x.label.trim().toLowerCase() === p.label.toLowerCase()));

  return (
    <div className="builder-grid">
      <div className="stack lg" style={{ minWidth: 0 }}>
        <section className="card">
          <div className="card-head"><div><h3>Registration form</h3><p className="muted small">Choose what to collect. The form appears on your public page automatically.</p></div><Button size="sm" icon={Plus} onClick={() => setModal({})}>Custom field</Button></div>
          {f.error ? <ErrorState error={f.error} onRetry={f.reload} /> : f.loading ? <div className="card-pad stack">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={58} r={12} />)}</div>
            : fields.length === 0 ? <Empty icon={FileText} title="No fields yet" text="Add fields from the quick-add list or create a custom one." />
            : (<div className="list">{fields.map((fl, i) => (
              <div className="list-item" key={fl.id} style={{ flexWrap: 'wrap', gap: 10 }}>
                <div className="grow" style={{ minWidth: 160 }}><div className="row" style={{ gap: 8 }}><b>{fl.label}</b>{fl.isProtected && <Lock size={13} aria-label="Core field" />}</div>
                  <div className="row wrap" style={{ gap: 6, marginTop: 4 }}><Badge>{typeLabel(fl.type)}</Badge><Badge tone={fl.isRequired ? 'green' : 'neutral'}>{fl.isRequired ? 'Mandatory' : 'Optional'}</Badge>{fl.options.length > 0 && <span className="muted small">{fl.options.length} options</span>}</div></div>
                <div className="row" style={{ gap: 2 }}>
                  <IconButton icon={ArrowUp} label={`Move ${fl.label} up`} disabled={busy || i === 0} onClick={() => move(i, -1)} /><IconButton icon={ArrowDown} label={`Move ${fl.label} down`} disabled={busy || i === fields.length - 1} onClick={() => move(i, 1)} />
                  <IconButton icon={Pencil} label={`Edit ${fl.label}`} onClick={() => setModal(fl)} />{!fl.isProtected && <IconButton icon={Trash2} label={`Remove ${fl.label}`} disabled={busy} onClick={() => remove(fl)} />}</div></div>))}</div>)}
        </section>
        {unused.length > 0 && (<section className="card card-pad stack sm"><h4>Quick add</h4><div className="chip-row">{unused.map((p) => <button key={p.label} type="button" className="chip" disabled={busy} onClick={() => addPreset(p)}><Plus size={14} />{p.label}</button>)}</div></section>)}
      </div>
      <aside className="card card-pad stack form-preview" aria-label="Form preview"><div><h3>Live preview</h3><p className="muted small">What participants will see.</p></div>
        {f.loading ? <Skeleton h={200} r={12} /> : fields.map((fl) => <FieldInput key={fl.id} f={fl} value={pv[fl.id]} onChange={(x) => setPv({ ...pv, [fl.id]: x })} />)}
      </aside>
      {modal && <FieldModal eventId={eventId} field={modal.id ? modal : null} onClose={() => setModal(null)} onSaved={(r) => { f.setData((l) => (modal.id ? l.map((x) => (x.id === r.id ? r : x)) : [...l, r])); setModal(null); toast.success('Field saved'); }} />}
    </div>
  );
}
