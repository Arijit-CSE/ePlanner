import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, Pencil, Rocket } from 'lucide-react';
import { api } from '../lib/api.js';
import { useFetch, useTitle } from '../lib/hooks.js';
import LandingView, { LandingSkeleton } from '../components/LandingView.jsx';
import RegistrationForm from '../components/RegistrationForm.jsx';
import { Button, ErrorState, useToast } from '../components/ui.jsx';
import { useState } from 'react';

// Full-page preview of what visitors will see. The form is visible but cannot be submitted.
export default function Preview() {
  const { id } = useParams(); const nav = useNavigate(); const toast = useToast(); useTitle('Preview');
  const { data, loading, error, reload } = useFetch(() => api.get(`/api/events/${id}/preview`), [id]);
  const ev = useFetch(() => api.get(`/api/events/${id}`), [id]);
  const [busy, setBusy] = useState(false);
  const publish = async () => {
    setBusy(true);
    try { const e = await api.post(`/api/events/${id}/publish`); ev.setData(e); toast.success('Event published. Your page is live.'); nav(`/events/${id}`); }
    catch (x) { toast.error(x.message); } finally { setBusy(false); }
  };
  const published = ev.data?.status === 'Published';
  return (
    <div>
      <div className="preview-bar">
        <Button variant="ghost" size="sm" icon={ArrowLeft} to={`/events/${id}`} style={{ color: '#fff' }}>Back</Button>
        <span className="row" style={{ gap: 8, fontWeight: 650 }}><Eye size={17} /> Preview <span className="small" style={{ color: '#9fbba8', fontWeight: 500 }} >· visitors will see exactly this page</span></span>
        <span className="row" style={{ marginLeft: 'auto' }}>
          <Button variant="secondary" size="sm" icon={Pencil} to={`/events/${id}/builder`}>Edit page</Button>
          {ev.data && !published && ev.data.status !== 'Cancelled' && <Button size="sm" icon={Rocket} loading={busy} onClick={publish}>{ev.data.status === 'Unpublished' ? 'Publish again' : 'Publish'}</Button>}
        </span>
      </div>
      {loading ? <LandingSkeleton /> : error ? <div style={{ padding: 40 }}><ErrorState error={error} onRetry={reload} /></div>
        : <LandingView data={data} registration={<RegistrationForm data={data} disabled />} />}
    </div>
  );
}
