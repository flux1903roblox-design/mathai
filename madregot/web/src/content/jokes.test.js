// מדי's jokes before practice (content/jokes.js): about two dozen, each a question and a punchline, in Hebrew with its
// maths between $…$ as in the exercises, short enough for the sheet, none twice, and the maths in each one worked out
// again here from the joke's own numbers.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { JOKES } from './jokes.js';

const HEBREW = /[֐-׿]/;
/** The maths of a text ($…$), and the words around it. */
const maths = (s) => [...s.matchAll(/\$([^$]*)\$/g)].map((m) => m[1]);
const words = (s) => s.replace(/\$[^$]*\$/g, ' ');
/** The TeX a joke may use; any other Latin letter in its maths must be a variable, x or y. */
const TEX = /\\(?:frac|pi|cdot)\b/g;
const Q_MAX = 80;
const A_MAX = 70;
const norm = (s) => s.replace(/[\s.,:!?־]+/g, ' ').trim();

describe('the jokes', () => {
  it('are about two dozen, each a question with its punchline', () => {
    expect(JOKES.length).toBeGreaterThanOrEqual(20);
    expect(JOKES.length).toBeLessThanOrEqual(30);
    for (const j of JOKES) {
      expect(Object.keys(j).sort(), j.q).toEqual(['a', 'q']);
      expect(typeof j.q === 'string' && j.q.trim().length > 0, j.q).toBe(true);
      expect(typeof j.a === 'string' && j.a.trim().length > 0, j.q).toBe(true);
      expect(j.q, 'a question ends with a question mark').toMatch(/\?$/);
      expect(j.a, 'a punchline ends a sentence').toMatch(/[.!]$/);
      for (const s of [j.q, j.a]) expect(s, 'no spaces at the ends or twice').toBe(s.trim().replace(/ {2,}/g, ' '));
    }
  });

  it('are short enough for the sheet on a small phone', () => {
    for (const j of JOKES) {
      expect(j.q.length, j.q).toBeLessThanOrEqual(Q_MAX);
      expect(j.a.length, j.a).toBeLessThanOrEqual(A_MAX);
    }
  });

  it('never repeat: no question and no punchline twice', () => {
    const qs = JOKES.map((j) => norm(j.q));
    const as = JOKES.map((j) => norm(j.a));
    expect(new Set(qs).size).toBe(qs.length);
    expect(new Set(as).size).toBe(as.length);
    expect(qs.filter((q) => as.includes(q))).toEqual([]);
  });

  it('are Hebrew, with no Latin letter outside the maths, and only x, y and a fraction or π inside it', () => {
    for (const j of JOKES) {
      for (const s of [j.q, j.a]) {
        expect(HEBREW.test(s), s).toBe(true);
        expect((s.match(/\$/g) || []).length % 2, `${s}: every $ is closed`).toBe(0);
        expect(words(s), s).not.toMatch(/[A-Za-z\\{}]/);
        for (const m of maths(s)) {
          expect(m.trim().length > 0, s).toBe(true);
          expect(m.replace(TEX, ''), s).toMatch(/^[0-9xy\s+\-=(),{}.]*$/);
        }
      }
    }
  });

  it('say one, never 1 before a plural noun, and use the maqaf after a prefix, as the exercises do', () => {
    for (const j of JOKES) {
      for (const s of [j.q, j.a]) {
        expect(s, s).not.toMatch(/(^|\s)[ולבכמש]-\$/); // ו־$4$, not ו-$4$
        expect(s, s).not.toMatch(/\$1\$ (חלקים|מעלות|קומות|חברים|משולשים)/);
      }
    }
  });
});

// ------------------------------------------------------------------------------------------------ the maths, again
const ints = (s) => maths(s).filter((m) => /^-?\d+$/.test(m.trim())).map(Number);
const fracs = (s) => [...s.matchAll(/\\frac\{(\d+)\}\{(\d+)\}/g)].map((m) => [Number(m[1]), Number(m[2])]);
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const lcm = (a, b) => (a / gcd(a, b)) * b;
const prime = (n) => n > 1 && Array.from({ length: Math.floor(Math.sqrt(n)) - 1 }, (_, i) => i + 2).every((d) => n % d);
/** The sum of a polygon's angles, from its number of sides. */
const angleSum = (sides) => (sides - 2) * 180;

/**
 * [what it says, the joke it is about (a phrase of the joke), the check]. Each check reads the joke's own numbers and
 * works the claim out again.
 */
const CHECKS = [
  ['the common denominator of the two fractions', /מכנה משותף/, (j) => { const [[, d1], [, d2]] = fracs(j.q); return ints(j.a)[0] === lcm(d1, d2); }],
  ['the hidden number solves the equation', /הנעלם/, (j) => {
    const [, k, b] = j.q.match(/\$(\d+)x = (\d+)\$/).map(Number);
    const x = Number(j.a.match(/\$x = (-?\d+)\$/)[1]);
    return k * x === b;
  }],
  ['a right angle is 90 degrees', /היא זווית ישרה\./, (j) => ints(j.q)[0] === 90],
  ['an acute angle is between 0 and 90 degrees', /היא זווית חדה\./, (j) => ints(j.q)[0] > 0 && ints(j.q)[0] < 90],
  ['the number is even', /זוגי/, (j) => ints(j.q)[0] % 2 === 0],
  ['a triangle\'s angles add up to 180', /המשולש\?/, (j) => ints(j.a)[0] === angleSum(3)],
  ['adjacent angles make a straight angle, half of a full turn', /צמודות/, (j) => ints(j.a)[0] === 360 / 2],
  ['the line y = c has slope 0', /y = \d+/, (j) => {
    const c = Number(j.q.match(/y = (\d+)/)[1]);
    const at = (x) => c + 0 * x; // the same height everywhere
    return ints(j.a)[0] === (at(5) - at(1)) / (5 - 1);
  }],
  ['a step\'s rise over its run is the slope', /מדרגות/, (j) => {
    const [up, ahead] = ints(j.q);
    const [[n, d]] = fracs(j.a);
    return n * ahead === d * up;
  }],
  ['the numbers given are prime', /ראשוני/, (j) => ints(j.a).length >= 2 && ints(j.a).every(prime)],
  ['the division comes out right', /חילוקי דעות/, (j) => { const [a, b] = ints(j.q); return ints(j.a)[0] * b === a; }],
  ['the lift adds the floors to the start', /מעלית/, (j) => { const [from, up] = ints(j.q); return from < 0 && ints(j.a)[0] === from + up && ints(j.a)[0] > 0; }],
  ['the fraction reduced is the same fraction, in lowest terms', /צמצם/, (j) => {
    const [[a, b]] = fracs(j.q); const [[c, d]] = fracs(j.a);
    return a * d === b * c && gcd(c, d) === 1 && c < a;
  }],
  ['the two fractions are equal', /בלי מילים/, (j) => { const [[a, b], [c, d]] = fracs(j.q); return a * d === b * c; }],
  ['the square\'s perimeter and area are the same number', /לריבוע/, (j) => {
    const [side] = ints(j.q);
    return ints(j.a)[0] === 4 * side && ints(j.a)[0] === side * side;
  }],
  ['the slices shared, and the remainder', /פיצה/, (j) => {
    const [slices, friends] = ints(j.q);
    const [each, left] = ints(j.a);
    return each === Math.floor(slices / friends) && left === slices % friends && left > 0;
  }],
];
const text = (j) => `${j.q} ${j.a}`;

describe('the maths in the jokes', () => {
  it.each(CHECKS)('%s', (_, about, ok) => {
    const these = JOKES.filter((j) => about.test(text(j)));
    expect(these.length, 'a check with no joke left').toBeGreaterThan(0);
    for (const j of these) expect(ok(j), j.q).toBe(true);
  });

  it('every punchline that says a number has its sum checked above', () => {
    const unchecked = JOKES.filter((j) => /\d/.test(j.a) && !CHECKS.some(([, about]) => about.test(text(j))));
    expect(unchecked.map((j) => j.q)).toEqual([]);
  });
});

describe('the jokes stay out of the first load and the lesson\'s own download', () => {
  it('only the joke sheet loads them, with import()', () => {
    const sheet = readFileSync(new URL('../components/lesson/JokeSheet.jsx', import.meta.url), 'utf8');
    expect(sheet).toMatch(/import\('@\/content\/jokes\.js'\)/);
    expect(sheet).not.toMatch(/^import[^;]*from '@\/content\/jokes\.js'/m);
  });
});
