import { useEffect, useState } from 'react';
import { Ban, Building2, CalendarDays, CheckCircle2, ExternalLink, Radio, Search, Users, Undo2, UserCheck, UserX } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useDebounced, useFetch, useTitle } from '../lib/hooks.js';
import { fmtDate, fmtDateTime } from '../lib/format.js';
import { Badge, Button, Empty, ErrorState, FormError, Modal, PageHead, Pagination, SkeletonStats, SkeletonTable, Textarea, useConfirm, useToast } from '../components/ui.jsx';

const Stat = ({ icon: I, label, value }) => (<div className="card stat"><span className="ico"><I size={18} /></span><div className="muted" style={{ fontWeight: 600, paddingRight: 44 }}>{label}</div><div className="num">{value}</div></div>);

function Orgs() {
  const toast = useToast(); const confirm = useConfirm(); const [q, setQ] = useState(''); const dq = useDebounced(q); const [active, setActive] = useState(''); const [page, setPage] = useState(1); const [busy, setBusy] = useState(null);
  useEffect(() => setPage(1), [dq, active]);
  const l = useFetch(() => api.get('/api/admin/organizations' + qs({ search: dq, isActive: active, page, pageSize: 15 })), [dq, active, page]);
  const toggle = async (o) => {
    const on = !o.isActive;
    if (!on && !(await confirm({ title: `Deactivate ${o.name}?`, message: 'They will be signed out and unable to log in. Their published events stay visible unless taken down.', confirmText: 'Deactivate', danger: true }))) return;
    setBusy(o.id); try { await api.post(`/api/admin/organizations/${o.id}/${on ? 'activate' : 'deactivate'}`); toast.success(`${o.name} ${on ? 'activated' : 'deactivated'}`); l.reload({ silent: true }); } catch (x) { toast.error(x.message); } finally { setBusy(null); }
  };
  return (
    <section className="card">
      <div className="row wrap" style={{ padding: '14px 20px', borderBottom: '1px solid var(--line)' }}>
        <div className="grow" style={{ minWidth: 220, position: 'relative' }}><Search size={17} style={{ position: 'absolute', left: 13, top: 13, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 38 }} placeholder="Search organizations" aria-label="Search organizations" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select" style={{ width: 'auto' }} aria-label="Filter by status" value={active} onChange={(e) => setActive(e.target.value)}><option value="">All</option><option value="true">Active</option><option value="false">Deactivated</option></select></div>
      {l.error ? <ErrorState error={l.error} onRetry={l.reload} /> : l.loading ? <SkeletonTable cols={6} /> : l.data.items.length === 0 ? <Empty icon={Building2} title="No organizations found" text="Try a different search." /> : (<>
        <div className="table-wrap"><table className="table"><thead><tr><th>Organization</th><th className="hide-sm">Phone</th><th>Events</th><th className="hide-sm">Registrations</th><th className="hide-sm">Joined</th><th>Status</th><th /></tr></thead>
          <tbody>{l.data.items.map((o) => (<tr key={o.id}><td><div style={{ fontWeight: 650 }}>{o.name}</div><div className="muted small">{o.email}</div></td><td className="hide-sm">{o.phone}</td><td>{o.eventCount}</td><td className="hide-sm">{o.registrationCount}</td><td className="hide-sm muted small">{fmtDateTime(o.createdAt)}</td>
            <td><Badge tone={o.isActive ? 'green' : 'red'}>{o.isActive ? 'Active' : 'Deactivated'}</Badge></td>
            <td style={{ textAlign: 'right' }}><Button size="sm" variant={o.isActive ? 'danger-ghost' : 'secondary'} icon={o.isActive ? UserX : UserCheck} loading={busy === o.id} onClick={() => toggle(o)}>{o.isActive ? 'Deactivate' : 'Activate'}</Button></td></tr>))}</tbody></table></div>
        <Pagination page={l.data.page} pageSize={l.data.pageSize} total={l.data.total} onPage={setPage} /></>)}
    </section>
  );
}

function Takedown({ ev, onClose, onDone }) {
  const toast = useToast(); const [r, setR] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async () => {
    if (r.trim().length < 3) return setErr('Give a reason of at least 3 characters.'); setBusy(true);
    try { await api.post(`/api/admin/events/${ev.id}/takedown`, { reason: r.trim() }); toast.success('Event taken down'); onDone(); } catch (x) { setErr(x.fieldErrors?.reason || x.message); } finally { setBusy(false); }
  };
  return (<Modal title="Take down event" desc={`"${ev.name}" by ${ev.organizationName} will be hidden from the public immediately.`} onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="danger" loading={busy} onClick={go}>Take down</Button></>}>
    <Textarea label="Reason (shown to the organizer)" required value={r} onChange={(e) => { setR(e.target.value); setErr(''); }} error={err} maxLength={500} placeholder="e.g. Reported as misleading content" /></Modal>);
}

function Events() {
  const toast = useToast(); const [q, setQ] = useState(''); const dq = useDebounced(q); const [status, setStatus] = useState(''); const [td, setTd] = useState(''); const [page, setPage] = useState(1); const [take, setTake] = useState(null); const [busy, setBusy] = useState(null);
  useEffect(() => setPage(1), [dq, status, td]);
  const l = useFetch(() => api.get('/api/admin/events' + qs({ search: dq, status, takenDown: td, page, pageSize: 15 })), [dq, status, td, page]);
  const restore = async (e) => { setBusy(e.id); try { await api.post(`/api/admin/events/${e.id}/restore`); toast.success('Event restored'); l.reload({ silent: true }); } catch (x) { toast.error(x.message); } finally { setBusy(null); } };
  return (
    <section className="card">
      <div className="row wrap" style={{ padding: '14px 20px', borderBottom: '1px solid var(--line)' }}>
        <div className="grow" style={{ minWidth: 220, position: 'relative' }}><Search size={17} style={{ position: 'absolute', left: 13, top: 13, color: 'var(--muted)' }} /><input className="input" style={{ paddingLeft: 38 }} placeholder="Search events" aria-label="Search events" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select" style={{ width: 'auto' }} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option><option>Draft</option><option>Published</option><option>Unpublished</option><option>Cancelled</option></select>
        <select className="select" style={{ width: 'auto' }} aria-label="Moderation" value={td} onChange={(e) => setTd(e.target.value)}><option value="">All events</option><option value="true">Taken down</option><option value="false">Not taken down</option></select></div>
      {l.error ? <ErrorState error={l.error} onRetry={l.reload} /> : l.loading ? <SkeletonTable cols={6} /> : l.data.items.length === 0 ? <Empty icon={CalendarDays} title="No events found" text="Try different filters." /> : (<>
        <div className="table-wrap"><table className="table"><thead><tr><th>Event</th><th className="hide-sm">Organization</th><th className="hide-sm">Date</th><th>Regs</th><th>Status</th><th /></tr></thead>
          <tbody>{l.data.items.map((e) => (<tr key={e.id}><td><div style={{ fontWeight: 650 }}>{e.name}</div><div className="muted small hide-sm">/event/{e.slug}</div>{e.isTakenDown && e.takedownReason && <div className="small" style={{ color: 'var(--danger)' }}>Reason: {e.takedownReason}</div>}</td><td className="hide-sm">{e.organizationName}</td><td className="hide-sm">{fmtDate(e.date)}</td><td>{e.registrationCount}</td>
            <td>{e.isTakenDown ? <Badge tone="red">Taken down</Badge> : <Badge tone={e.status === 'Published' ? 'green' : e.status === 'Cancelled' ? 'red' : e.status === 'Unpublished' ? 'amber' : 'neutral'}>{e.status}</Badge>}</td>
            <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{e.status === 'Published' && !e.isTakenDown && <a className="btn btn-ghost btn-sm" href={`/event/${e.slug}`} target="_blank" rel="noopener noreferrer" aria-label={`Open ${e.name}`}><ExternalLink size={15} /></a>}
              {e.isTakenDown ? <Button size="sm" variant="secondary" icon={Undo2} loading={busy === e.id} onClick={() => restore(e)}>Restore</Button> : <Button size="sm" variant="danger-ghost" icon={Ban} onClick={() => setTake(e)}>Take down</Button>}</td></tr>))}</tbody></table></div>
        <Pagination page={l.data.page} pageSize={l.data.pageSize} total={l.data.total} onPage={setPage} /></>)}
      {take && <Takedown ev={take} onClose={() => setTake(null)} onDone={() => { setTake(null); l.reload({ silent: true }); }} />}
    </section>
  );
}

export default function Admin() {
  useTitle('Admin'); const [tab, setTab] = useState('orgs'); const s = useFetch(() => api.get('/api/admin/stats'));
  return (
    <div className="stack lg">
      <PageHead title="Platform overview" sub="Everything across all organizations." />
      {s.error ? <div className="card"><ErrorState error={s.error} onRetry={s.reload} /></div> : s.loading ? <SkeletonStats n={4} /> : (
        <div className="grid c4"><Stat icon={Building2} label="Organizations" value={`${s.data.activeOrganizations} / ${s.data.organizations}`} /><Stat icon={CalendarDays} label="Events" value={s.data.events} /><Stat icon={Radio} label="Published events" value={s.data.publishedEvents} /><Stat icon={Users} label="Total registrations" value={s.data.totalRegistrations} /></div>)}
      <div className="tabs" role="tablist"><button role="tab" aria-selected={tab === 'orgs'} className={`tab ${tab === 'orgs' ? 'active' : ''}`} onClick={() => setTab('orgs')}>Organizations</button><button role="tab" aria-selected={tab === 'events'} className={`tab ${tab === 'events' ? 'active' : ''}`} onClick={() => setTab('events')}>Events</button></div>
      {tab === 'orgs' ? <Orgs /> : <Events />}
    </div>
  );
}
