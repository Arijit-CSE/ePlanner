import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { CalendarDays, CheckCircle2, Clock, Download, MapPin, SearchX, Video, MailCheck } from 'lucide-react';
import { api, assetUrl } from '../lib/api.js';
import { useFetch, useTitle } from '../lib/hooks.js';
import { fmtDate, fmtDateTime, fmtTime } from '../lib/format.js';
import Logo from '../components/Logo.jsx';
import { Badge, Button, CopyButton, Empty, Skeleton } from '../components/ui.jsx';

const loadImage = (src) => new Promise((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = reject;
  image.src = src;
});

const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(blob);
});

const wrapText = (ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) => {
  const words = String(text || '').split(/\s+/);
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = test;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  lines.forEach((value, index) => ctx.fillText(value, x, y + index * lineHeight));
};

export default function Confirmation() {
  const { code } = useParams(); const fresh = useLocation().state?.fresh; useTitle('Registration confirmed');
  const { data: r, loading, error, reload } = useFetch(() => api.get(`/api/public/registrations/${encodeURIComponent(code)}`, { auth: false }), [code]);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const downloadTicket = async () => {
    if (!r) return;
    setDownloading(true);
    setDownloadError('');
    try {
      const qrResponse = await fetch(assetUrl(r.ticketQrUrl));
      if (!qrResponse.ok) throw new Error('Could not load the QR code.');
      const qrUrl = await blobToDataUrl(await qrResponse.blob());
      const qr = await loadImage(qrUrl);

      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 760;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Could not prepare the ticket image.');

      ctx.fillStyle = '#f6f8f4';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#dfe7e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(32, 32, 1016, 696, 28);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#eefbf2';
      ctx.beginPath();
      ctx.roundRect(68, 68, 150, 48, 24);
      ctx.fill();
      ctx.fillStyle = '#16803a';
      ctx.font = '700 22px sans-serif';
      ctx.fillText(r.status === 'Cancelled' ? 'Cancelled' : 'Confirmed', 92, 100);

      ctx.fillStyle = '#66766d';
      ctx.font = '700 22px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(r.ticketCategory, 1012, 100);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#10251a';
      ctx.font = '800 48px sans-serif';
      wrapText(ctx, r.eventName, 68, 176, 944, 56, 2);

      ctx.fillStyle = '#66766d';
      ctx.font = '500 26px sans-serif';
      ctx.fillText(`Calendar  ${fmtDate(r.date)}`, 68, 252);
      ctx.fillText(`Time  ${fmtTime(r.startTime)} - ${fmtTime(r.endTime)}`, 68, 292);
      ctx.fillText(`${r.isOnline ? 'Online event' : r.venue || 'Venue to be announced'}`, 68, 332);

      ctx.fillStyle = '#dfe7e1';
      ctx.setLineDash([10, 10]);
      ctx.beginPath();
      ctx.moveTo(68, 384);
      ctx.lineTo(1012, 384);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#66766d';
      ctx.font = '500 24px sans-serif';
      ctx.fillText('Attendee', 68, 438);
      ctx.fillStyle = '#10251a';
      ctx.font = '700 28px sans-serif';
      ctx.fillText(r.participantName, 68, 474);

      ctx.fillStyle = '#66766d';
      ctx.font = '500 24px sans-serif';
      ctx.fillText('Registration ID', 68, 526);
      ctx.fillStyle = '#10251a';
      ctx.font = '700 28px monospace';
      ctx.fillText(r.registrationId, 68, 562);

      ctx.fillStyle = '#66766d';
      ctx.font = '500 24px sans-serif';
      ctx.fillText('Registered', 68, 614);
      ctx.fillStyle = '#10251a';
      ctx.font = '700 28px sans-serif';
      ctx.fillText(fmtDateTime(r.registeredAt), 68, 650);

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#dfe7e1';
      ctx.beginPath();
      ctx.roundRect(774, 438, 238, 238, 18);
      ctx.fill();
      ctx.stroke();
      ctx.drawImage(qr, 794, 458, 198, 198);

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png', 1));
      if (!blob) throw new Error('Could not create the ticket image.');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ticket-${r.registrationId}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (x) {
      setDownloadError(x?.message || 'Could not download the ticket.');
    } finally {
      setDownloading(false);
    }
  };
  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)', '--stub-bg': 'var(--paper)' }}>
      <header style={{ padding: '16px clamp(16px, 4vw, 40px)' }}><Logo size={36} /></header>
      <main style={{ maxWidth: 560, margin: '0 auto', padding: '8px 16px 60px' }}>
        {loading ? (<div className="stack" aria-busy="true"><Skeleton w="60%" h={32} /><Skeleton h={420} r={18} /></div>)
          : error ? <div className="card"><Empty icon={SearchX} title={error.status === 404 ? 'Registration not found' : 'Could not load your registration'} text={error.status === 404 ? 'Check the registration ID in your email and try again.' : error.message} action={error.status === 404 ? <Button to="/">Go to ePlanner</Button> : <Button onClick={() => reload()}>Try again</Button>} /></div>
          : (
            <div className="stack lg">
              <div className="center stack sm" style={{ alignItems: 'center' }}>
                <div style={{ width: 60, height: 60, borderRadius: 20, background: 'var(--mint)', display: 'grid', placeItems: 'center' }}><CheckCircle2 size={32} /></div>
                <h1>{r.status === 'Cancelled' ? 'Registration cancelled' : fresh ? "You're registered!" : 'Your registration'}</h1>
                {r.status !== 'Cancelled' && <p className="muted" style={{ maxWidth: '44ch' }}><MailCheck size={15} style={{ verticalAlign: -2 }} /> A confirmation email is on its way to <b>{r.email}</b>.</p>}
              </div>
              <article className="stub" style={{ '--cut': '58%' }}>
                <div style={{ padding: '24px 26px 30px' }} className="stack sm">
                  <div className="row between"><Badge tone={r.status === 'Cancelled' ? 'red' : 'green'}>{r.status}</Badge><span className="small muted">{r.ticketCategory}</span></div>
                  <h2 style={{ fontSize: '1.7rem' }}>{r.eventName}</h2>
                  <div className="stack sm muted" style={{ gap: 6, marginTop: 4 }}>
                    <span className="row" style={{ gap: 9 }}><CalendarDays size={16} />{fmtDate(r.date)}</span>
                    <span className="row" style={{ gap: 9 }}><Clock size={16} />{fmtTime(r.startTime)} - {fmtTime(r.endTime)}</span>
                    <span className="row" style={{ gap: 9, alignItems: 'flex-start' }}>{r.isOnline ? <Video size={16} style={{ marginTop: 3 }} /> : <MapPin size={16} style={{ marginTop: 3 }} />}{r.isOnline ? (r.onlineLink ? <a href={r.onlineLink} target="_blank" rel="noopener noreferrer">Join online</a> : 'Online event') : r.venue}</span>
                  </div>
                </div>
                <div className="stub-cut" />
                <div style={{ padding: '26px', display: 'grid', gridTemplateColumns: 'minmax(0,1fr) auto', gap: 18, alignItems: 'center' }}>
                  <dl className="stack sm" style={{ margin: 0 }}>
                    <div><dt className="small muted">Attendee</dt><dd style={{ margin: 0, fontWeight: 700 }}>{r.participantName}</dd></div>
                    <div><dt className="small muted">Registration ID</dt><dd style={{ margin: 0, fontFamily: 'ui-monospace, monospace', fontWeight: 700, fontSize: '1.08rem', overflowWrap: 'anywhere' }}>{r.registrationId}</dd></div>
                    <div><dt className="small muted">Registered</dt><dd style={{ margin: 0 }}>{fmtDateTime(r.registeredAt)}</dd></div>
                  </dl>
                  {r.status !== 'Cancelled' && <img src={assetUrl(r.ticketQrUrl)} alt={`QR ticket for ${r.registrationId}`} width={128} height={128} style={{ borderRadius: 10, border: '1px solid var(--line)', background: '#fff' }} />}
                </div>
              </article>
              <div className="row wrap" style={{ justifyContent: 'center' }}>
                {r.status !== 'Cancelled' && <Button variant="primary" onClick={downloadTicket} loading={downloading} icon={Download}>Download ticket</Button>}
                <CopyButton text={r.registrationId} label="Copy ID" size="md" />
                <Button variant="secondary" to={`/event/${r.eventSlug}`}>Back to event</Button>
              </div>
              {downloadError && <p className="error-text center" role="alert">{downloadError}</p>}
              <p className="muted small center">Keep your registration ID. You will need to show this ticket at the event.</p>
            </div>)}
      </main>
    </div>
  );
}
