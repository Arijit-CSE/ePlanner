import { Fragment, useEffect, useState } from 'react';
import { Download, Search, Users, X } from 'lucide-react';
import { api, qs } from '../lib/api.js';
import { useDebounced, useFetch } from '../lib/hooks.js';
import { fmtDateTime, initials } from '../lib/format.js';
import { Badge, Button, Empty, ErrorState, Modal, Pagination, SkeletonTable, useConfirm, useToast } from './ui.jsx';

function Detail({ eventId, row, onClose, onCancelled }) {
  const toast = useToast(); const confirm = useConfirm(); const [busy, setBusy] = useState(false);
  const d = useFetch(() => api.get(`/api/events/${eventId}/participants/${row.id}`), [row.id]);
  const cancel = async () => {
    if (!(await confirm({ title: 'Cancel this registration?', message: `${row.name} will lose their seat and the seat becomes available again. This cannot be undone.`, confirmText: 'Cancel registration', cancelText: 'Keep it', danger: true }))) return;
    setBusy(true); try { await api.post(`/api/events/${eventId}/participants/${row.id}/cancel`); toast.success('Registration cancelled'); onCancelled(); } catch (x) { toast.error(x.message); } finally { setBusy(false); }
  };
  return (
    <Modal drawer title="Participant details" onClose={onClose} footer={row.status === 'Confirmed' && <Button variant="danger-ghost" loading={busy} onClick={cancel}>Cancel registration</Button>}>
      {d.error ? <ErrorState error={d.error} onRetry={d.reload} /> : (
        <div className="stack">
          <div className="row"><div className="avatar" style={{ width: 52, height: 52, fontSize: '1.05rem' }}>{initials(row.name)}</div><div style={{ minWidth: 0 }}><h3 className="truncate">{row.name}</h3><Badge tone={row.status === 'Confirmed' ? 'green' : 'red'}>{row.status}</Badge></div></div>
          {d.loading ? <div className="stack sm">{[0, 1, 2, 3].map((i) => <span key={i} className="sk" style={{ height: 16 }} />)}</div> : (
            <dl className="kv" style={{ margin: 0, rowGap: 12 }}>
              <dt>Registration ID</dt><dd style={{ fontFamily: 'ui-monospace, monospace', fontWeight: 650 }}>{d.data.registrationId}</dd>
              <dt>Ticket</dt><dd>{d.data.ticketCategory}</dd><dt>Registered</dt><dd>{fmtDateTime(d.data.registeredAt)}</dd>
              <dt>Email</dt><dd><a href={`mailto:${d.data.email}`}>{d.data.email}</a></dd>{d.data.phone && <><dt>Phone</dt><dd>{d.data.phone}</dd></>}
              {d.data.answers.length > 0 && <><dt style={{ gridColumn: '1/-1', fontWeight: 700, color: 'var(--forest)', marginTop: 8 }}>Submitted answers</dt>{d.data.answers.map((a, i) => (<Fragment key={i}><dt>{a.label}</dt><dd style={{ whiteSpace: 'pre-line' }}>{a.value || <span className="muted">-</span>}</dd></Fragment>))}</>}
            </dl>)}
        </div>)}
    </Modal>
  );
}

export default function ParticipantsPanel({ eventId, event, initialQuery = '', onChanged }) {
  const toast = useToast();
  const [q, setQ] = useState(initialQuery); const dq = useDebounced(q); const [cat, setCat] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const [sel, setSel] = useState(null); const [exp, setExp] = useState(false);
  useEffect(() => setPage(1), [dq, cat, from, to, status]);
  const tickets = useFetch(() => api.get(`/api/events/${eventId}/tickets`), [eventId]);
  const params = { search: dq, ticketCategoryId: cat, from, to, status };
  const list = useFetch(() => api.get(`/api/events/${eventId}/participants` + qs({ ...params, page, pageSize: 20 })), [eventId, dq, cat, from, to, status, page]);
  const filtered = dq || cat || from || to || status;
  const clear = () => { setQ(''); setCat(''); setFrom(''); setTo(''); setStatus(''); };
  const exportCsv = async () => { setExp(true); try { await api.download(`/api/events/${eventId}/participants/export` + qs(params), `participants-${event?.slug || eventId}.csv`); toast.success('CSV downloaded'); } catch (x) { toast.error(x.message); } finally { setExp(false); } };
  return (
    <section className="card">
      <div className="card-head" style={{ flexWrap: 'wrap' }}><div><h3>Participants</h3><p className="muted small">{list.data ? `${list.data.total} ${filtered ? 'matching' : 'total'}` : 'Loading...'}</p></div>
        <Button variant="secondary" size="sm" icon={Download} loading={exp} onClick={exportCsv}>Export CSV</Button></div>
      <div className="row wrap" style={{ padding: '14px 20px', borderBottom: '1px solid var(--line)', alignItems: 'flex-end' }}>
        <div className="grow" style={{ minWidth: 220, position: 'relative' }}><Search size={17} style={{ position: 'absolute', left: 13, top: 13, color: 'var(--muted)' }} />
          <input className="input" style={{ paddingLeft: 38 }} placeholder="Search name, email, phone or ID" aria-label="Search participants" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <select className="select" style={{ width: 'auto' }} aria-label="Filter by ticket category" value={cat} onChange={(e) => setCat(e.target.value)}><option value="">All tickets</option>{(tickets.data || []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select className="select" style={{ width: 'auto' }} aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option><option>Confirmed</option><option>Cancelled</option></select>
        <label className="small muted row" style={{ gap: 6 }}>From<input type="date" className="input" style={{ width: 'auto', minHeight: 44 }} value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="Registered from" /></label>
        <label className="small muted row" style={{ gap: 6 }}>To<input type="date" className="input" style={{ width: 'auto', minHeight: 44 }} value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="Registered to" /></label>
        {filtered && <Button variant="ghost" size="sm" icon={X} onClick={clear}>Clear</Button>}
      </div>
      {list.error ? <ErrorState error={list.error} onRetry={list.reload} /> : list.loading ? <SkeletonTable rows={7} cols={6} />
        : list.data.items.length === 0 ? <Empty icon={Users} title={filtered ? 'No participants match' : 'No registrations yet'} text={filtered ? 'Try different filters or clear them.' : 'Once people register through your public page, they will appear here.'} action={filtered ? <Button variant="secondary" onClick={clear}>Clear filters</Button> : null} />
        : (<><div className="table-wrap"><table className="table"><thead><tr><th>Participant</th><th className="hide-sm">Phone</th><th>Ticket</th><th className="hide-sm">Registration ID</th><th className="hide-sm">Registered</th><th>Status</th></tr></thead>
          <tbody>{list.data.items.map((r) => (<tr key={r.id} className="click" tabIndex={0} onClick={() => setSel(r)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setSel(r))}>
            <td><div className="row"><div className="avatar">{initials(r.name)}</div><div style={{ minWidth: 0 }}><div style={{ fontWeight: 650 }} className="truncate">{r.name}</div><div className="muted small truncate">{r.email}</div></div></div></td>
            <td className="hide-sm">{r.phone || <span className="muted">-</span>}</td><td><span className="tag">{r.ticketCategory}</span></td><td className="hide-sm" style={{ fontFamily: 'ui-monospace, monospace', fontSize: '.84rem' }}>{r.registrationId}</td><td className="hide-sm muted small">{fmtDateTime(r.registeredAt)}</td>
            <td><Badge tone={r.status === 'Confirmed' ? 'green' : 'red'}>{r.status}</Badge></td></tr>))}</tbody></table></div>
          <Pagination page={list.data.page} pageSize={list.data.pageSize} total={list.data.total} onPage={setPage} /></>)}
      {sel && <Detail eventId={eventId} row={sel} onClose={() => setSel(null)} onCancelled={() => { setSel(null); list.reload({ silent: true }); onChanged?.(); }} />}
    </section>
  );
}
