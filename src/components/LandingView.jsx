import { useEffect, useRef } from 'react';
import { CalendarDays, Clock, Globe, Mail, MapPin, Phone, Play, Video, ExternalLink, Sparkles } from 'lucide-react';
import { assetUrl } from '../lib/api.js';
import { fmtDate, fmtTime, initials, safeUrl } from '../lib/format.js';
import { SERIF, embedUrl, onColor } from '../lib/lp.js';
import { Skeleton } from './ui.jsx';
import { LogoMark } from './Logo.jsx';

function useGoogleFont(font) {
  useEffect(() => {
    if (!font) return; const id = 'gf-' + font.replace(/\s+/g, '-');
    if (document.getElementById(id)) return;
    const l = Object.assign(document.createElement('link'), { id, rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@400;500;600;700;800&display=swap` });
    document.head.appendChild(l);
  }, [font]);
}

const Img = ({ src, alt = '', ...p }) => (src ? <img src={assetUrl(src)} alt={alt} loading="lazy" {...p} /> : null);

function SectionBody({ s, data }) {
  const c = s.content || {}; const items = Array.isArray(c.items) ? c.items : [];
  switch (s.type) {
    case 'About': case 'Custom': return c.text ? <div className="lp-text">{c.text}</div> : <p className="lp-muted">Add some text to this section.</p>;
    case 'Schedule': return items.length ? (<ol className="lp-timeline">{items.map((i, k) => (<li key={k}><span className="lp-time">{i.time}</span><div><b>{i.title}</b>{i.description && <p>{i.description}</p>}</div></li>))}</ol>) : <p className="lp-muted">Schedule coming soon.</p>;
    case 'Speakers': return items.length ? (<div className="lp-grid">{items.map((i, k) => (<div className="lp-person" key={k}>{i.photoUrl ? <Img src={i.photoUrl} alt={i.name} className="lp-photo" /> : <div className="lp-photo lp-ph">{initials(i.name)}</div>}<b>{i.name}</b>{i.title && <span className="lp-muted">{i.title}</span>}{i.bio && <p>{i.bio}</p>}</div>))}</div>) : <p className="lp-muted">Speakers will be announced soon.</p>;
    case 'Sponsors': return items.length ? (<div className="lp-sponsors">{items.map((i, k) => { const href = safeUrl(i.website || ''); const inner = (<>{i.logoUrl ? <Img src={i.logoUrl} alt={i.name} /> : <span className="lp-sp-name">{i.name}</span>}{i.tier && <small>{i.tier}</small>}</>); return href ? <a className="lp-sponsor" key={k} href={href} target="_blank" rel="noopener noreferrer" title={i.name}>{inner}</a> : <div className="lp-sponsor" key={k} title={i.name}>{inner}</div>; })}</div>) : <p className="lp-muted">Sponsors will be announced soon.</p>;
    case 'Venue': {
      const map = safeUrl(c.mapUrl || '');
      return (<div className="lp-venue"><div className="lp-row"><MapPin size={18} /><div>{data.isOnline ? <b>This is an online event</b> : <b>{c.address || data.venue || 'Venue to be announced'}</b>}{c.notes && <p className="lp-text">{c.notes}</p>}</div></div>{map && !data.isOnline && <a className="lp-btn lp-btn-ghost" href={map} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} />Open in maps</a>}</div>);
    }
    case 'Faqs': return items.length ? (<div className="lp-faqs">{items.map((i, k) => (<details key={k}><summary>{i.question}</summary><p>{i.answer}</p></details>))}</div>) : <p className="lp-muted">No questions yet.</p>;
    case 'Contact': {
      const o = data.organizer; const email = c.email || o.contactEmail; const phone = c.phone || o.contactPhone; const web = safeUrl(c.website || '');
      return (<div className="lp-contact">{email && <a href={`mailto:${email}`}><Mail size={17} />{email}</a>}{phone && <a href={`tel:${phone.replace(/[^\d+]/g, '')}`}><Phone size={17} />{phone}</a>}{web && <a href={web} target="_blank" rel="noopener noreferrer"><Globe size={17} />{c.website}</a>}</div>);
    }
    default: return null;
  }
}

export function LandingSkeleton() {
  return (<div aria-busy="true" aria-label="Loading event"><Skeleton h={300} r={0} /><div style={{ maxWidth: 880, margin: '0 auto', padding: 24 }} className="stack"><Skeleton w="60%" h={38} /><Skeleton w="35%" h={16} /><Skeleton h={14} /><Skeleton h={14} w="90%" /><Skeleton h={180} r={14} /><Skeleton h={260} r={14} /></div></div>);
}

// data: PublicEventDto. `registration` is the node rendered inside the "Register" card.
export default function LandingView({ data, registration, summary = true }) {
  const p = data.page; useGoogleFont(p.fontFamily);
  const root = useRef(null);
  const style = {
    '--lp-primary': p.primaryColor, '--lp-secondary': p.secondaryColor, '--lp-bg': p.backgroundColor, '--lp-text': p.textColor,
    '--lp-on-primary': onColor(p.primaryColor), '--lp-on-secondary': onColor(p.secondaryColor),
    '--lp-font': `'${p.fontFamily}', ${SERIF.includes(p.fontFamily) ? 'Georgia, serif' : 'system-ui, sans-serif'}`,
  };
  const reg = data.registration; const draft = data.isPreview && reg.reason === 'NotPublished'; const live = reg.isOpen || draft;
  const video = data.videoUrl && safeUrl(data.videoUrl); const embed = video ? embedUrl(video) : '';
  const goRegister = (e) => { e.preventDefault(); root.current?.querySelector('#register')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  const hasAbout = data.sections.some((s) => s.type === 'About');
  const title = p.heading?.trim() || data.name;
  const seatsPct = reg.totalSeats ? Math.round(((reg.totalSeats - reg.seatsRemaining) / reg.totalSeats) * 100) : 0;

  return (
    <div ref={root} className={`lp lp-${p.template}`} style={style}>
      <div className="lp-wrap">
        <nav className="lp-nav"><div className="lp-nav-in">
          <span className="lp-brand">{data.logoUrl ? <Img src={data.logoUrl} alt="" /> : data.organizer.organizationLogoUrl ? <Img src={data.organizer.organizationLogoUrl} alt="" /> : null}<b>{data.name}</b></span>
          <a href="#register" onClick={goRegister} className="lp-btn lp-btn-sm">{live ? 'Register' : 'Details'}</a></div></nav>

        <header className="lp-hero" style={data.bannerUrl ? { '--banner': `url("${assetUrl(data.bannerUrl)}")` } : undefined}>
          <div className={`lp-hero-img ${data.bannerUrl ? '' : 'empty'}`}>
            {data.bannerUrl && <Img src={data.bannerUrl} alt="" className="lp-banner-image" />}
          </div>
          <div className="lp-hero-in">
            <span className="lp-cat">{data.category}</span>
            <h1>{title}</h1>
            {(p.subheading || '').trim() && <p className="lp-sub">{p.subheading}</p>}
            <ul className="lp-meta">
              <li><CalendarDays size={17} />{fmtDate(data.date)}</li>
              <li><Clock size={17} />{fmtTime(data.startTime)} - {fmtTime(data.endTime)}</li>
              <li>{data.isOnline ? <Video size={17} /> : <MapPin size={17} />}{data.isOnline ? 'Online event' : data.venue}</li>
            </ul>
            <div className="lp-cta"><a href="#register" onClick={goRegister} className="lp-btn lp-btn-lg">{live ? 'Register now' : 'View registration'}</a>
              {summary && reg.totalSeats > 0 && <span className="lp-seats">{live ? `${reg.seatsRemaining} of ${reg.totalSeats} seats left` : reg.reason === 'SoldOut' ? 'Sold out' : 'Registration closed'}</span>}</div>
          </div>
        </header>

        <div className="lp-body">
          <main className="lp-main">
            {p.highlights.length > 0 && (<section className="lp-sec"><ul className="lp-highlights">{p.highlights.map((h, i) => (<li key={i}><Sparkles size={16} />{h}</li>))}</ul></section>)}
            {!hasAbout && data.description && <section className="lp-sec"><div className="lp-text">{data.description}</div></section>}
            {data.sections.map((s) => (<section className="lp-sec" key={s.id} id={`sec-${s.id}`}><h2>{s.title}</h2><SectionBody s={s} data={data} /></section>))}
            {data.gallery.length > 0 && (<section className="lp-sec"><h2>Gallery</h2><div className="lp-gallery">{data.gallery.map((g) => <Img key={g.id} src={g.url} alt="Event" />)}</div></section>)}
            {video && (<section className="lp-sec"><h2>Watch the promo</h2>{embed ? <div className="lp-video"><iframe src={embed} title="Promotional video" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /></div> : <a className="lp-btn lp-btn-ghost" href={video} target="_blank" rel="noopener noreferrer"><Play size={16} />Watch the promo video</a>}</section>)}
          </main>

          <aside className="lp-aside"><section className="lp-card" id="register">
            <h2>Register</h2>
            {reg.totalSeats > 0 && (<div className="lp-seatbar"><div className="row between small"><b>{live ? `${reg.seatsRemaining} seats remaining` : reg.reason === 'SoldOut' ? 'All seats taken' : 'Registration closed'}</b><span className="lp-muted">{reg.totalSeats - reg.seatsRemaining}/{reg.totalSeats}</span></div><div className="lp-bar"><i style={{ width: `${seatsPct}%` }} /></div></div>)}
            {registration}
          </section></aside>
        </div>

        <footer className="lp-foot"><div><b>{data.organizer.organizationName}</b><span className="lp-muted"> · Organized by {data.organizer.organizerName}</span></div><a href="/" className="lp-powered"><LogoMark size={20} animated={false} />Powered by ePlanner</a></footer>
      </div>
    </div>
  );
}
