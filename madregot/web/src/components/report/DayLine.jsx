// "דקות בכל יום" (v7, Bevel's progress chart): the week's minutes on learning screens a day, as a smooth line over a soft
// band. Time runs left to right as a chart's does (Sunday on the left; the letters under it say so), and the line
// draws from the left as the card comes into view (lib/useAppear.js), the band and today's dot following it
// (report.css; at once under reduced motion). The minutes are in a visually hidden table for a screen reader; the drawing is hidden from it. Days still
// ahead have no point. A week with no minutes at all draws nothing.
import { useId } from 'react';
import { dm } from '@/lib/share.js';
import { useAppear } from '@/lib/useAppear.js';

const LETTERS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const W = 320; const H = 112; const TOP = 14; const BASE = H - 8; const PAD = 14;
const r1 = (n) => Math.round(n * 10) / 10;

/** A smooth path through the points (Catmull-Rom as cubic Béziers), never dipping under the base line or over the top. */
export function smooth(pts) {
  const clamp = (v) => Math.min(BASE, Math.max(TOP - 6, v));
  return pts.map((p, i) => {
    if (i === 0) return `M${r1(p[0])},${r1(p[1])}`;
    const p0 = pts[i - 2] || pts[i - 1]; const p1 = pts[i - 1]; const p3 = pts[i + 1] || p;
    const c1 = [p1[0] + (p[0] - p0[0]) / 6, clamp(p1[1] + (p[1] - p0[1]) / 6)];
    const c2 = [p[0] - (p3[0] - p1[0]) / 6, clamp(p[1] - (p3[1] - p1[1]) / 6)];
    return `C${r1(c1[0])},${r1(c1[1])} ${r1(c2[0])},${r1(c2[1])} ${r1(p[0])},${r1(p[1])}`;
  }).join('');
}

export default function DayLine({ week, title }) {
  const gid = useId().replace(/:/g, '');
  const [ref, seen] = useAppear();
  const ms = week.days.map((d) => (d.future ? null : d.m || 0));
  const max = Math.max(10, ...ms.filter((v) => v != null));
  if (!ms.some((v) => v > 0)) return null;
  const x = (i) => PAD + (i * (W - 2 * PAD)) / 6;
  const y = (v) => TOP + (BASE - TOP) * (1 - v / max);
  const pts = ms.map((v, i) => (v == null ? null : [x(i), y(v)])).filter(Boolean);
  const line = smooth(pts);
  const last = pts[pts.length - 1];
  const band = `${line}L${r1(last[0])},${BASE}L${r1(pts[0][0])},${BASE}Z`;
  return (
    <figure className="day-line" ref={ref} data-in={seen ? '' : undefined}>
      <svg viewBox={`0 0 ${W} ${H + 18}`} aria-hidden="true" focusable="false" dir="ltr">
        <defs>
          <linearGradient id={`${gid}s`} x1="0" x2="1" y1="0" y2="0"><stop offset="0" style={{ stopColor: 'var(--ring-good-a)' }} /><stop offset="1" style={{ stopColor: 'var(--ring-good-b)' }} /></linearGradient>
          <linearGradient id={`${gid}b`} x1="0" x2="0" y1="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--ring-good-b)', stopOpacity: 0.28 }} /><stop offset="1" style={{ stopColor: 'var(--ring-good-b)', stopOpacity: 0 }} /></linearGradient>
        </defs>
        <line className="day-line-base" x1={PAD} x2={W - PAD} y1={BASE} y2={BASE} />
        <text className="day-line-max" x={PAD} y={TOP - 4}>{`${max} דק׳`}</text>
        <path className="day-line-band" d={band} fill={`url(#${gid}b)`} />
        <path className="day-line-path" d={line} stroke={`url(#${gid}s)`} pathLength="1" />
        <circle className="day-line-dot" cx={r1(last[0])} cy={r1(last[1])} r="5" />
        {LETTERS.map((l, i) => <text key={l} className="day-line-day" x={r1(x(i))} y={H + 12} textAnchor="middle">{l}</text>)}
      </svg>
      <table className="visually-hidden">
        <caption>{title}</caption>
        <thead><tr><th scope="col">יום</th><th scope="col">דקות</th></tr></thead>
        <tbody>{week.days.map((d, i) => <tr key={d.d}><th scope="row">{`${DAY_NAMES[i]} ${dm(d.d)}`}</th><td>{d.future ? 'עוד לא הגיע' : d.m || 0}</td></tr>)}</tbody>
      </table>
    </figure>
  );
}
