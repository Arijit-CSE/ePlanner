import { useEffect, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Globe, MapPin, Search } from 'lucide-react';
import { Input, Select, Switch, Textarea, Field } from './ui.jsx';
import { CATEGORIES, publicLink, slugify, toApiTime, toInputTime, todayStr } from '../lib/format.js';

export const emptyEvent = (org) => ({ name: '', description: '', category: '', date: '', startTime: '', endTime: '', venue: '', isOnline: false, onlineLink: '', organizerName: org?.name || '', contactEmail: org?.email || '', contactPhone: org?.phone || '', videoUrl: '', slug: '', slugTouched: false });
export const fromEvent = (e) => ({ name: e.name, description: e.description || '', category: e.category, date: e.date, startTime: toInputTime(e.startTime), endTime: toInputTime(e.endTime), venue: e.venue || '', isOnline: e.isOnline, onlineLink: e.onlineLink || '', organizerName: e.organizerName, contactEmail: e.contactEmail, contactPhone: e.contactPhone || '', videoUrl: e.videoUrl || '', slug: e.slug, slugTouched: true });
const nn = (s) => (s && s.trim() ? s.trim() : null);
export const toInput = (v, { withSlug = true } = {}) => ({
  name: v.name.trim(), description: nn(v.description), category: v.category.trim(), date: v.date, startTime: toApiTime(v.startTime), endTime: toApiTime(v.endTime),
  venue: nn(v.venue), isOnline: v.isOnline, onlineLink: v.isOnline ? nn(v.onlineLink) : null, organizerName: v.organizerName.trim(), contactEmail: v.contactEmail.trim(),
  contactPhone: nn(v.contactPhone), videoUrl: nn(v.videoUrl), slug: withSlug ? nn(v.slug) : undefined,
});

export function TimeSelect({ label, value, onChange, error, required, disabled = false }) {
  const match = /^(\d{2}):(\d{2})/.exec(value || '');
  const hour = match ? match[1] : '';
  const minute = match ? match[2] : '';
  const update = (nextHour, nextMinute) => {
    if (!nextHour) return onChange('');
    onChange(`${nextHour}:${nextMinute || '00'}`);
  };

  return (
    <Field label={label} required={required} error={error}>
      {(a) => (
        <div className="time-select">
          <select id={a.id} className="select" aria-label={`${label} hour`} aria-invalid={error ? true : undefined} aria-describedby={a['aria-describedby']} value={hour} disabled={disabled} onChange={(e) => update(e.target.value, minute)}>
            <option value="">Hour</option>
            {Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map((h) => <option key={h} value={h}>{h}</option>)}
          </select>
          <span aria-hidden="true">:</span>
          <select className="select" aria-label={`${label} minute`} aria-invalid={error ? true : undefined} aria-describedby={a['aria-describedby']} value={minute} disabled={disabled} onChange={(e) => update(hour, e.target.value)}>
            <option value="">Minute</option>
            {Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0')).map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>
      )}
    </Field>
  );
}

function CategorySelect({ value, onChange, error, id }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || '');
  const root = useRef(null);
  const options = CATEGORIES.filter((category) => category.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  const selectCategory = (category) => {
    setQuery(category);
    onChange(category);
    setOpen(false);
  };

  return (
    <div className="category-select" ref={root}>
      <div className="category-input-wrap">
        <Search size={17} className="category-search-icon" />
        <input
          id={id}
          className="input category-input"
          role="combobox"
          aria-expanded={open}
          aria-controls={`${id}-options`}
          aria-autocomplete="list"
          aria-invalid={error ? true : undefined}
          placeholder="Search category"
          value={query}
          maxLength={80}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            onChange(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false);
            if (event.key === 'Enter' && options.length) {
              event.preventDefault();
              selectCategory(options[0]);
            }
          }}
        />
        <button type="button" className="category-toggle" aria-label={open ? 'Close category list' : 'Open category list'} onClick={() => setOpen((current) => !current)}>
          <ChevronDown size={17} />
        </button>
      </div>
      {open && (
        <div className="category-menu" id={`${id}-options`} role="listbox">
          {options.length ? options.map((category) => (
            <button type="button" role="option" aria-selected={value === category} key={category} className={`category-option ${value === category ? 'selected' : ''}`} onClick={() => selectCategory(category)}>
              {category}
            </button>
          )) : (
            <div className="category-empty">Press Enter to use "{query.trim()}"</div>
          )}
        </div>
      )}
    </div>
  );
}

export function DateSelect({ value, onChange, error, min, id }) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => value ? new Date(`${value}T12:00:00`) : new Date());
  const root = useRef(null);

  useEffect(() => {
    if (value) setMonth(new Date(`${value}T12:00:00`));
  }, [value]);

  useEffect(() => {
    const closeOnOutsideClick = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    return () => document.removeEventListener('mousedown', closeOnOutsideClick);
  }, []);

  const toDateValue = (date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - first.getDay());
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    return date;
  });
  const monthLabel = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const displayValue = value
    ? new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : 'Select event date';
  const moveMonth = (amount) => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));

  return (
    <div className="date-select" ref={root}>
      <button
        type="button"
        id={id}
        className={`date-select-trigger ${error ? 'invalid' : ''}`}
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((current) => !current)}
      >
        <span className={value ? '' : 'muted'}>{displayValue}</span>
        <CalendarDays size={17} />
      </button>
      {open && (
        <div className="date-calendar" role="dialog" aria-label="Choose event date">
          <div className="date-calendar-head">
            <button type="button" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button>
            <strong>{monthLabel}</strong>
            <button type="button" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={18} /></button>
          </div>
          <div className="date-weekdays" aria-hidden="true">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day}>{day.slice(0, 2)}</span>)}
          </div>
          <div className="date-grid">
            {days.map((date) => {
              const dateValue = toDateValue(date);
              const outside = date.getMonth() !== month.getMonth();
              const disabled = min && dateValue < min;
              const selected = value === dateValue;
              const isToday = toDateValue(date) === toDateValue(today);
              return (
                <button
                  type="button"
                  key={dateValue}
                  className={`${outside ? 'outside' : ''} ${selected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
                  disabled={disabled}
                  aria-label={date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                  onClick={() => { onChange(dateValue); setOpen(false); }}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
          <div className="date-calendar-foot">
            <button type="button" onClick={() => { onChange(''); setOpen(false); }}>Clear</button>
            <button type="button" onClick={() => {
              onChange(toDateValue(today));
              setMonth(today);
              setOpen(false);
            }}>Today</button>
          </div>
        </div>
      )}
    </div>
  );
}

// part: 'basics' | 'organizer' | 'all'
export default function EventForm({ values: v, setValues, errors = {}, part = 'all', slugLocked, isCreate }) {
  const set = (k) => (e) => { const val = e.target.value; setValues((s) => { const n = { ...s, [k]: val }; if (k === 'name' && !s.slugTouched && isCreate) n.slug = slugify(val); return n; }); };
  const showB = part !== 'organizer', showO = part !== 'basics';
  return (
    <div className="stack lg">
      {showB && (<>
        <Input label="Event name" required value={v.name} onChange={set('name')} error={errors.name} placeholder="TechFest 2027" maxLength={200} />
        <div className="grid c2">
          <Field label="Category" required error={errors.category} hint="Search or type a custom category.">{(a) => (
            <CategorySelect id={a.id} value={v.category} onChange={(category) => setValues((s) => ({ ...s, category }))} error={errors.category} />
          )}</Field>
          <Field label="Event date" required error={errors.date}>{(a) => (
            <DateSelect
              id={a.id}
              value={v.date}
              min={isCreate ? todayStr() : undefined}
              error={errors.date}
              onChange={(date) => setValues((s) => ({ ...s, date }))}
            />
          )}</Field>
        </div>
        <div className="grid c2">
          <TimeSelect label="Start time" required value={v.startTime} onChange={(value) => setValues((s) => ({ ...s, startTime: value }))} error={errors.startTime} />
          <TimeSelect label="End time" required value={v.endTime} onChange={(value) => setValues((s) => ({ ...s, endTime: value }))} error={errors.endTime} />
        </div>
        <div className="field"><span className="label" style={{ fontWeight: 650, fontSize: '.9rem' }}>Event type</span>
          <div className="seg" role="group" aria-label="Event type" style={{ alignSelf: 'flex-start' }}>
            <button type="button" aria-pressed={!v.isOnline} onClick={() => setValues((s) => ({ ...s, isOnline: false }))}><MapPin size={15} />Offline</button>
            <button type="button" aria-pressed={v.isOnline} onClick={() => setValues((s) => ({ ...s, isOnline: true }))}><Globe size={15} />Online</button></div></div>
        {v.isOnline ? <Input label="Meeting link" type="url" value={v.onlineLink} onChange={set('onlineLink')} error={errors.onlineLink} placeholder="https://meet.example.com/abc" hint="Shared with participants on their confirmation page." />
          : <Input label="Venue / location" required value={v.venue} onChange={set('venue')} error={errors.venue} placeholder="Bengaluru International Centre, Domlur" maxLength={300} />}
        <Textarea label="Description" value={v.description} onChange={set('description')} error={errors.description} hint="Shown in the About section of your page. You can refine it in the page builder." maxLength={5000} />
        <div className="stack sm">
          <Input label="Public link" value={v.slug} disabled={slugLocked} onChange={(e) => setValues((s) => ({ ...s, slug: e.target.value.toLowerCase(), slugTouched: true }))} error={errors.slug}
            hint={slugLocked ? 'The link is locked once an event has been published.' : 'Lower-case letters, digits and hyphens. Leave blank to generate from the name.'} placeholder="techfest-2027" />
          <div className="small muted" style={{ overflowWrap: 'anywhere' }}>Your page will live at <b style={{ color: 'var(--forest)' }}>{publicLink(v.slug || slugify(v.name) || 'your-event')}</b></div>
        </div>
      </>)}
      {showO && (<>
        <Input label="Organizer name" required value={v.organizerName} onChange={set('organizerName')} error={errors.organizerName} maxLength={150} />
        <div className="grid c2"><Input label="Contact email" required type="email" value={v.contactEmail} onChange={set('contactEmail')} error={errors.contactEmail} /><Input label="Contact phone" type="tel" value={v.contactPhone} onChange={set('contactPhone')} error={errors.contactPhone} placeholder="Optional" /></div>
        <Input label="Promotional video link" type="url" value={v.videoUrl} onChange={set('videoUrl')} error={errors.videoUrl} placeholder="https://youtube.com/watch?v=..." hint="Optional. YouTube and Vimeo links are embedded on your page." />
      </>)}
    </div>
  );
}
