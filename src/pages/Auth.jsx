import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, Ticket } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { Button, Field, FormError, ImageUpload, Input, Textarea, useToast } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { validateLogin, validateOrg } from '../lib/validate.js';
import { useTitle } from '../lib/hooks.js';
import { checkImage } from '../components/ui.jsx';

function AuthLayout({ title, sub, children, footer, admin, switcher }) {
  return (
    <div className="auth">
      <aside className="auth-side">
        <Logo theme="dark" size={44} />
        <div className="stack lg" style={{ position: 'relative', zIndex: 1 }}>
          <h2>{admin ? 'Keep the platform healthy.' : 'Your event page, live in minutes.'}</h2>
          <p>{admin ? 'Review organizations and events, and take down anything that should not be public.' : 'Build the page, choose what to ask, share one link. Registrations land in your dashboard.'}</p>
          <div className="stub mini-stub" style={{ '--cut': '58%' }}>
            <div className="row between small" style={{ color: '#8bf9f2' }}><span>{admin ? 'ADMIN' : 'ADMIT ONE'}</span><span>#EVT-2027</span></div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 700, margin: '8px 0 28px' }}>{admin ? 'Moderation queue' : 'TechFest 2027'}</div>
            <div className="stub-cut" style={{ borderColor: 'rgba(255,255,255,.25)', margin: '0 -10px' }} />
            <div className="row between small" style={{ marginTop: 18, color: '#b9d3c1' }}><span>{admin ? 'All organizations' : 'General · Student · VIP'}</span>{admin ? <ShieldCheck size={18} /> : <Ticket size={18} />}</div>
          </div>
        </div>
        <span className="small" style={{ color: '#7fa08a', position: 'relative', zIndex: 1 }}>© {new Date().getFullYear()} ePlanner</span>
        <div className="glow" />
      </aside>
      <section className="auth-main">
        <div className="mobile-logo"><Logo size={40} /></div>
        <div className="auth-card stack lg">
          <div><h1>{title}</h1><p className="muted" style={{ marginTop: 8 }}>{sub}</p></div>
          {switcher && <div className="auth-switcher" aria-label="Account options">{switcher}</div>}
          {children}
          {footer && <p className="muted center">{footer}</p>}
        </div>
      </section>
    </div>
  );
}

const PasswordInput = ({ label, error, value, onChange, autoComplete, hint }) => {
  const [show, setShow] = useState(false);
  return (
    <Field label={label} error={error} hint={hint} required>
      {(a) => (<div className="input-group"><input className="input" type={show ? 'text' : 'password'} value={value} onChange={onChange} autoComplete={autoComplete} {...a} />
        <button type="button" className="btn btn-ghost btn-icon btn-sm adorn" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>)}
    </Field>
  );
};

function useLoginForm(doLogin, redirect) {
  const [v, setV] = useState({ email: '', password: '' }); const [err, setErr] = useState({}); const [formErr, setFormErr] = useState(''); const [busy, setBusy] = useState(false); const nav = useNavigate(); const toast = useToast();
  const submit = async (e) => {
    e.preventDefault(); const ve = validateLogin(v); setErr(ve); setFormErr(''); if (Object.keys(ve).length) return;
    setBusy(true);
    try { await doLogin(v.email.trim(), v.password); toast.success('Welcome back!'); nav(redirect, { replace: true }); }
    catch (x) { setFormErr(x.message); } finally { setBusy(false); }
  };
  return { v, set: (k) => (e) => setV({ ...v, [k]: e.target.value }), err, formErr, busy, submit };
}

export function Login() {
  useTitle('Log in'); const { loginOrg, isOrg, expired, clearExpired } = useAuth(); const loc = useLocation();
  const f = useLoginForm(loginOrg, loc.state?.from || '/dashboard');
  if (isOrg) return <Navigate to="/dashboard" replace />;
  return (
    <AuthLayout
      title="Welcome back"
      sub="Sign in to manage your events and registrations."
      switcher={<>
        <Button to="/register" variant="secondary" size="sm">Create an organization</Button>
        <Button to="/admin/login" variant="secondary" size="sm">Admin sign in</Button>
      </>}
    >
      <form className="stack" onSubmit={f.submit} noValidate>
        {expired && <div className="alert warn" role="status">Your session has ended. Please log in again.</div>}
        <FormError>{f.formErr}</FormError>
        <Input label="Business email" type="email" autoComplete="email" placeholder="you@organization.com" value={f.v.email} onChange={(e) => { clearExpired(); f.set('email')(e); }} error={f.err.email} required />
        <PasswordInput label="Password" autoComplete="current-password" value={f.v.password} onChange={f.set('password')} error={f.err.password} />
        <Button type="submit" size="lg" block loading={f.busy}>Sign in</Button>
      </form>
    </AuthLayout>
  );
}

export function AdminLogin() {
  useTitle('Admin login'); const { loginAdmin, isAdmin } = useAuth(); const f = useLoginForm(loginAdmin, '/admin');
  if (isAdmin) return <Navigate to="/admin" replace />;
  return (
    <AuthLayout
      admin
      title="Admin sign in"
      sub="Platform owner access only."
      switcher={<>
        <Button variant="primary" size="sm" disabled>Admin sign in</Button>
        <Button to="/login" variant="secondary" size="sm">Organizer login</Button>
      </>}
    >
      <form className="stack" onSubmit={f.submit} noValidate>
        <FormError>{f.formErr}</FormError>
        <Input label="Admin email" type="email" placeholder="admin@organization.com" value={f.v.email} onChange={f.set('email')} error={f.err.email} required />
        <PasswordInput label="Password" value={f.v.password} onChange={f.set('password')} error={f.err.password} />
        <Button type="submit" size="lg" block loading={f.busy}>Sign in</Button>
      </form>
    </AuthLayout>
  );
}

export function Register() {
  useTitle('Create organization'); const { registerOrg, isOrg } = useAuth(); const nav = useNavigate(); const toast = useToast();
  const [v, setV] = useState({ name: '', email: '', phone: '', password: '', confirm: '', description: '' });
  const [logo, setLogo] = useState(null); const [err, setErr] = useState({}); const [formErr, setFormErr] = useState(''); const [busy, setBusy] = useState(false);
  const [logoPrev, setLogoPrev] = useState('');
  if (isOrg) return <Navigate to="/dashboard" replace />;
  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); const ve = validateOrg(v); setErr(ve); setFormErr(''); if (Object.keys(ve).length) return;
    const fd = new FormData(); fd.append('Name', v.name.trim()); fd.append('Email', v.email.trim()); fd.append('Phone', v.phone.trim()); fd.append('Password', v.password);
    if (v.description.trim()) fd.append('Description', v.description.trim()); if (logo) fd.append('Logo', logo);
    setBusy(true);
    try { await registerOrg(fd); toast.success('Organization created. Welcome to ePlanner!'); nav('/dashboard', { replace: true }); }
    catch (x) { setErr((p) => ({ ...p, ...Object.fromEntries(Object.entries(x.fieldErrors || {}).map(([k, m]) => [k === 'logo' ? 'logo' : k, m])) })); setFormErr(x.message); } finally { setBusy(false); }
  };
  return (
    <AuthLayout
      title="Create your organization"
      sub="Set up your organizer account. It takes about a minute."
      switcher={<>
        <Button to="/login" variant="secondary" size="sm">Already registered? Log in</Button>
        <Button variant="primary" size="sm" disabled>Create an organization</Button>
      </>}
    >
      <form className="stack" onSubmit={submit} noValidate>
        <FormError>{formErr}</FormError>
        <Input label="Organization name" value={v.name} onChange={set('name')} error={err.name} required autoComplete="organization" />
        <div className="grid c2"><Input label="Business email" type="email" placeholder="you@organization.com" value={v.email} onChange={set('email')} error={err.email} required autoComplete="email" />
          <Input label="Phone" type="tel" value={v.phone} onChange={set('phone')} error={err.phone} required autoComplete="tel" placeholder="+91 98765 43210" /></div>
        <div className="grid c2"><PasswordInput label="Password" value={v.password} onChange={set('password')} error={err.password} autoComplete="new-password" hint="8+ characters with upper-case, lower-case and a digit." />
          <PasswordInput label="Confirm password" value={v.confirm} onChange={set('confirm')} error={err.confirm} autoComplete="new-password" /></div>
        <Textarea label="Description" value={v.description} onChange={set('description')} error={err.description} hint="Optional. Tell attendees who you are." maxLength={2000} />
        <ImageUpload label="Logo" hint="Optional. JPG, PNG, GIF or WEBP, up to 5 MB." height={120} value={logoPrev} error={err.logo}
          onFile={async (file) => { const bad = checkImage(file); if (bad) throw new Error(bad); setLogo(file); setLogoPrev(URL.createObjectURL(file)); }}
          onRemove={logo ? () => { setLogo(null); setLogoPrev(''); } : undefined} />
        <Button type="submit" size="lg" block loading={busy}>Create organization</Button>
      </form>
    </AuthLayout>
  );
}
