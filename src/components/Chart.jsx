import { fmtDay } from '../lib/format.js';

// Registrations-over-time: bars per day with a cumulative line. Pure SVG, no dependency.
export default function RegChart({ data }) {
  if (!data?.length) return null;
  const W = 640, H = 220, P = { l: 34, r: 14, t: 14, b: 30 };
  const total = data.reduce((a, d) => a + d.count, 0); const niceMax = Math.max(4, Math.ceil(total / 4) * 4); // bars and running total share one axis
  const iw = W - P.l - P.r, ih = H - P.t - P.b; const bw = Math.min(46, iw / data.length - 6);
  const x = (i) => P.l + (iw / data.length) * (i + 0.5); const y = (v) => P.t + ih - (v / niceMax) * ih;
  let run = 0;
  const cum = data.map((d, i) => { run += d.count; return [x(i), y(run)]; });
  const every = Math.ceil(data.length / 8);
  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Registrations per day, ${total} total`}>
      {[0, 1, 2, 3, 4].map((t) => { const v = (niceMax / 4) * t; return (<g key={t}><line x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke="#dbe7de" strokeDasharray={t ? '3 4' : ''} /><text x={P.l - 8} y={y(v) + 4} textAnchor="end">{Math.round(v)}</text></g>); })}
      {data.map((d, i) => (<g key={d.date}><rect x={x(i) - bw / 2} y={y(d.count)} width={bw} height={Math.max(2, P.t + ih - y(d.count))} rx="5" fill="#5ff28b"><title>{`${fmtDay(d.date)}: ${d.count}`}</title></rect>
        {i % every === 0 && <text x={x(i)} y={H - 9} textAnchor="middle">{fmtDay(d.date)}</text>}</g>))}
      <polyline points={cum.map((p) => p.join(',')).join(' ')} fill="none" stroke="#0e2515" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      {cum.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="3.2" fill="#8bf9f2" stroke="#0e2515" strokeWidth="1.5" />)}
    </svg>
  );
}
