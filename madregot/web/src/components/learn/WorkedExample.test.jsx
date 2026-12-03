// A worked example opens on no empty box (the council's round 4, fix 3): with no drawing and no line of its own, its
// panel comes with its first step; with a line or a drawing, they are in the pinned box (lazy/shared.css .lm-pin). Every
// example of the app is drawn now (learn/figures.test.ts), so this case is kept here, where content cannot remove it.
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import WorkedExample from './WorkedExample.jsx';

const step = (extra = {}) => ({ action: 'מחשבים.', why: 'כך.', result: '2 + 3 = 5', ...extra });
const bare = { problem: 'כמה זה $2 + 3$?', answer: 5, check: '2 + 3', steps: [step(), step({ fig: { type: 'numline', from: 0, to: 6, jumps: [{ from: 2, to: 5, label: '+3' }] } })] };
const html = (example) => renderToStaticMarkup(<WorkedExample example={example} n={1} of={1} />);

describe('a worked example before its first step', () => {
  it('with no drawing and no line of its own: no box at all (a step\'s drawing waits for its step)', () => {
    const out = html(bare);
    expect(out).not.toMatch(/lm-canvas/);
    expect(out).not.toMatch(/lm-pin|lm-fig/);
  });
  it('with a line or a drawing: they open in the pinned box, never an empty one', () => {
    const lined = html({ ...bare, display: '2 + 3' });
    expect(lined).toMatch(/class="lm-canvas big"/);
    expect(lined).toMatch(/class="lm-pin">.*lm-expr/);
    expect(lined).not.toMatch(/lm-fig/);
    const drawn = html({ ...bare, fig: bare.steps[1].fig });
    expect(drawn).toMatch(/class="lm-pin">.*class="lm-fig"/);
  });
});
