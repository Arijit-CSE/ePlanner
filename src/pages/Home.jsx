import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, CalendarCheck, FileText, LayoutTemplate, Link2, QrCode, ShieldCheck, Ticket, Users } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { Button } from '../components/ui.jsx';
import { useAuth } from '../lib/auth.jsx';
import { useTitle } from '../lib/hooks.js';

const STEPS = [
  ['Create the event', 'Name, date, venue or online link, banner and logo. A guided flow keeps it quick.'],
  ['Design the page', 'Pick a layout, choose colors and fonts, then stack sections: schedule, speakers, sponsors, FAQs.'],
  ['Choose what to ask', 'Build the registration form with the exact fields you need. Add ticket categories and seat limits.'],
  ['Share one link', 'Publish to a readable URL like /event/techfest-2027 and watch registrations arrive.'],
];
const FEATURES = [
  [LayoutTemplate, 'No-code page builder', 'Three layouts, live preview, reorderable sections.'],
  [FileText, 'Dynamic forms', 'Nine field types, custom options, min/max rules.'],
  [Ticket, 'Ticket categories', 'General, Student, VIP. Seats counted for you.'],
  [Link2, 'Readable public links', 'Share a clean URL. Publish or unpublish any time.'],
  [QrCode, 'QR tickets', 'Every attendee gets a registration ID and a downloadable ticket.'],
  [Users, 'Participant tools', 'Search, filter, review details, export to CSV.'],
  [BarChart3, 'Live numbers', 'Registrations over time and seats remaining per category.'],
  [ShieldCheck, 'Your data, your org', 'Each organization sees only its own events and registrations.'],
];

export default function Home() {
  useTitle(); const { isOrg, isAdmin } = useAuth();
  const dash = isAdmin ? '/admin' : '/dashboard';
  return (
    <div style={{ background: 'var(--paper)' }}>
      <header className="home-nav">
        <Logo size={40} />
        <nav className="row" style={{ gap: 8 }}>
          <a href="#how" className="btn btn-ghost hide-sm">How it works</a><a href="#features" className="btn btn-ghost hide-sm">Features</a>
          {isOrg || isAdmin ? <Button to={dash} variant="dark">Open dashboard</Button> : (<><Button to="/login" variant="ghost">Log in</Button><Button to="/register">Get started</Button></>)}
        </nav>
      </header>

      <section className="home-hero">
        <div className="home-hero-copy">
          <span className="badge aqua" style={{ background: 'rgba(139,249,242,.18)', color: '#8bf9f2' }}><CalendarCheck size={13} />Free registrations, zero code</span>
          <h1>Plan the event.<br />Fill the room.</h1>
          <p>ePlanner gives your organization a beautiful event page, a registration form you design, and a dashboard that shows who is coming.</p>
          <div className="row wrap" style={{ gap: 12 }}>
            <Button to={isOrg ? '/events/new' : '/register'} size="lg">{isOrg ? 'Create an event' : 'Start planning'}<ArrowRight size={18} /></Button>
            {!isOrg && <Link to="/login" className="btn btn-lg" style={{ color: '#fff', border: '1.5px solid rgba(255,255,255,.3)' }}>I have an account</Link>}
          </div>
        </div>
        <div className="home-hero-art" aria-hidden="true">
          <div className="stub hero-ticket" style={{ '--cut': '64%', '--stub-bg': '#0e2515' }}>
            <div style={{ height: 118, borderRadius: '17px 17px 0 0', background: 'linear-gradient(120deg,#0e2515,#22492f 55%,#5ff28b)', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', right: -30, top: -30, width: 130, height: 130, borderRadius: '50%', background: 'rgba(139,249,242,.35)' }} />
              <span className="badge" style={{ position: 'absolute', left: 16, bottom: 14, background: '#fff' }}>Conference · 14 Feb</span></div>
            <div style={{ padding: '16px 20px 22px' }}><div style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700 }}>TechFest 2027</div><div className="muted small">Bengaluru International Centre · 9:00 AM</div></div>
            <div className="stub-cut" />
            <div style={{ padding: '18px 20px 20px' }} className="stack sm">
              <div className="row between small"><b>Seats left</b><span className="muted">112 / 400</span></div><div className="progress"><i style={{ width: '72%' }} /></div>
              <div className="row" style={{ gap: 8, marginTop: 6 }}><span className="tag">General</span><span className="tag">Student</span><span className="tag" style={{ background: '#d9fffb' }}>VIP</span></div>
            </div>
          </div>
          <div className="hero-chip"><Users size={16} /> 286 registered</div>
        </div>
      </section>

      <section id="how" className="home-sec">
        <h2>From idea to registrations in four steps</h2>
        <ol className="how">{STEPS.map(([t, d], i) => (<li key={t}><span className="how-n">{i + 1}</span><div><h3>{t}</h3><p className="muted">{d}</p></div></li>))}</ol>
      </section>

      <section id="features" className="home-sec" style={{ paddingTop: 0 }}>
        <h2>Everything an organizer needs</h2>
        <div className="feat">{FEATURES.map(([I, t, d]) => (<div key={t} className="feat-item"><I size={22} /><div><h4>{t}</h4><p className="muted small">{d}</p></div></div>))}</div>
      </section>

      <section className="home-cta"><h2>Your next event starts here.</h2><Button to={isOrg ? '/events/new' : '/register'} size="lg">{isOrg ? 'Create an event' : 'Create your organization'}<ArrowRight size={18} /></Button></section>
      <footer className="home-foot"><Logo size={32} /><span className="muted small">© {new Date().getFullYear()} ePlanner. Event management made simple.</span></footer>
    </div>
  );
}
