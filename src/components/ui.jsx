import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Check, CheckCircle2, ChevronLeft, ChevronRight, CloudUpload, Copy, Inbox, Loader2, Pencil, RefreshCw, Trash2, X } from 'lucide-react';
import { assetUrl } from '../lib/api.js';
import { STATUS } from '../lib/format.js';

/* ---------- Button ---------- */
export function Button({ variant = 'primary', size, loading, to, icon: Icon, children, className = '', block, ...p }) {
  const cls = `btn btn-${variant} ${size ? 'btn-' + size : ''} ${block ? 'btn-block' : ''} ${loading ? 'is-loading' : ''} ${className}`;
  const content = (<>{loading ? <Loader2 size={16} className="spin" /> : Icon ? <Icon size={size === 'sm' ? 15 : 17} /> : null}{children}</>);
  if (to) return <Link to={to} className={cls} {...p}>{content}</Link>;
  return <button type="button" className={cls} disabled={loading || p.disabled} {...p}>{content}</button>;
}
export const IconButton = ({ icon: Icon, label, variant = 'ghost', size = 'sm', ...p }) => (
  <Button variant={variant} size={size} className="btn-icon" aria-label={label} title={label} {...p}><Icon size={16} /></Button>
);

/* ---------- Form fields ---------- */
export function Field({ label, error, hint, required, children, id, className = '' }) {
  const auto = useId(); const fid = id || auto;
  const child = typeof children === 'function' ? children({ id: fid, 'aria-invalid': error ? true : undefined, 'aria-describedby': error ? fid + '-e' : undefined }) : children;
  return (
    <div className={`field ${className}`}>
      {label && <label htmlFor={fid}>{label}{required && <span className="req" aria-hidden="true">*</span>}</label>}
      {child}
      {hint && !error && <div className="hint">{hint}</div>}
      {error && <div className="error-text" id={fid + '-e'} role="alert"><AlertCircle size={14} style={{ marginTop: 3, flex: 'none' }} />{error}</div>}
    </div>
  );
}
export const Input = ({ label, error, hint, required, className = '', fieldClass, ...p }) => (
  <Field label={label} error={error} hint={hint} required={required} className={fieldClass}>{(a) => <input className={`input ${className}`} {...a} {...p} />}</Field>
);
export const Textarea = ({ label, error, hint, required, className = '', fieldClass, ...p }) => (
  <Field label={label} error={error} hint={hint} required={required} className={fieldClass}>{(a) => <textarea className={`textarea ${className}`} {...a} {...p} />}</Field>
);
export const Select = ({ label, error, hint, required, children, fieldClass, ...p }) => (
  <Field label={label} error={error} hint={hint} required={required} className={fieldClass}>{(a) => <select className="select" {...a} {...p}>{children}</select>}</Field>
);
export const Switch = ({ checked, onChange, label, disabled }) => (
  <label className="switch"><input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /><span className="track" />{label}</label>
);

/* ---------- Badge ---------- */
export const Badge = ({ tone = 'neutral', children, icon: Icon }) => <span className={`badge ${tone}`}>{Icon && <Icon size={12} />}{children}</span>;
export function StatusBadge({ event }) {
  if (event.isTakenDown) return <Badge tone="red">Taken down</Badge>;
  const s = STATUS[event.status] || STATUS.Draft;
  return (<span className="row" style={{ gap: 6 }}><Badge tone={s.tone}>{s.label}</Badge>{event.registrationsClosed && event.status !== 'Cancelled' && <Badge tone="amber">Registrations closed</Badge>}</span>);
}

/* ---------- Skeleton ---------- */
export const Skeleton = ({ w = '100%', h = 14, r, dark, style, className = '' }) => (
  <span className={`sk ${dark ? 'dark' : ''} ${className}`} style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />
);
export const SkeletonRows = ({ rows = 4, avatar }) => (
  <div className="list" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <div className="list-item" key={i}>
        {avatar && <Skeleton w={38} h={38} r="50%" />}
        <div className="grow stack sm"><Skeleton w={`${55 + ((i * 13) % 30)}%`} h={14} /><Skeleton w="35%" h={11} /></div>
        <Skeleton w={60} h={22} r={99} />
      </div>
    ))}
  </div>
);
export const SkeletonStats = ({ n = 3 }) => (
  <div className={`grid c${n}`} aria-busy="true">{Array.from({ length: n }).map((_, i) => (<div className="card stat" key={i}><Skeleton w="45%" h={13} /><Skeleton w="30%" h={34} style={{ marginTop: 14 }} /></div>))}</div>
);
export const SkeletonTable = ({ rows = 6, cols = 5 }) => (
  <div className="table-wrap" aria-busy="true"><table className="table"><tbody>{Array.from({ length: rows }).map((_, r) => (
    <tr key={r}>{Array.from({ length: cols }).map((__, c) => (<td key={c} className={c > 2 ? 'hide-sm' : ''}><Skeleton w={`${50 + ((r + c * 7) % 40)}%`} h={13} /></td>))}</tr>))}</tbody></table></div>
);

/* ---------- Empty / error ---------- */
export const Empty = ({ icon: Icon = Inbox, title, text, action }) => (
  <div className="empty"><div className="ico"><Icon size={26} /></div><h3>{title}</h3>{text && <p>{text}</p>}{action}</div>
);
export const ErrorState = ({ error, onRetry, title = 'We could not load this' }) => (
  <div className="empty err"><div className="ico"><AlertCircle size={26} /></div><h3>{title}</h3><p>{error?.message || 'Something went wrong.'}</p>{onRetry && <Button variant="secondary" icon={RefreshCw} onClick={() => onRetry()}>Try again</Button>}</div>
);
export const FormError = ({ children }) => children ? <div className="alert" role="alert"><AlertCircle size={17} /><div>{children}</div></div> : null;

/* ---------- Modal ---------- */
export function Modal({ title, children, footer, onClose, wide, drawer, desc }) {
  const ref = useRef(null);
  useEffect(() => {
    const prev = document.activeElement; const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden';
    ref.current?.querySelector('input,select,textarea,button:not([data-close])')?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; prev?.focus?.(); };
  }, [onClose]);
  return (
    <div className={`overlay ${drawer ? 'right' : ''}`} onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal ${wide ? 'wide' : ''} ${drawer ? 'drawer' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <div className="modal-head"><div><h3>{title}</h3>{desc && <p className="muted small" style={{ marginTop: 4 }}>{desc}</p>}</div><IconButton icon={X} label="Close" onClick={onClose} data-close /></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- Confirm dialog (promise based) ---------- */
const ConfirmCtx = createContext(null);
export const useConfirm = () => useContext(ConfirmCtx);
export function ConfirmProvider({ children }) {
  const [st, setSt] = useState(null); const [busy, setBusy] = useState(false);
  const confirm = useCallback((o) => new Promise((res) => setSt({ ...o, res })), []);
  const close = (v) => { st.res(v); setSt(null); setBusy(false); };
  return (
    <ConfirmCtx.Provider value={confirm}>
      {children}
      {st && (
        <Modal title={st.title} onClose={() => close(false)} footer={<>
          <Button variant="secondary" onClick={() => close(false)}>{st.cancelText || 'Keep it'}</Button>
          <Button variant={st.danger ? 'danger' : 'dark'} loading={busy} onClick={() => close(true)}>{st.confirmText || 'Confirm'}</Button></>}>
          <p className="muted">{st.message}</p>
        </Modal>
      )}
    </ConfirmCtx.Provider>
  );
}

/* ---------- Toasts ---------- */
const ToastCtx = createContext(null);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const remove = (id) => setItems((l) => l.filter((t) => t.id !== id));
  const push = useCallback((message, type = 'success') => {
    const id = Math.random().toString(36).slice(2);
    setItems((l) => [...l.slice(-3), { id, message, type }]); setTimeout(() => remove(id), type === 'error' ? 6500 : 3800);
  }, []);
  const api = useRef({ success: (m) => push(m), error: (m) => push(m, 'error') }).current;
  api.success = (m) => push(m); api.error = (m) => push(m, 'error');
  return (
    <ToastCtx.Provider value={api}>{children}
      <div className="toasts" aria-live="polite">{items.map((t) => (
        <div key={t.id} className={`toast ${t.type}`} role="status">{t.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} />}<span>{t.message}</span><button aria-label="Dismiss" onClick={() => remove(t.id)}><X size={16} /></button></div>))}</div>
    </ToastCtx.Provider>
  );
}

/* ---------- Copy ---------- */
export function CopyButton({ text, label = 'Copy link', size = 'sm' }) {
  const [ok, setOk] = useState(false); const toast = useToast();
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); } catch {
      const t = Object.assign(document.createElement('textarea'), { value: text }); document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch { toast.error('Copy failed'); } t.remove();
    }
    setOk(true); setTimeout(() => setOk(false), 1600);
  };
  return <Button variant="secondary" size={size} icon={ok ? Check : Copy} onClick={copy}>{ok ? 'Copied' : label}</Button>;
}
export const CopyBox = ({ text }) => (<div className="copy-box"><code title={text}>{text}</code><CopyButton text={text} /></div>);

/* ---------- Image upload ---------- */
export const MAX_IMG = 5 * 1024 * 1024;
export function checkImage(file) {
  if (!/\.(jpe?g|png|gif|webp)$/i.test(file.name)) return 'Only JPG, PNG, GIF or WEBP images are allowed.';
  if (file.size > MAX_IMG) return 'Image must be 5 MB or smaller.';
  return '';
}
// Controlled-by-parent uploader: `onFile(file)` should return a promise; `value` is the current image URL.
export function ImageUpload({ value, onFile, onRemove, label, hint, height = 140, round, floatingActions, error, compact }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [drag, setDrag] = useState(false); const [local, setLocal] = useState(''); const inp = useRef(null); const id = useId();
  const pick = async (file) => {
    if (!file) return; const bad = checkImage(file); if (bad) return setErr(bad);
    setErr(''); setBusy(true); setLocal(URL.createObjectURL(file));
    try { await onFile(file); } catch (e) { setErr(e.fieldErrors?.file || e.fieldErrors?.logo || e.message); } finally { setBusy(false); setLocal(''); if (inp.current) inp.current.value = ''; }
  };
  const src = local || assetUrl(value);
  return (
    <Field label={label} hint={hint} error={err || error}>
      {() => (
        <div className={`dropzone ${drag ? 'drag' : ''} ${floatingActions ? 'has-floating-actions' : ''}`} style={{ height, borderRadius: round ? '50%' : undefined, width: round ? height : undefined }}
          onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}>
          {src ? <img src={src} alt="" /> : (
            <label htmlFor={id} className="dropzone-upload" style={{ cursor: 'pointer' }}>
              <CloudUpload size={round ? 32 : 26} strokeWidth={1.8} />
              {!compact && <span className="small">{round ? 'Upload logo' : 'Drop an image or'}{!round && <> <u>browse</u></>}</span>}
            </label>
          )}
          {busy && <div style={{ position: 'absolute', inset: 0, background: 'rgba(255,255,255,.7)', display: 'grid', placeItems: 'center' }}><Loader2 className="spin" /></div>}
          {src && !busy && (
            <div className={`over ${round ? 'round' : ''} ${floatingActions ? 'floating' : ''}`}>
              <label htmlFor={id} className={round || floatingActions ? 'logo-edit-btn' : 'btn btn-secondary btn-sm'} style={{ cursor: 'pointer' }} title={round || floatingActions ? 'Change image' : undefined} aria-label={round || floatingActions ? 'Change image' : undefined}>
                {round || floatingActions ? <Pencil size={16} /> : 'Change'}
              </label>
              {onRemove && <IconButton icon={Trash2} label="Remove image" variant="secondary" onClick={onRemove} />}
            </div>
          )}
          <input id={id} ref={inp} type="file" accept=".jpg,.jpeg,.png,.gif,.webp,image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </div>)}
    </Field>
  );
}

/* ---------- Pagination ---------- */
export function Pagination({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize)); if (total <= pageSize) return null;
  const from = (page - 1) * pageSize + 1, to = Math.min(total, page * pageSize);
  return (
    <div className="pager"><span className="muted small">Showing {from}-{to} of {total}</span>
      <div className="row" style={{ gap: 6 }}><Button size="sm" variant="secondary" icon={ChevronLeft} disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</Button>
        <span className="small muted">Page {page} of {pages}</span><Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next<ChevronRight size={15} /></Button></div></div>
  );
}

export const PageHead = ({ title, sub, children }) => (<div className="page-head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{children && <div className="row wrap">{children}</div>}</div>);
export const Crumb = ({ to, children }) => <Link to={to} className="crumb"><ChevronLeft size={16} />{children}</Link>;
