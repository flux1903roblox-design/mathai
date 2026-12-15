// The council's round 4 (math): line:3's and line:4's diagnostic and transfer questions ask a slope such as -1/6 or 2/3
// and say to round it to two places (the format line), but were compared within ±0.01, so a cut-off (-0.16 for -1/6,
// 0.66 for 2/3) was right on 108 items. Their models are `precise` now, as the stairs' own exercises (lf3, lf4) are: the
// exact value or its correct rounding is right, and a cut-off is not.
import { describe, it, expect } from 'vitest';
import { itemFor, modelItem } from './items';
import { loadAllContent, contentOf } from './content/index';
import { seeded } from './expr';
import type { SkillId } from './types';
// @ts-ignore: plain JS
import { isCorrect } from '@/content/index.js';
// @ts-ignore: plain JS
import { FORMAT_LINE } from '@/content/util.js';

await loadAllContent();
/** Rounded to two places, halves away from zero; cut off at two places. */
const round2 = (v: number) => (Math.sign(v) * Math.round(Math.abs(v) * 100 + 1e-9)) / 100;
const cut2 = (v: number) => Math.trunc(v * 100) / 100;

describe('line:3 and line:4: a slope rounded wrong is wrong', () => {
  it("the council's cases: -0.16 and 0.66 are wrong, -0.17 and 0.67 right", () => {
    const c3 = contentOf('line:3' as SkillId)!; const c4 = contentOf('line:4' as SkillId)!;
    const down = modelItem(c3, c3.diag, { run: 3, rise: -2 }, 'diag');
    expect([-0.66, -0.67, -2 / 3].map((u) => isCorrect(down, u))).toEqual([false, true, true]);
    const up = modelItem(c3, c3.diag, { run: 3, rise: 2 }, 'diag');
    expect([0.66, 0.67, 0.667].map((u) => isCorrect(up, u))).toEqual([false, true, true]);
    const two = modelItem(c4, c4.diag, { x1: -2, y1: -4, x2: 4, y2: -5 }, 'diag');
    expect([-0.16, -0.17, -1 / 6].map((u) => isCorrect(two, u))).toEqual([false, true, true]);
  });

  it('every diagnostic and transfer question told to round: its cut-off is wrong, its rounding right', () => {
    const rnd = seeded(404);
    const falseRight: string[] = [];
    let told = 0;
    for (const skill of ['line:3', 'line:4'] as SkillId[]) {
      for (const source of ['diag', 'transfer'] as const) {
        for (let i = 0; i < 300; i += 1) {
          const it = itemFor(skill, source, rnd);
          if (it.form !== 'num' || !FORMAT_LINE.test(String(it.text))) continue;
          told += 1;
          const a = it.answer as number;
          expect(isCorrect(it, a), it.key).toBe(true);
          expect(isCorrect(it, round2(a)), `${it.key}: ${round2(a)}`).toBe(true);
          if (cut2(a) !== round2(a) && isCorrect(it, cut2(a))) falseRight.push(`${it.key}: ${cut2(a)} for ${a}`);
        }
      }
    }
    expect(told).toBeGreaterThan(150);
    expect(falseRight).toEqual([]);
  });
});
