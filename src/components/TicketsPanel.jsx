import { useState } from 'react';
import { Pencil, Plus, Ticket, Trash2 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useFetch } from '../lib/hooks.js';
import { fromLocalInput, toLocalInput, plural } from '../lib/format.js';
import { validateTicket } from '../lib/validate.js';
import { DateSelect, TimeSelect } from './EventForm.jsx';
import { Button, Empty, ErrorState, Field, FormError, IconButton, Input, Modal, Skeleton, Textarea, useConfirm, useToast } from './ui.jsx';

function TicketModal({ eventId, ticket, onClose, onSaved }) {
  const [v, setV] = useState({ name: ticket?.name || '', description: ticket?.description || '', quantity: ticket?.quantity ?? '' }); const [err, setErr] = useState({}); const [fe, setFe] = useState(''); const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e?.preventDefault(); const ve = validateTicket(v); setErr(ve); setFe(''); if (Object.keys(ve).length) return; setBusy(true);
    const body = { name: v.name.trim(), description: v.description.trim() || null, quantity: Number(v.quantity) };
    try { ticket ? await api.put(`/api/events/${eventId}/tickets/${ticket.id}`, body) : await api.post(`/api/events/${eventId}/tickets`, body); onSaved(); }
    catch (x) { setErr(x.fieldErrors || {}); setFe(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal title={ticket ? 'Edit ticket category' : 'Add ticket category'} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={save}>{ticket ? 'Save changes' : 'Add category'}</Button></>}>
      <form className="stack" onSubmit={save} noValidate>
        <FormError>{fe}</FormError>
        <Input label="Category name" required value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} error={err.name} placeholder="General, Student Pass, VIP" maxLength={100} />
        <Input label="Seats in this category" required type="number" min={1} value={v.quantity} onChange={(e) => setV({ ...v, quantity: e.target.value })} error={err.quantity} hint={ticket?.registered ? `${ticket.registered} already registered. You cannot go below that.` : undefined} />
        <Textarea label="Description" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} error={err.description} hint="Optional. Who is this category for?" maxLength={500} style={{ minHeight: 70 }} />
        <button type="submit" hidden />
      </form>
    </Modal>
  );
}

export default function TicketsPanel({ eventId, onChanged }) {
  const toast = useToast(); const confirm = useConfirm();
  const t = useFetch(() => api.get(`/api/events/${eventId}/tickets`), [eventId]);
  const s = useFetch(() => api.get(`/api/events/${eventId}/registration-settings`), [eventId]);
  const [modal, setModal] = useState(null); const [form, setForm] = useState(null); const [serr, setSerr] = useState({}); const [sbusy, setSbusy] = useState(false);
  const refresh = () => { t.reload({ silent: true }); s.reload({ silent: true }); onChanged?.(); };
  const cur = form || (s.data && { max: s.data.maxRegistrations ?? '', start: toLocalInput(s.data.registrationStart), end: toLocalInput(s.data.registrationEnd) });
  const setRegistrationDate = (key, date) => {
    setForm((current) => {
      const value = current || cur;
      const time = value[key]?.slice(11, 16) || '09:00';
      return { ...value, [key]: date ? `${date}T${time}` : '' };
    });
  };
  const setRegistrationTime = (key, time) => {
    setForm((current) => {
      const value = current || cur;
      if (!value[key]) return value;
      return { ...value, [key]: `${value[key].slice(0, 10)}T${time || '09:00'}` };
    });
  };

  const saveSettings = async () => {
    const e = {}; const max = cur.max === '' ? null : Number(cur.max);
    if (max !== null && (!Number.isInteger(max) || max < 1)) e.maxRegistrations = 'Enter a whole number of at least 1, or leave blank.';
    if (cur.start && cur.end && new Date(cur.end) <= new Date(cur.start)) e.registrationEnd = 'The end must be after the start.';
    setSerr(e); if (Object.keys(e).length) return; setSbusy(true);
    try { await api.put(`/api/events/${eventId}/registration-settings`, { maxRegistrations: max, registrationStart: fromLocalInput(cur.start), registrationEnd: fromLocalInput(cur.end) }); setForm(null); toast.success('Registration settings saved'); refresh(); }
    catch (x) { setSerr(x.fieldErrors || {}); toast.error(x.message); } finally { setSbusy(false); }
  };
  const del = async (tk) => {
    if (!(await confirm({ title: `Delete "${tk.name}"?`, message: tk.registered ? 'This category already has registrations, so it may not be deletable.' : 'This ticket category will be removed.', confirmText: 'Delete', danger: true }))) return;
    try { await api.del(`/api/events/${eventId}/tickets/${tk.id}`); toast.success('Category deleted'); refresh(); } catch (x) { toast.error(x.message); }
  };
  const sd = s.data;
  return (
    <div className="stack lg">
      <section className="card">
        <div className="card-head"><div><h3>Ticket categories</h3><p className="muted small">All registrations are free. Categories control who can register and how many.</p></div><Button size="sm" icon={Plus} onClick={() => setModal({})}>Add category</Button></div>
        {t.error ? <ErrorState error={t.error} onRetry={t.reload} /> : t.loading ? (<div className="card-pad stack">{[0, 1].map((i) => <Skeleton key={i} h={56} r={12} />)}</div>)
          : t.data.length === 0 ? <Empty icon={Ticket} title="No ticket categories yet" text="Add at least one category (for example General) before you publish." action={<Button icon={Plus} onClick={() => setModal({})}>Add category</Button>} />
          : (<div className="list">{t.data.map((tk) => (
            <div className="list-item" key={tk.id} style={{ flexWrap: 'wrap' }}>
              <div className="grow" style={{ minWidth: 180 }}><div style={{ fontWeight: 650 }}>{tk.name}</div>{tk.description && <div className="muted small">{tk.description}</div>}</div>
              <div style={{ minWidth: 190 }} className="stack sm"><div className="row between small"><span>{tk.registered} registered</span><b>{tk.remaining} left</b></div><div className="progress"><i style={{ width: `${Math.min(100, (tk.registered / tk.quantity) * 100)}%` }} /></div><span className="muted small">{plural(tk.quantity, 'seat')}</span></div>
              <div className="row" style={{ gap: 4 }}><IconButton icon={Pencil} label={`Edit ${tk.name}`} onClick={() => setModal(tk)} /><IconButton icon={Trash2} label={`Delete ${tk.name}`} onClick={() => del(tk)} /></div></div>))}</div>)}
      </section>

      <section className="card card-pad stack">
        <div><h3>Capacity & registration window</h3><p className="muted small">Registrations stop automatically when seats run out or the end date passes.</p></div>
        {s.loading || !cur ? <div className="grid c3"><Skeleton h={70} r={10} /><Skeleton h={70} r={10} /><Skeleton h={70} r={10} /></div> : (<>
          <div className="grid c3">
            <Input label="Maximum registrations" type="number" min={1} value={cur.max} onChange={(e) => setForm({ ...cur, max: e.target.value })} error={serr.maxRegistrations} placeholder="No limit" hint={`Total seats across categories: ${sd.totalSeats}`} />
            <Field label="Registration opens" error={serr.registrationStart} hint="Blank = open immediately">{(a) => (
              <div className="registration-datetime">
                <DateSelect id={`${a.id}-date`} value={cur.start?.slice(0, 10) || ''} error={serr.registrationStart} onChange={(date) => setRegistrationDate('start', date)} />
                <TimeSelect label="Registration opens time" value={cur.start?.slice(11, 16) || ''} disabled={!cur.start} error={serr.registrationStart} onChange={(time) => setRegistrationTime('start', time)} />
              </div>
            )}</Field>
            <Field label="Registration closes" error={serr.registrationEnd} hint="Blank = until seats run out">{(a) => (
              <div className="registration-datetime">
                <DateSelect id={`${a.id}-date`} value={cur.end?.slice(0, 10) || ''} error={serr.registrationEnd} onChange={(date) => setRegistrationDate('end', date)} />
                <TimeSelect label="Registration closes time" value={cur.end?.slice(11, 16) || ''} disabled={!cur.end} error={serr.registrationEnd} onChange={(time) => setRegistrationTime('end', time)} />
              </div>
            )}</Field></div>
          <div className="row between wrap"><span className="small muted"><b style={{ color: 'var(--forest)' }}>{sd.seatsRemaining}</b> of {sd.totalSeats} seats remaining · {sd.registered} registered</span>
            <Button loading={sbusy} disabled={!form} onClick={saveSettings}>Save settings</Button></div></>)}
      </section>
      {modal && <TicketModal eventId={eventId} ticket={modal.id ? modal : null} onClose={() => setModal(null)} onSaved={() => { setModal(null); toast.success('Ticket category saved'); refresh(); }} />}
    </div>
  );
}
