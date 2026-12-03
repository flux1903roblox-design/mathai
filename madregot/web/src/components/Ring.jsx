// The rings (v7, Bevel): a thick, round-capped arc with a gradient stroke over a light track, the value big inside and
// its unit small and grey. A ring fills from empty when it first appears, over about a second with an ease-out, and
// later changes run from the old value to the new one; the number inside counts in step (tabular figures, so it does not
// jitter). Several rings in a row are staggered by `delay`. Under reduced motion both are simply there (the CSS
// transition is cut to nothing by tokens.css, and the count starts at its value). Nothing animates again on a
// re-render: the arc moves only when its value changes. The ring is a picture; what it says is the caller's label.
import { useEffect, useId, useRef, useState } from 'react';
import clsx from 'clsx';

/** The ring's fill, in ms: the CSS transition (bevel.css .ring-fill) and the count use the same. */
export const RING_MS = 1000;

const still = () => {
  try { return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

/**
 * A number that counts from where it was (0 the first time) to `value` over `ms`, after `delay`, easing out as the
 * ring does. Under reduced motion, or in a page that cannot animate, it is the value at once.
 */
export function useCount(value, { ms = RING_MS, delay = 0 } = {}) {
  const [shown, setShown] = useState(() => (still() || typeof requestAnimationFrame !== 'function' ? value : 0));
  const from = useRef(shown);
  useEffect(() => {
    if (still() || typeof requestAnimationFrame !== 'function') { setShown(value); from.current = value; return undefined; }
    const start = from.current;
    if (start === value) return undefined;
    let raf = 0; let t0 = 0;
    const tick = (t) => {
      if (!t0) t0 = t;
      const p = Math.min(1, Math.max(0, (t - t0 - delay) / ms));
      const eased = 1 - (1 - p) ** 3;
      const v = start + (value - start) * eased;
      from.current = v;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, ms, delay]);
  return shown;
}

/** A counted number, rounded, in tabular figures. */
export function Count({ value, delay = 0, className }) {
  const n = useCount(value, { delay });
  return <span className={clsx('num', className)}>{Math.round(n)}</span>;
}

/**
 * tone: 'day' (orange), 'good' (green), 'week' (blue-violet) or 'unit' (the unit's own colour, from .ch-*).
 * value / max: how full; size and stroke in px; delay in ms (a row of rings is staggered 100ms apart).
 * disc: the ring sits on a white disc with a soft shadow, as on the home screen.
 */
export default function Ring({ value, max = 100, size = 96, stroke = 10, tone = 'good', delay = 0, disc = false, className, children }) {
  const gid = useId().replace(/:/g, '');
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  // the arc starts empty and is set to its value on the next frame, so the CSS transition draws it in
  const [shown, setShown] = useState(() => (still() ? pct : 0));
  useEffect(() => {
    if (still() || typeof requestAnimationFrame !== 'function') { setShown(pct); return undefined; }
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => setShown(pct)));
    return () => cancelAnimationFrame(raf);
  }, [pct]);
  const sw = (stroke * 100) / size;
  const r = 50 - sw / 2;
  return (
    <span className={clsx('ring', `ring-${tone}`, disc && 'ring-disc', className)} style={{ '--ring-size': `${size}px`, '--ring-delay': `${delay}ms` }}>
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" className="ring-a" />
            <stop offset="1" className="ring-b" />
          </linearGradient>
        </defs>
        <circle className="ring-track" cx="50" cy="50" r={r} strokeWidth={sw} />
        <circle className="ring-fill" cx="50" cy="50" r={r} strokeWidth={sw} stroke={`url(#${gid})`} pathLength="100"
          strokeDasharray="100 100" strokeDashoffset={100 - shown} opacity={shown > 0 ? 1 : 0} />
      </svg>
      {children != null && <span className="ring-in">{children}</span>}
    </span>
  );
}
