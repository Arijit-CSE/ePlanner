import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarDays, MapPin, Plus, Search, Video } from 'lucide-react';
import { api, assetUrl, qs } from '../lib/api.js';
import { useDebounced, useFetch, useTitle } from '../lib/hooks.js';
import { fmtDate, fmtTime, plural } from '../lib/format.js';
import { Button, Empty, ErrorState, PageHead, Pagination, Select, Skeleton, StatusBadge } from '../components/ui.jsx';

export default function Events() {
  useTitle('My events'); const [sp, setSp] = useSearchParams();
  const [search, setSearch] = useState(sp.get('q') || ''); const dq = useDebounced(search);
  const status = sp.get('status') || ''; const timing = sp.get('timing') || ''; const page = Number(sp.get('page') || 1);
  const set = (k, v) => { const n = new URLSearchParams(sp); v ? n.set(k, v) : n.delete(k); if (k !== 'page') n.delete('page'); setSp(n, { replace: true }); };
  const { data, loading, error, reload } = useFetch(() => api.get('/api/events' + qs({ status, timing, search: dq, page, pageSize: 12 })), [status, timing, dq, page]);
  const filtered = status || timing || dq;
  return (
    <>
      <PageHead title="My events" sub="Every event your organization has created."><Button to="/events/new" icon={Plus}>Create event</Button></PageHead>
      <div className="card card-pad row wrap" style={{ marginBottom: 20 }}>
        <div className="grow" style={{ minWidth: 220, position: 'relative' }}>
          <Search size={17} style={{ position: 'absolute', left: 13, top: 14, color: 'var(--muted)' }} />
          <input className="input" style={{ paddingLeft: 38 }} placeholder="Search events by name" aria-label="Search events" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="select" style={{ width: 'auto' }} aria-label="Filter by status" value={status} onChange={(e) => set('status', e.target.value)}>
          <option value="">All statuses</option><option>Draft</option><option>Published</option><option>Unpublished</option><option>Cancelled</option></select>
        <select className="select" style={{ width: 'auto' }} aria-label="Filter by time" value={timing} onChange={(e) => set('timing', e.target.value)}>
          <option value="">Any date</option><option value="upcoming">Upcoming</option><option value="past">Past</option></select>
      </div>
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : loading ? (
        <div className="grid c3" aria-busy="true">{Array.from({ length: 6 }).map((_, i) => (<div className="card" key={i}><Skeleton h={120} r={14} style={{ borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }} /><div className="card-pad stack sm"><Skeleton w="70%" h={18} /><Skeleton w="50%" h={12} /><Skeleton w="40%" h={12} /></div></div>))}</div>
      ) : data.items.length === 0 ? (
        <div className="card"><Empty icon={CalendarDays} title={filtered ? 'No events match your filters' : 'No events yet'} text={filtered ? 'Try a different search or clear the filters.' : 'Create your first event to get started.'}
          action={filtered ? <Button variant="secondary" onClick={() => { setSearch(''); setSp({}, { replace: true }); }}>Clear filters</Button> : <Button to="/events/new" icon={Plus}>Create event</Button>} /></div>
      ) : (
        <>
          <div className="grid c3">{data.items.map((e) => (
            <Link key={e.id} to={`/events/${e.id}`} className="card event-card">
              <div className="event-card-img" style={e.bannerUrl ? { backgroundImage: `url(${assetUrl(e.bannerUrl)})` } : undefined}>{!e.bannerUrl && <CalendarDays size={30} />}</div>
              <div className="card-pad stack sm">
                <div className="row between" style={{ alignItems: 'flex-start' }}><h3 style={{ fontSize: '1.05rem' }}>{e.name}</h3></div>
                <StatusBadge event={e} />
                <div className="muted small stack sm" style={{ gap: 4, marginTop: 4 }}>
                  <span className="row" style={{ gap: 7 }}><CalendarDays size={14} />{fmtDate(e.date)} · {fmtTime(e.startTime)}</span>
                  <span className="row" style={{ gap: 7 }}>{e.isOnline ? <Video size={14} /> : <MapPin size={14} />}<span className="truncate">{e.isOnline ? 'Online' : e.venue}</span></span>
                </div>
                <div className="small" style={{ fontWeight: 650 }}>{plural(e.registrationCount, 'registration')}</div>
              </div>
            </Link>))}</div>
          <div className="card" style={{ marginTop: 18 }}><Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={(p) => set('page', p)} /></div>
        </>)}
    </>
  );
}
