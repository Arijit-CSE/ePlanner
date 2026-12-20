import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { useAuth } from '../lib/auth.jsx';
import { useFetch, useTitle } from '../lib/hooks.js';
import { validateOrg } from '../lib/validate.js';
import { Button, ErrorState, FormError, ImageUpload, Input, PageHead, Skeleton, Textarea, checkImage, useToast } from '../components/ui.jsx';

export default function Profile() {
  useTitle('Organization'); const { updateOrg } = useAuth(); const toast = useToast();
  const me = useFetch(() => api.get('/api/auth/me'));
  const [v, setV] = useState(null); const [logo, setLogo] = useState(null); const [prev, setPrev] = useState(''); const [err, setErr] = useState({}); const [fe, setFe] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (me.data) { setV({ name: me.data.name, phone: me.data.phone, description: me.data.description || '' }); setPrev(me.data.logoUrl || ''); } }, [me.data]);
  if (me.error) return <div className="card"><ErrorState error={me.error} onRetry={me.reload} /></div>;
  const save = async (e) => {
    e.preventDefault(); const ve = validateOrg(v, { withPassword: false }); setErr(ve); setFe(''); if (Object.keys(ve).length) return;
    const fd = new FormData(); fd.append('Name', v.name.trim()); fd.append('Phone', v.phone.trim()); if (v.description.trim()) fd.append('Description', v.description.trim()); if (logo) fd.append('Logo', logo);
    setBusy(true);
    try { const o = await api.form('PUT', '/api/auth/me', fd); updateOrg(o); me.setData(o); setLogo(null); toast.success('Organization updated'); }
    catch (x) { setErr(x.fieldErrors || {}); setFe(x.message); } finally { setBusy(false); }
  };
  return (
    <div className="page-narrow">
      <PageHead title="Organization" sub="This is how attendees see you on your event pages." />
      <form className="card card-pad stack lg" onSubmit={save} noValidate>
        {!v ? <><Skeleton h={90} r={12} /><Skeleton h={50} r={12} /><Skeleton h={50} r={12} /><Skeleton h={100} r={12} /></> : (<>
          <FormError>{fe}</FormError>
          <ImageUpload label="Logo" height={110} round value={prev} error={err.logo} hint="JPG, PNG, GIF or WEBP, up to 5 MB." onFile={async (f) => { const b = checkImage(f); if (b) throw new Error(b); setLogo(f); setPrev(URL.createObjectURL(f)); }} />
          <Input label="Organization name" required value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} error={err.name} />
          <div className="grid c2"><Input label="Email" value={me.data.email} disabled hint="Your login email cannot be changed." /><Input label="Phone" required type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} error={err.phone} /></div>
          <Textarea label="Description" value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} error={err.description} maxLength={2000} />
          <div className="row end"><Button type="submit" loading={busy}>Save changes</Button></div></>)}
      </form>
    </div>
  );
}
