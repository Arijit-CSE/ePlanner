import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, LayoutTemplate, PartyPopper } from 'lucide-react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useTitle } from '../lib/hooks.js';
import { todayStr } from '../lib/format.js';
import { validateEvent } from '../lib/validate.js';
import EventForm, { emptyEvent, fromEvent, toInput } from '../components/EventForm.jsx';
import MediaManager from '../components/MediaManager.jsx';
import TicketsPanel from '../components/TicketsPanel.jsx';
import FormBuilder from '../components/FormBuilder.jsx';
import { Button, Crumb, ErrorState, FormError, PageHead, Skeleton, useToast } from '../components/ui.jsx';

const STEPS = ['Basics', 'Organizer', 'Media', 'Tickets', 'Form'];

export default function EventWizard() {
  const { id } = useParams(); const [sp, setSp] = useSearchParams(); const nav = useNavigate(); const toast = useToast(); const { org } = useAuth();
  useTitle(id ? 'Set up event' : 'Create event');
  const [step, setStep] = useState(id ? Math.min(5, Math.max(3, Number(sp.get('step')) || 3)) : 1);
  const [v, setV] = useState(() => emptyEvent(org)); const [errs, setErrs] = useState({}); const [fe, setFe] = useState(''); const [busy, setBusy] = useState(false);
  const ev = useFetch(() => api.get(`/api/events/${id}`), [id], { enabled: !!id });
  useEffect(() => { if (ev.data) setV(fromEvent(ev.data)); }, [ev.data?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const go = (n) => { setStep(n); window.scrollTo({ top: 0, behavior: 'smooth' }); if (id) setSp({ step: n }, { replace: true }); };

  const next = async () => {
    setFe('');
    if (step === 1) { const e = validateEvent(v, 'basics', { today: todayStr() }); setErrs(e); if (Object.keys(e).length) return; return go(2); }
    if (step === 2) {
      const e = validateEvent(v, 'all', { today: todayStr() }); setErrs(e);
      if (Object.keys(e).length) { if (Object.keys(e).some((k) => !['organizerName', 'contactEmail', 'contactPhone', 'videoUrl'].includes(k))) go(1); return; }
      setBusy(true);
      try { const e2 = await api.post('/api/events', toInput(v)); toast.success('Event created as a draft'); nav(`/events/${e2.id}/setup?step=3`, { replace: true }); setStep(3); }
      catch (x) { const m = x.fieldErrors || {}; setErrs(m); setFe(x.message); if (Object.keys(m).some((k) => ['name', 'category', 'date', 'startTime', 'endTime', 'venue', 'slug', 'onlineLink', 'description'].includes(k))) go(1); } finally { setBusy(false); }
      return;
    }
    go(step + 1);
  };

  if (id && ev.error) return <ErrorState error={ev.error} onRetry={ev.reload} />;
  const created = !!id; const event = ev.data;
  return (
    <div className="page-narrow wizard-page">
      <Crumb to={created ? `/events/${id}` : '/events'}>{created ? 'Skip to event dashboard' : 'Back to events'}</Crumb>
      <PageHead title={created ? event?.name || 'Set up your event' : 'Create a new event'} sub={created ? 'Your event is saved as a draft. Finish the setup, then publish.' : 'A few quick steps. You can change everything later.'} />
      <ol className="steps" aria-label="Progress" style={{ listStyle: 'none', padding: 0, margin: '0 0 26px' }}>
        {STEPS.map((s, i) => { const n = i + 1; const st = n < step ? 'done' : n === step ? 'active' : ''; return (<li key={s} className={`step ${st}`} aria-current={n === step ? 'step' : undefined}><i /><span>{n}. {s}</span></li>); })}
      </ol>
      <div className="card card-pad stack lg">
        {created && ev.loading && step < 3 ? <Skeleton h={300} r={12} /> : (<>
          {step === 1 && <><h2>Event basics</h2><EventForm values={v} setValues={setV} errors={errs} part="basics" isCreate={!created} slugLocked={event && event.status !== 'Draft'} /></>}
          {step === 2 && <><h2>Organizer & contact</h2><FormError>{fe}</FormError><EventForm values={v} setValues={setV} errors={errs} part="organizer" isCreate /></>}
          {step === 3 && <><div><h2>Banner, logo & photos</h2><p className="muted">Optional but worth it: a good banner makes your page feel real.</p></div>{!event ? <Skeleton h={200} r={12} /> : <MediaManager event={event} onChange={(e) => ev.setData((o) => ({ ...o, ...e }))} />}</>}
          {step === 4 && <><div><h2>Tickets & capacity</h2><p className="muted">Add at least one category. Registration is free; categories decide who registers and how many.</p></div><TicketsPanel eventId={id} /></>}
          {step === 5 && <><div><h2>Registration form</h2><p className="muted">Full name and email are always collected. Add anything else you need.</p></div><FormBuilder eventId={id} /></>}
        </>)}
      </div>
      {step === 5 && (
        <div className="card card-pad row wrap between" style={{ marginTop: 18, background: 'var(--forest)', color: '#fff' }}>
          <div className="row"><PartyPopper size={26} color="#5ff28b" /><div><b style={{ fontSize: '1.05rem' }}>Setup complete</b><div style={{ color: '#b9d3c1' }} className="small">Next: design your landing page, preview it, then publish.</div></div></div>
          <div className="row wrap"><Button variant="secondary" to={`/events/${id}`}>Event dashboard</Button><Button icon={LayoutTemplate} to={`/events/${id}/builder`}>Design landing page</Button></div></div>)}
      <div className="wizard-foot">
        <Button variant="secondary" icon={ArrowLeft} disabled={step === 1 || (created && step === 3)} onClick={() => go(step - 1)}>Back</Button>
        {step < 5 && <Button loading={busy} onClick={next}>{step === 2 ? 'Create event & continue' : step === 4 ? 'Next: form' : 'Continue'}<ArrowRight size={17} /></Button>}
      </div>
    </div>
  );
}
