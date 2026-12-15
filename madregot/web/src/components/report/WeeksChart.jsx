// "8 שבועות אחרונים" (PARENTS-5): a device's minutes on learning screens in each of the last 8 weeks. v7 (Bevel): this
// week's minutes big over its practice days in words, then a column a week, time running left to right as a chart's
// does (the oldest week on the left, this week on the right and in the good colour), each with its minutes over it
// and its date and practice days under it. The columns rise one after another from the left as the chart comes into
// view (lib/useAppear.js)
// (reports.css), at once under reduced motion. The same numbers are in a visually hidden table (שבוע · דקות · ימי
// תרגול) for a screen reader; the columns are hidden from it. No accuracy line: parents see practice and mastery, never
// a percentage right.
import { weekStart, weekFrom, he } from '@/learn/report.ts';
import { dm } from '@/lib/share.js';
import { useAppear } from '@/lib/useAppear.js';

export const WEEKS = 8;
const shift = (day, n) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d) + n * 864e5).toISOString().slice(0, 10); };

/** The last `n` weeks up to the week of `today`, newest first: [{ start, end, minutes, days }]. */
export function weeksOf(rows, today, n = WEEKS) {
  const first = weekStart(today);
  return Array.from({ length: n }, (_, i) => {
    const start = shift(first, -7 * i);
    const w = weekFrom(rows, start, today);
    return { start, end: w.end, minutes: w.minutes, days: w.activeDays };
  });
}

export default function WeeksChart({ rows, today, id, level = 3 }) {
  const Title = `h${Math.min(6, Math.max(2, level))}`;
  const weeks = weeksOf(rows, today);
  const max = Math.max(60, ...weeks.map((w) => w.minutes));
  const now = weeks[0];
  const [ref, seen] = useAppear();
  return (
    <section className="weeks-chart" aria-labelledby={id} ref={ref} data-in={seen ? '' : undefined}>
      <Title id={id} className="report-sec-title">8 שבועות אחרונים</Title>
      <p className="report-sub">דקות על מסכי הלמידה בכל שבוע, וכמה ימים היה בו תרגול.</p>
      <p className="weeks-now" aria-hidden="true"><b className="weeks-big">{now.minutes}</b> <span className="weeks-unit">דק׳ השבוע</span> <span className="weeks-unit">{now.days ? `· ${he.days(now.days)} של תרגול` : '· עוד לא היה תרגול'}</span></p>
      <ol className="weeks-bars" aria-hidden="true">
        {weeks.map((w, i) => ({ w, i })).reverse().map(({ w, i }, k) => (
          <li key={w.start} className={i === 0 ? 'weeks-row is-now' : 'weeks-row'} style={{ '--h': `${Math.round((w.minutes / max) * 100)}%`, '--k': k }}>
            <span className="weeks-min">{w.minutes}</span>
            <span className="weeks-col"><i /></span>
            <span className="weeks-when">{i === 0 ? 'השבוע' : dm(w.start)}</span>
            <span className="weeks-days">{w.days}</span>
          </li>
        ))}
      </ol>
      <p className="weeks-key" aria-hidden="true"><span className="weeks-days" /> ימי תרגול בשבוע</p>
      <table className="visually-hidden">
        <caption>8 שבועות אחרונים</caption>
        <thead><tr><th scope="col">שבוע</th><th scope="col">דקות</th><th scope="col">ימי תרגול</th></tr></thead>
        <tbody>
          {weeks.map((w) => <tr key={w.start}><th scope="row">{`${dm(w.start)}–${dm(w.end)}`}</th><td>{w.minutes}</td><td>{w.days}</td></tr>)}
        </tbody>
      </table>
    </section>
  );
}
