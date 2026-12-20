import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, Ticket } from 'lucide-react';
import { Field, Button, FormError } from './ui.jsx';
import { validateAnswer } from '../lib/validate.js';
import { CLOSED_REASONS, fmtDateTime } from '../lib/format.js';

// Renders one dynamic form field. Used by the public form and the form-builder preview.
export function FieldInput({ f, value, onChange, error, disabled }) {
  const common = { disabled, 'aria-invalid': error ? true : undefined };
  const id = `f-${f.id}`;
  let control;
  switch (f.type) {
    case 'LongText': control = <textarea id={id} className="textarea" value={value || ''} onChange={(e) => onChange(e.target.value)} maxLength={f.maxLength || 5000} {...common} />; break;
    case 'Email': control = <input id={id} className="input" type="email" value={value || ''} onChange={(e) => onChange(e.target.value)} autoComplete="email" {...common} />; break;
    case 'Phone': control = <input id={id} className="input" type="tel" value={value || ''} onChange={(e) => onChange(e.target.value)} autoComplete="tel" {...common} />; break;
    case 'Number': control = <input id={id} className="input" type="number" inputMode="decimal" min={f.minValue ?? undefined} max={f.maxValue ?? undefined} value={value || ''} onChange={(e) => onChange(e.target.value)} {...common} />; break;
    case 'Date': control = <input id={id} className="input" type="date" value={value || ''} onChange={(e) => onChange(e.target.value)} {...common} />; break;
    case 'Dropdown': control = (<select id={id} className="select" value={value || ''} onChange={(e) => onChange(e.target.value)} {...common}><option value="">Select an option</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>); break;
    case 'Radio': control = (<div className="stack sm" role="radiogroup" aria-labelledby={id + '-l'}>{f.options.map((o) => (<label className="choice" key={o}><input type="radio" name={id} checked={value === o} onChange={() => onChange(o)} disabled={disabled} />{o}</label>))}</div>); break;
    case 'Checkbox': {
      const arr = Array.isArray(value) ? value : [];
      control = (<div className="stack sm" role="group" aria-labelledby={id + '-l'}>{f.options.map((o) => (<label className="choice" key={o}><input type="checkbox" checked={arr.includes(o)} disabled={disabled} onChange={(e) => onChange(e.target.checked ? [...arr, o] : arr.filter((x) => x !== o))} />{o}</label>))}</div>); break;
    }
    default: control = <input id={id} className="input" type="text" value={value || ''} onChange={(e) => onChange(e.target.value)} maxLength={f.maxLength || 500} {...common} />;
  }
  const grouped = ['Radio', 'Checkbox'].includes(f.type);
  return (
    <div className="field">
      {grouped ? <span className="label" id={id + '-l'}>{f.label}{f.isRequired && <span className="req">*</span>}</span> : <label htmlFor={id}>{f.label}{f.isRequired && <span className="req" aria-hidden="true">*</span>}</label>}
      {control}
      {f.helpText && !error && <div className="hint">{f.helpText}</div>}
      {error && <div className="error-text" role="alert"><AlertTriangle size={14} style={{ marginTop: 3, flex: 'none' }} />{error}</div>}
    </div>
  );
}

export function RegistrationStatusBanner({ reg, preview }) {
  if (reg.isOpen) return null;
  if (preview && reg.reason === 'NotPublished') return (<div className="alert info" role="status"><Lock size={17} /><div><b>Preview only.</b> Visitors can register as soon as you publish this event.</div></div>);
  return (<div className="alert warn" role="status"><Lock size={17} /><div><b>Registration is closed.</b> {CLOSED_REASONS[reg.reason] || ''}{reg.reason === 'NotStarted' && reg.startsAt ? ` Opens ${fmtDateTime(reg.startsAt)}.` : ''}</div></div>);
}

export default function RegistrationForm({ data, onSubmit, disabled, onRefresh }) {
  const fields = data.formFields; const reg = data.registration;
  const [ticket, setTicket] = useState(null); const [vals, setVals] = useState({}); const [errs, setErrs] = useState({}); const [busy, setBusy] = useState(false); const [formErr, setFormErr] = useState('');
  const locked = disabled || !reg.isOpen;
  const set = (id, v) => { setVals((s) => ({ ...s, [id]: v })); if (errs[id]) setErrs((e) => ({ ...e, [id]: '' })); };

  const submit = async (e) => {
    e.preventDefault(); if (locked) return; setFormErr('');
    const ne = {}; if (!ticket) ne.ticket = 'Choose a ticket category.';
    fields.forEach((f) => { const m = validateAnswer(f, vals[f.id]); if (m) ne[f.id] = m; });
    setErrs(ne);
    if (Object.keys(ne).length) { document.getElementById(ne.ticket ? 'ticket-group' : `f-${Object.keys(ne)[0]}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const answers = fields.map((f) => (f.type === 'Checkbox' ? { fieldId: f.id, values: vals[f.id] || [] } : { fieldId: f.id, value: (vals[f.id] ?? '').toString().trim() }));
    setBusy(true);
    try { await onSubmit({ ticketCategoryId: ticket, answers }); }
    catch (x) {
      const fe = {}; Object.entries(x.fieldErrors || {}).forEach(([k, m]) => { const mm = k.match(/^answers\[(\d+)\]$/); if (mm) fe[mm[1]] = m; else if (k === 'ticketCategoryId') fe.ticket = m; });
      setErrs(fe); setFormErr(Object.keys(fe).length ? 'Please fix the highlighted fields.' : x.message);
      if (x.status === 409) onRefresh?.();
    } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} noValidate className="reg-form stack lg" aria-label="Event registration">
      <RegistrationStatusBanner reg={reg} preview={disabled} />
      <fieldset className="stack sm" id="ticket-group" style={{ border: 0, padding: 0, margin: 0 }} disabled={locked}>
        <legend className="label" style={{ fontWeight: 700, padding: 0, marginBottom: 8 }}>Choose your ticket <span className="req">*</span></legend>
        <div className="stack sm">{data.tickets.map((t) => (
          <label className={`choice ticket-choice ${t.soldOut ? 'sold' : ''}`} key={t.id} style={t.soldOut ? { opacity: .55, cursor: 'not-allowed' } : undefined}>
            <input type="radio" name="ticket" disabled={t.soldOut || locked} checked={ticket === t.id} onChange={() => { setTicket(t.id); setErrs((x) => ({ ...x, ticket: '' })); }} />
            <span className="grow"><b>{t.name}</b>{t.description && <span className="hint" style={{ display: 'block' }}>{t.description}</span>}</span>
            <span className={`seat-pill ${t.soldOut ? 'out' : t.remaining <= 10 ? 'low' : ''}`}>{t.soldOut ? 'Sold out' : `${t.remaining} left`}</span>
          </label>))}</div>
        {errs.ticket && <div className="error-text" role="alert"><AlertTriangle size={14} style={{ marginTop: 3 }} />{errs.ticket}</div>}
      </fieldset>
      {fields.length > 0 && <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }} disabled={locked}>{fields.map((f) => <FieldInput key={f.id} f={f} value={vals[f.id]} onChange={(v) => set(f.id, v)} error={errs[f.id]} disabled={locked} />)}</fieldset>}
      <FormError>{formErr}</FormError>
      <Button type="submit" size="lg" block loading={busy} disabled={locked} icon={Ticket} className="lp-btn">{disabled ? 'Complete registration' : reg.isOpen ? 'Complete registration' : 'Registration closed'}</Button>
      {(reg.isOpen || disabled) && <p className="hint center"><CheckCircle2 size={13} style={{ verticalAlign: -2 }} /> Free. You will get a confirmation email and a QR ticket.</p>}
    </form>
  );
}
