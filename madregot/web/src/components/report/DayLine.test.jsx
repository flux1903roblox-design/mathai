// The minutes a day (v7): a line over the week, the same numbers in a hidden table, nothing for a week with no minutes,
// and a path that never dips under the base line between two days.
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import DayLine, { smooth } from './DayLine.jsx';

const day = (d, m, future = false) => ({ d, on: m > 0, rest: false, future, m });
const week = (ms) => ({ days: ms.map((m, i) => day(`2026-11-0${i + 1}`, m ?? 0, m === null)) });

describe('the minutes a day', () => {
  it('draws the days so far, with a hidden table of every day (one still ahead says so)', () => {
    const html = renderToStaticMarkup(<DayLine week={week([12, 0, 25, 8, 5, 0, null])} title="דקות בכל יום" />);
    expect(html).toContain('<svg viewBox="0 0 320 130" aria-hidden="true"');
    expect(html).toContain('<caption>דקות בכל יום</caption>');
    expect(html.match(/<tr><th scope="row">/g)).toHaveLength(7);
    expect(html).toContain('<td>25</td>');
    expect(html).toContain('<td>עוד לא הגיע</td>');
    expect(html).toContain('25 דק׳'); // the top of the scale: the busiest day
  });
  it('a week with no minutes draws nothing', () => {
    expect(renderToStaticMarkup(<DayLine week={week([0, 0, 0, null, null, null, null])} title="x" />)).toBe('');
  });
  it('the curve stays between the top and the base line (no dip under zero between a busy day and an empty one)', () => {
    const d = smooth([[14, 14], [62, 104], [110, 14], [158, 104]]);
    const ys = [...d.matchAll(/-?\d+(?:\.\d+)?,(-?\d+(?:\.\d+)?)/g)].map((m) => Number(m[1]));
    expect(Math.max(...ys)).toBeLessThanOrEqual(104);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(8);
  });
});
