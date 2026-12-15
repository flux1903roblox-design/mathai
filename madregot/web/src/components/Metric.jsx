// Metric cards (v7, Bevel's "Resting HR"): a small grey label with its line icon, a hairline, then a big number with a
// small grey unit, and an optional status in a domain colour (green good, orange the day, blue-violet the week). A card
// with `to` is a link and presses like a button. Loaded with the screens that show them (styles/lazy/metric.css).
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Count } from './Ring.jsx';
import '@/styles/lazy/metric.css';

/**
 * label: the name; icon: a lucide icon; value: a number (counted up as the card appears) or a short text ("—", a date);
 * unit: small and grey after it; status: a word in the tone's colour; tone: 'good' | 'day' | 'week' | 'ai' | 'unit'.
 */
export default function Metric({ label, icon: Icon, value, unit, status, tone = 'good', to, delay = 0, className }) {
  const body = (
    <>
      <span className="metric-label">{Icon && <Icon size={16} strokeWidth={1.9} aria-hidden="true" />}{label}</span>
      <span className="metric-value">
        <bdi dir="ltr" className="metric-num">{typeof value === 'number' ? <Count value={value} delay={delay} /> : value}</bdi>
        {unit && <span className="metric-unit">{unit}</span>}
        {status && <span className="metric-status">{status}</span>}
      </span>
    </>
  );
  const cls = clsx('metric', `tone-${tone}`, className);
  return to ? <Link to={to} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** Two metric cards side by side (one column on the narrowest phones). */
export function Metrics({ children, label }) {
  return <div className="metric-pair" role="group" aria-label={label}>{children}</div>;
}
