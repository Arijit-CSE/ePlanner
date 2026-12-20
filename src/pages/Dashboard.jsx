import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, CalendarDays, Plus, Radio, Ticket, Users } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useTitle } from '../lib/hooks.js';
import { fmtDate, fmtTime, plural, timeAgo, initials } from '../lib/format.js';
import { Button, Empty, ErrorState, PageHead, Skeleton, SkeletonRows, SkeletonStats, Badge } from '../components/ui.jsx';
import { STATUS } from '../lib/format.js';

const Stat = ({ icon: I, label, value }) => (<div className="card stat"><span className="ico"><I size={19} /></span><div className="muted" style={{ fontWeight: 600 }}>{label}</div><div className="num">{value}</div></div>);

function EventRow({ e, past }) {
  const d = new Date(e.date + 'T00:00:00'); const s = STATUS[e.status] || STATUS.Draft;
  return (
    <Link to={`/events/${e.id}`} className="list-item">
      <div className={`date-chip ${past ? 'past' : ''}`}><b>{d.getDate()}</b><span>{d.toLocaleString(undefined, { month: 'short' }).toUpperCase()}</span></div>
      <div className="grow"><div className="truncate" style={{ fontWeight: 650 }}>{e.name}</div><div className="muted small">{plural(e.registrationCount, 'registration')}</div></div>
      <Badge tone={s.tone}>{s.label}</Badge>
    </Link>
  );
}

export default function Dashboard() {
  useTitle('Dashboard'); const { org } = useAuth();
  const { data, loading, error, reload } = useFetch(() => api.get('/api/dashboard'));
  const hour = new Date().getHours(); const hello = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  return (
    <>
      <PageHead title={`${hello}, ${org?.name?.split(' ')[0] || 'there'}`} sub="Here is how your events are doing.">
        <Button to="/events/new" icon={Plus} size="lg">Create new event</Button>
      </PageHead>
      {error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : (
        <div className="stack lg">
          {loading ? <SkeletonStats /> : (
            <div className="grid c3">
              <Stat icon={CalendarDays} label="Total events" value={data.totalEvents} />
              <Stat icon={Radio} label="Active events" value={data.activeEvents} />
              <Stat icon={Users} label="Total registrations" value={data.totalRegistrations} />
            </div>)}

          {!loading && data.totalEvents === 0 ? (
            <div className="card"><Empty icon={CalendarCheck} title="Create your first event" text="Add the basics, design a landing page and share the link. Your registrations will show up here." action={<Button to="/events/new" icon={Plus}>Create event</Button>} /></div>
          ) : (
            <>
              <div className="grid c2" style={{ alignItems: 'start' }}>
                <section className="card"><div className="card-head"><h3>Upcoming events</h3>{!loading && <Button to="/events?timing=upcoming" variant="secondary" size="sm" icon={ArrowRight}>View all</Button>}</div>
                  {loading ? <SkeletonRows /> : data.upcomingEvents.length ? <div className="list">{data.upcomingEvents.map((e) => <EventRow key={e.id} e={e} />)}</div> : <Empty icon={CalendarDays} title="Nothing upcoming" text="Events with a future date will appear here." />}</section>
                <section className="card"><div className="card-head"><h3>Past events</h3>{!loading && <Button to="/events?timing=past" variant="secondary" size="sm" icon={ArrowRight}>View all</Button>}</div>
                  {loading ? <SkeletonRows /> : data.pastEvents.length ? <div className="list">{data.pastEvents.map((e) => <EventRow key={e.id} e={e} past />)}</div> : <Empty icon={CalendarDays} title="No past events yet" text="Finished events are kept here for your records." />}</section>
              </div>
              <section className="card"><div className="card-head"><h3>Recent registrations</h3></div>
                {loading ? <SkeletonRows avatar rows={5} /> : data.recentRegistrations.length ? (
                  <div className="list">{data.recentRegistrations.map((r) => (
                    <Link key={r.registrationId} to={`/events/${r.eventId}?tab=participants&q=${encodeURIComponent(r.registrationId)}`} className="list-item">
                      <div className="avatar">{initials(r.participantName)}</div>
                      <div className="grow"><div className="truncate" style={{ fontWeight: 650 }}>{r.participantName}</div><div className="muted small truncate">{r.eventName} · {r.ticketCategory}</div></div>
                      <span className="muted small hide-sm">{timeAgo(r.registeredAt)}</span></Link>))}</div>
                ) : <Empty icon={Ticket} title="No registrations yet" text="Publish an event and share its link. New sign-ups will appear here." />}
              </section>
            </>)}
        </div>)}
    </>
  );
}
