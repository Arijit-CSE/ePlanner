import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Ban, Check, Eye, EyeOff, LayoutTemplate, Lock, LockOpen, MoreHorizontal, Rocket, Trash2, ExternalLink, Users, Armchair, Ticket, XCircle } from 'lucide-react';
import { api } from '../lib/api.js';
import { useFetch, useTitle } from '../lib/hooks.js';
import { fmtDate, fmtTime, todayStr } from '../lib/format.js';
import { validateEvent } from '../lib/validate.js';
import { Button, Crumb, CopyBox, Empty, ErrorState, FormError, Skeleton, SkeletonStats, StatusBadge, useConfirm, useToast } from '../components/ui.jsx';
import EventForm, { fromEvent, toInput } from '../components/EventForm.jsx';
import MediaManager from '../components/MediaManager.jsx';
import TicketsPanel from '../components/TicketsPanel.jsx';
import FormBuilder from '../components/FormBuilder.jsx';
import ParticipantsPanel from '../components/ParticipantsPanel.jsx';
import RegChart from '../components/Chart.jsx';

const TABS = [['overview', 'Overview'], ['participants', 'Participants'], ['details', 'Details & media'], ['tickets', 'Tickets'], ['form', 'Registration form']];

function Overview({ event, stats, setTab }) {
  const s = stats;
  const checks = [
    [s.data && s.data.perCategory.length > 0, 'Add at least one ticket category', 'tickets'],
    [event.date >= todayStr(), 'Event date is today or later', 'details'],
    [!!event.bannerUrl, 'Add a banner image (recommended)', 'details'],
  ];
  const publishable = event.status === 'Draft' || event.status === 'Unpublished';
  return (
    <div className="stack lg">
      {s.error ? <div className="card"><ErrorState error={s.error} onRetry={s.reload} /></div> : s.loading ? <SkeletonStats n={4} /> : (
        <div className="grid c4">
          {[[Users, 'Total registrations', s.data.totalRegistrations], [Armchair, 'Seats remaining', s.data.seatsRemaining], [Ticket, 'Total seats', s.data.totalSeats], [XCircle, 'Cancelled', s.data.cancelled]].map(([I, l, n]) => (
            <div className="card stat" key={l}><span className="ico"><I size={18} /></span><div className="muted" style={{ fontWeight: 600, paddingRight: 44 }}>{l}</div><div className="num">{n}</div></div>))}</div>)}
      <div className="grid c2" style={{ alignItems: 'start' }}>
        <section className="card card-pad stack"><h3>Registrations per ticket</h3>
          {s.loading ? <Skeleton h={120} r={10} /> : s.data.perCategory.length === 0 ? <Empty icon={Ticket} title="No ticket categories" text="Add a category so people can register." action={<Button size="sm" onClick={() => setTab('tickets')}>Add categories</Button>} /> :
            s.data.perCategory.map((c) => (<div key={c.ticketCategoryId} className="stack sm"><div className="row between"><b>{c.name}</b><span className="small muted"><b style={{ color: 'var(--forest)' }}>{c.registered}</b> / {c.quantity} · {c.remaining} left</span></div><div className="progress"><i style={{ width: `${Math.min(100, (c.registered / c.quantity) * 100)}%` }} /></div></div>))}
        </section>
        <section className="card card-pad stack"><h3>Registrations over time</h3>
          {s.loading ? <Skeleton h={190} r={10} /> : s.data.registrationsOverTime.length === 0 ? <Empty icon={Users} title="No registrations yet" text="The daily trend appears here once people sign up." /> : <RegChart data={s.data.registrationsOverTime} />}</section>
      </div>
      {publishable && !event.isTakenDown && (
        <section className="card card-pad stack"><h3>Before you publish</h3>
          <ul className="check-list">{checks.map(([ok, t, tab]) => (<li key={t}><span className={`dot ${ok ? 'ok' : ''}`}>{ok && <Check size={14} />}</span><span className="check-list-copy">{t}</span>{!ok && <Button variant="secondary" size="sm" icon={ArrowRight} className="check-list-action" onClick={() => setTab(tab)}>Fix</Button>}</li>))}
            <li><span className="dot ok"><Check size={14} /></span><span className="check-list-copy">Landing page created with default sections</span><Button variant="secondary" size="sm" icon={ArrowRight} className="check-list-action" to={`/events/${event.id}/builder`}>Customize</Button></li></ul></section>)}
      {event.status === 'Published' && (<section className="card card-pad stack"><h3>Public link</h3><CopyBox text={event.publicUrl} /><div className="row wrap"><a className="btn btn-secondary btn-sm" href={`/event/${event.slug}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={15} />Open page</a></div></section>)}
    </div>
  );
}

function DetailsTab({ event, onSaved }) {
  const toast = useToast(); const [v, setV] = useState(() => fromEvent(event)); const [errs, setErrs] = useState({}); const [fe, setFe] = useState(''); const [busy, setBusy] = useState(false);
  const save = async () => {
    const e = validateEvent(v, 'all', { isCreate: false }); setErrs(e); setFe(''); if (Object.keys(e).length) return setFe('Please fix the highlighted fields.');
    setBusy(true);
    try { const r = await api.put(`/api/events/${event.id}`, toInput(v, { withSlug: event.status === 'Draft' })); onSaved(r); toast.success('Event details saved'); }
    catch (x) { setErrs(x.fieldErrors || {}); setFe(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="stack lg">
      <section className="card card-pad stack lg"><h3>Event details</h3><FormError>{fe}</FormError><EventForm values={v} setValues={setV} errors={errs} slugLocked={event.status !== 'Draft'} /><div className="row end"><Button loading={busy} onClick={save}>Save changes</Button></div></section>
      <section className="card card-pad stack lg"><h3>Media</h3><MediaManager event={event} onChange={(e) => onSaved({ ...event, ...e })} /></section>
    </div>
  );
}

export default function EventManage() {
  const { id } = useParams(); const [sp, setSp] = useSearchParams(); const nav = useNavigate(); const toast = useToast(); const confirm = useConfirm();
  const tab = TABS.some(([k]) => k === sp.get('tab')) ? sp.get('tab') : 'overview'; const setTab = (t) => setSp(t === 'overview' ? {} : { tab: t }, { replace: true });
  const ev = useFetch(() => api.get(`/api/events/${id}`), [id]); const stats = useFetch(() => api.get(`/api/events/${id}/stats`), [id]);
  const [busy, setBusy] = useState(''); const [menu, setMenu] = useState(false); const e = ev.data; useTitle(e?.name || 'Event');

  const act = async (key, path, msg, o = {}) => {
    if (o.confirm && !(await confirm(o.confirm))) return;
    setBusy(key); setMenu(false);
    try { const r = await api.post(`/api/events/${id}/${path}`); ev.setData((x) => ({ ...x, ...r })); stats.reload({ silent: true }); toast.success(msg); }
    catch (x) { toast.error(x.message); if (/ticket|categor/i.test(x.message)) setTab('tickets'); } finally { setBusy(''); }
  };
  const del = async () => {
    if (!(await confirm({ title: 'Delete this event?', message: 'The event, its landing page and all registrations will be permanently deleted. This cannot be undone.', confirmText: 'Delete permanently', danger: true }))) return;
    setBusy('del'); setMenu(false); try { await api.del(`/api/events/${id}`); toast.success('Event deleted'); nav('/events', { replace: true }); } catch (x) { toast.error(x.message); setBusy(''); }
  };

  if (ev.error) return <div className="card"><ErrorState error={ev.error} onRetry={ev.reload} title={ev.error.status === 404 ? 'Event not found' : undefined} /></div>;
  return (
    <div className="stack lg">
      <div>
        <Crumb to="/events">All events</Crumb>
        {!e ? (<div className="stack"><Skeleton w="50%" h={34} /><Skeleton w="35%" h={16} /></div>) : (
          <div className="page-head" style={{ marginBottom: 0 }}>
            <div style={{ minWidth: 0 }}><div className="row wrap" style={{ gap: 10 }}><h1 style={{ overflowWrap: 'anywhere' }}>{e.name}</h1><StatusBadge event={e} /></div><p>{fmtDate(e.date)} · {fmtTime(e.startTime)} - {fmtTime(e.endTime)} · {e.isOnline ? 'Online' : e.venue}</p></div>
            <div className="row wrap event-actions" style={{ position: 'relative' }}>
              <Button variant="secondary" icon={LayoutTemplate} to={`/events/${id}/builder`}>Edit landing page</Button>
              <Button variant="secondary" icon={Eye} to={`/events/${id}/preview`}>Preview</Button>
              {(e.status === 'Draft' || e.status === 'Unpublished') && e.status !== 'Cancelled' && <Button icon={Rocket} loading={busy === 'publish'} disabled={e.isTakenDown} onClick={() => act('publish', 'publish', 'Event published. Your page is live!')}>Publish</Button>}
              {e.status === 'Published' && <Button variant="secondary" icon={EyeOff} loading={busy === 'unpublish'} onClick={() => act('unpublish', 'unpublish', 'Event unpublished', { confirm: { title: 'Unpublish this event?', message: 'The public page will stop working until you publish again. Existing registrations are kept.', confirmText: 'Unpublish', cancelText: 'Cancel' } })}>Unpublish</Button>}
              <div className="event-actions-more" style={{ position: 'relative' }}>
                <Button variant="secondary" className="btn-icon" aria-label="More actions" aria-expanded={menu} onClick={() => setMenu(!menu)}><MoreHorizontal size={18} /></Button>
                {menu && (<div className="menu event-actions-menu" role="menu">
                  <div className="event-actions-menu-head"><b>Event actions</b><button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Close actions" onClick={() => setMenu(false)}><XCircle size={18} /></button></div>
                  {e.status === 'Published' && (e.registrationsClosed ? <button role="menuitem" onClick={() => act('open', 'open-registrations', 'Registrations reopened')}><LockOpen size={16} />Reopen registrations</button> : <button role="menuitem" onClick={() => act('close', 'close-registrations', 'Registrations closed', { confirm: { title: 'Close registrations?', message: 'New sign-ups stop immediately. You can reopen them any time.', confirmText: 'Close registrations', cancelText: 'Cancel' } })}><Lock size={16} />Close registrations</button>)}
                  {e.status !== 'Cancelled' && <button role="menuitem" onClick={() => act('cancel', 'cancel', 'Event cancelled', { confirm: { title: 'Cancel this event?', message: 'The public page will show the event as cancelled and registrations will stop. Registrations are kept for your records.', confirmText: 'Cancel event', cancelText: 'Keep event', danger: true } })}><Ban size={16} />Cancel event</button>}
                  <button role="menuitem" className="danger" onClick={del}><Trash2 size={16} />Delete event</button></div>)}
              </div>
            </div>
          </div>)}
      </div>
      {e?.isTakenDown && <div className="alert" role="alert"><Ban size={18} /><div><b>This event was taken down by the platform administrator.</b> {e.takedownReason && <>Reason: {e.takedownReason}. </>}Contact support if you believe this is a mistake.</div></div>}
      {e?.status === 'Cancelled' && <div className="alert warn"><Ban size={18} /><div>This event is cancelled. Visitors see a cancelled notice and cannot register.</div></div>}
      <div className="tabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'active' : ''}`} onClick={() => setTab(k)}>{l}</button>)}</div>
      {!e ? <Skeleton h={260} r={14} /> : (<div role="tabpanel">
        {tab === 'overview' && <Overview event={e} stats={stats} setTab={setTab} />}
        {tab === 'participants' && <ParticipantsPanel eventId={id} event={e} initialQuery={sp.get('q') || ''} onChanged={() => { stats.reload({ silent: true }); }} />}
        {tab === 'details' && <DetailsTab key={e.id} event={e} onSaved={(r) => ev.setData((x) => ({ ...x, ...r }))} />}
        {tab === 'tickets' && <TicketsPanel eventId={id} onChanged={() => stats.reload({ silent: true })} />}
        {tab === 'form' && <FormBuilder eventId={id} />}
      </div>)}
    </div>
  );
}
