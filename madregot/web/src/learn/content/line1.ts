// The linear function (פונקציה קווית), grade 8, stairs 1–4. One picture runs through all four: a line is a
// staircase. A table of values climbs by the same step each time x grows by 1 (stair 1); that step is m and the
// value at x = 0 is b, built with the line builder (stair 2); on the grid the step is counted in squares, rise
// over run (stair 3); between two points it is the difference in y over the difference in x (stair 4).
import type { DiagModel, FigSpec, ManipSpec, StairContent } from '../types';
import { rint, rnz, rpick } from '../expr';
// @ts-ignore: plain JS helpers shared with the exercise generators
import { T, reduce } from '@/content/util.js';
// @ts-ignore: plain JS helpers shared with the exercise generators
import { lineTex } from '@/content/linear.js';

// The teaching steps' drawings (STUDENT-8): the machine a rule is, and the plane its line is drawn on (a function's
// graph is a coord line, never the 'linear' figure, which is a pair of angles). A stair (riseRun) writes its run and
// rise, so a step that asks for them draws the line alone, or the stair's two segments without numbers.
type Plane = Extract<FigSpec, { type: 'coord' }>;
const plane = (more: Omit<Plane, 'type'>): FigSpec => ({ type: 'coord', range: 6, ...more });
const P = (label: string, x: number, y: number) => ({ x, y, label });
/** y = 2/3 x - 1 with its stair of 3 right and 2 up (stair 3). */
const THIRDS = plane({ lines: [{ m: 2 / 3, b: -1 }], riseRun: { x: 0, run: 3 } });
/** The line through A(1, 0) and B(4, 6) (stair 4), and the same stair walked back from B. */
const AB = plane({ lines: [{ m: 2, b: -2 }], points: [P('A', 1, 0), P('B', 4, 6)] });
const AB_BACK = plane({ lines: [{ m: 2, b: -2 }], points: [P('A', 1, 0), P('B', 4, 6)], riseRun: { x: 4, run: -3 } });

/** Put the point of a drawn line at a given place (the shape predictPoint uses). */
const onLine = (m: number, b: number, label = 'P'): ManipSpec => ({ kind: 'plot', range: 6, label, start: null, line: { m, b } });
/** Build y = mx + b with the two handles (the shape buildLine uses), starting from another line. */
const builder = (m: number, b: number): ManipSpec => ({ kind: 'line', range: 6, start: { m, b } });
const nl = (from: number): ManipSpec => ({ kind: 'numberline', min: -10, max: 10, from, start: from });
const cell = (v: number | string) => (typeof v === 'number' ? T(v) : v);
/** A table of values as TeX: the x row over the y row. */
const tableTex = (xs: (number | string)[], ys: (number | string)[]) =>
  `\\begin{array}{c|${'c'.repeat(xs.length)}} x & ${xs.map(cell).join(' & ')} \\\\ \\hline y & ${ys.map(cell).join(' & ')} \\end{array}`;
/** The "+ b" after a product: " + 3", " - 3" or nothing. */
const plusB = (b: number) => (b === 0 ? '' : ` ${b < 0 ? '-' : '+'} ${Math.abs(b)}`);
/** p/q as written, then reduced when that reads differently: \frac{6}{4} = \frac{3}{2}. Over 1 it is p itself (never \frac{6}{1}). */
const fracEq = (p: number, q: number) => { if (q === 1) return T(p); const f = `\\frac{${p}}{${q}}`; const r = T(p / q); return f === r ? f : `${f} = ${r}`; };

// ================================================================ stair 1: a table of values

type Sub = { m: number; b: number; x: number };
const subTable = (p: Sub) => {
  const xs = [...[0, 1, 2, -1, 3].filter((v) => v !== p.x).slice(0, 3), p.x].sort((u, v) => u - v);
  return tableTex(xs, xs.map((v) => (v === p.x ? '?' : p.m * v + p.b)));
};
const substituteModel: DiagModel<Sub> = {
  // half the questions ask for a negative x: substituting it is where this stair is usually lost
  params: (rnd) => ({ m: rnz(rnd, -4, 4), b: rint(rnd, -6, 6), x: rnd() < 0.5 ? -rint(rnd, 1, 3) : rint(rnd, 1, 4) }),
  text: (p) => `בטבלת הערכים של $${lineTex(p.m, p.b)}$ חסר ערך אחד. מה $y$ כש־$x = ${T(p.x)}$?`,
  display: subTable,
  answer: (p) => p.m * p.x + p.b,
  bugs: {
    // multiplied and stopped: y = mx
    'forgot-b': (p) => (p.b !== 0 ? p.m * p.x : null),
    // the minus of x was lost: m·|x| + b
    'neg-sub': (p) => (p.x < 0 ? p.m * -p.x + p.b : null),
    // mx read as m + x
    'added-m': (p) => p.m + p.x + p.b,
  },
  solution: (p) => [
    `מציבים $${T(p.x)}$ במקום $x$${p.x < 0 ? ', בתוך סוגריים' : ''}: $y = ${T(p.m)} \\cdot ${T(p.x, true)}${plusB(p.b)}$.`,
    `כפל לפני חיבור: $${T(p.m)} \\cdot ${T(p.x, true)} = ${T(p.m * p.x)}$.`,
    p.b === 0 ? `$y = ${T(p.m * p.x)}$` : `$y = ${T(p.m * p.x)}${plusB(p.b)} = ${T(p.m * p.x + p.b)}$`,
  ],
  hint: (p) => (p.x < 0
    ? `מציבים את $${T(p.x)}$ עם הסימן שלו, בתוך סוגריים: $${T(p.m)} \\cdot ${T(p.x, true)}$. ואחרי הכפל לא שוכחים את $b$.`
    : 'מחליפים את $x$ במספר, כופלים ב־$m$, ורק אז מוסיפים את $b$.'),
};

type Grow = { k: number; s: number; m: number; b: number; n: number };
const growModel: DiagModel<Grow> = {
  // the same substitution in a price story, or a table that only shows its first columns
  params: (rnd) => (rnd() < 0.5
    ? { k: 0, s: rint(rnd, 0, 1), m: rint(rnd, 3, 12), b: 5 * rint(rnd, 1, 6), n: rint(rnd, 2, 9) }
    : { k: 1, s: 0, m: rnz(rnd, -5, 5), b: rnz(rnd, -5, 12), n: rint(rnd, 5, 9) }),
  text: (p) => (p.k === 1
    ? `זו טבלת ערכים של פונקציה קווית. מה $y$ כש־$x = ${p.n}$?`
    : p.s === 0
      ? `השכרת אופניים עולה $${p.b}$ שקלים על הקסדה ועוד $${p.m}$ שקלים לכל שעה. כמה עולות $${p.n}$ שעות?`
      : `חוג ציור גובה $${p.b}$ שקלים דמי הרשמה ועוד $${p.m}$ שקלים לכל שיעור. כמה עולים $${p.n}$ שיעורים?`),
  display: (p) => (p.k === 1 ? tableTex([0, 1, 2, '\\dots', p.n], [p.b, p.b + p.m, p.b + 2 * p.m, '', '?']) : ''),
  answer: (p) => p.m * p.n + p.b,
  bugs: {
    'forgot-b': (p) => p.m * p.n,
    // "one costs y(1), so n cost n times as much": the start is multiplied too
    proportional: (p) => (p.m + p.b) * p.n,
  },
  solution: (p) => (p.k === 1
    ? [
      `הצעד הקבוע: כל פעם ש־$x$ גדל ב־1, $y$ משתנה ב־$${T(p.m)}$.`,
      `ב־$x = 0$ מתחילים מ־$${T(p.b)}$, ועד $x = ${p.n}$ יש $${p.n}$ צעדים: $y = ${T(p.b)} + ${p.n} \\cdot ${T(p.m, true)} = ${T(p.m * p.n + p.b)}$.`,
    ]
    : [
      `פעם אחת משלמים $${p.b}$, ולכל ${p.s === 0 ? 'שעה' : 'שיעור'} עוד $${p.m}$: $y = ${p.m}x + ${p.b}$.`,
      `מציבים $x = ${p.n}$: $y = ${p.m} \\cdot ${p.n} + ${p.b} = ${p.m * p.n} + ${p.b} = ${p.m * p.n + p.b}$.`,
      `התשובה: $${p.m * p.n + p.b}$ שקלים.`,
    ]),
  hint: (p) => (p.k === 1
    ? 'בכמה $y$ משתנה בכל צעד? וכמה צעדים יש מ־$x = 0$ עד ה־$x$ המבוקש?'
    : 'מה משלמים פעם אחת, ומה משלמים שוב ושוב? רק את מה שחוזר כופלים.'),
};

const stair1: StairContent = {
  skill: 'line:1', topic: 'line', level: 1, title: 'טבלת ערכים',
  objectives: [
    'להציב ערך של $x$ בכלל $y = mx + b$ ולמלא טבלת ערכים, גם כש־$x$ שלילי.',
    'לראות שבטבלה של פונקציה קווית $y$ משתנה באותו מספר בכל צעד של $x$, ולהשתמש בזה כדי להשלים ולבדוק.',
    'לשים על הגרף נקודה מהטבלה.',
  ],
  idea: 'טבלת ערכים היא הצבה חוזרת: בכל עמודה שמים את $x$ בכלל ומחשבים את $y$. בפונקציה קווית, כל פעם ש־$x$ גדל ב־1, $y$ משתנה באותו מספר.',
  why: [
    'הכלל $y = 2x + 1$ הוא מתכון: לוקחים את $x$, כופלים ב־2 ומוסיפים 1. כל עמודה בטבלה היא אותו מתכון עם מספר אחר.',
    'כש־$x$ גדל ב־1, החלק $2x$ גדל ב־2, וה־$1$ לא משתנה. לכן $y$ גדל ב־2 בכל צעד, בכל מקום בטבלה.',
    'מספר שלילי מציבים עם הסימן ובתוך סוגריים, כי הכלל כופל את כל המספר, לא רק את המרחק שלו מאפס.',
  ],
  alt: [
    'חשבו על השכרת אופניים: $15$ שקלים על הקסדה ועוד $8$ שקלים לשעה. בטבלת המחירים כל שעה מוסיפה $8$, אבל את ה־$15$ משלמים פעם אחת. זה הכלל $y = 8x + 15$.',
    'אפשר למלא טבלה גם בלי להציב בכל עמודה: מוצאים עמודה אחת, ומשם מוסיפים את הצעד הקבוע ימינה, או מורידים אותו שמאלה. כך מגיעים גם ל־$x$ שליליים.',
    'בגרף, כל עמודה בטבלה היא נקודה. כשבכל צעד ימינה עולים אותו מספר משבצות, הנקודות מסתדרות על קו ישר. לכן קוראים לה פונקציה קווית.',
  ],
  discover: [
    { kind: 'say', fig: { type: 'machine', rule: '2x + 1', anim: true }, mood: 'happy', text: 'פונקציה היא כמו מכונה: מכניסים מספר $x$, והיא מוציאה מספר $y$ לפי כלל קבוע. הכלל שלנו: "כפול 2, ועוד 1".', display: 'y = 2x + 1' },
    { kind: 'predict', fig: { type: 'machine', inX: 3, rule: '2x + 1', outY: '?' }, text: 'מכניסים למכונה $x = 3$. מה יוצא?', display: 'y = 2x + 1', choices: ['$6$', '$7$', '$8$'], answer: 1,
      why: 'מציבים $3$ במקום $x$: $y = 2 \\cdot 3 + 1 = 6 + 1 = 7$. קודם כופלים, אחר כך מוסיפים.',
      wrongWhy: { 0: '$6$ הוא רק $2 \\cdot 3$. המכונה גם מוסיפה $1$.', 2: '$8 = 2 \\cdot (3 + 1)$: הוספתם לפני שכפלתם. כפל קודם.' } },
    { kind: 'predict', fig: { type: 'machine', inX: -2, rule: '2x + 1', outY: '?' }, text: 'ועכשיו מספר שלילי: $x = -2$. מה יוצא?', display: 'y = 2x + 1', choices: ['$5$', '$-3$', '$-4$'], answer: 1,
      why: 'מציבים את $-2$ עם הסימן, בתוך סוגריים: $y = 2 \\cdot (-2) + 1 = -4 + 1 = -3$.',
      wrongWhy: { 0: '$5 = 2 \\cdot 2 + 1$: המינוס של $-2$ נעלם. מציבים את כל המספר, בסוגריים.', 2: '$-4$ הוא רק $2 \\cdot (-2)$. נשאר להוסיף $1$.' } },
    { kind: 'say', fig: { type: 'machine', rule: '2x + 1' }, text: 'טבלת ערכים אוספת כמה הצבות כאלה. כל עמודה היא הצבה אחת: $x$ למעלה, וה־$y$ שיצא למטה.', display: tableTex([-2, -1, 0, 1, 2], [-3, -1, 1, 3, 5]) },
    { kind: 'predict', fig: plane({ points: [P('−3', -2, -3), P('−1', -1, -1), P('1', 0, 1), P('3', 1, 3), P('5', 2, 5)] }), text: 'הסתכלו על השורה של $y$. כל פעם ש־$x$ גדל ב־1, מה קורה ל־$y$?', display: tableTex([-2, -1, 0, 1, 2], [-3, -1, 1, 3, 5]),
      choices: ['גדל ב־1', 'גדל ב־2', 'גדל פי 2'], answer: 1,
      why: '$-3, -1, 1, 3, 5$: בכל צעד עוד $2$. זה ה־2 שכופל את $x$: כש־$x$ גדל ב־1, $2x$ גדל ב־2, וה־$1$ לא משתנה.',
      wrongWhy: { 0: '$x$ גדל ב־1, אבל $y$ גדל יותר: מ־$1$ ל־$3$, מ־$3$ ל־$5$.', 2: 'מ־$1$ ל־$3$ זה פי 3, ומ־$3$ ל־$5$ זה פחות מפי 2. מה שקבוע הוא ההפרש: מוסיפים $2$.' } },
    { kind: 'rule', fig: plane({ lines: [{ m: 2, b: 1 }], riseRun: { x: 0, run: 1 }, words: [{ at: [-3.4, 2.6], text: 'y = 2x + 1', tone: 'brand' }, { at: [3.4, 2], text: 'm = 2' }] }), text: 'בפונקציה קווית $y = mx + b$, כל פעם ש־$x$ גדל ב־1, $y$ משתנה באותו מספר: $m$, המספר שכופל את $x$.', display: 'y = mx + b',
      why: 'כש־$x$ גדל ב־1, החלק $mx$ גדל ב־$m$, ו־$b$ נשאר כמו שהוא. לכן הצעד ב־$y$ זהה בכל מקום בטבלה.' },
    { kind: 'explore', text: 'כל עמודה בטבלה היא נקודה $(x, y)$. שימו על הגרף של $y = 2x + 1$ את הנקודה שבה $x = 2$.', manip: onLine(2, 1), answer: [2, 5],
      hint: 'בטבלה: כש־$x = 2$, $y = 5$. זוזו 2 ימינה ו־5 למעלה.',
      success: 'הנקודה $(2, 5)$ יושבת על הישר. כל עמודה בטבלה היא נקודה על הגרף, וצעדים שווים נותנים קו ישר.' },
    { kind: 'predict', fig: plane({ lines: [{ m: -3, b: 4 }], words: [{ at: [3.4, 2.6], text: 'y = −3x + 4', tone: 'brand' }] }), text: 'כלל אחר: $y = -3x + 4$. כש־$x$ גדל ב־1, מה קורה ל־$y$?', display: 'y = -3x + 4', choices: ['גדל ב־3', 'קטן ב־3', 'קטן ב־4'], answer: 1,
      why: 'הצעד הוא המספר שכופל את $x$, כאן $-3$: $y$ קטן ב־3 בכל צעד. $4, 1, -2, -5$: טבלה יורדת.',
      wrongWhy: { 0: 'המספר שכופל את $x$ הוא $-3$, עם מינוס. לכן $y$ קטן.', 2: '$4$ הוא $y$ כש־$x = 0$, נקודת ההתחלה. הצעד הוא $-3$.' } },
    { kind: 'explore', text: 'שימו על הגרף של $y = -2x + 1$ את הנקודה שבה $x = -2$.', manip: onLine(-2, 1), answer: [-2, 5],
      hint: 'מציבים בסוגריים: $y = -2 \\cdot (-2) + 1$. שלילי כפול שלילי נותן חיובי.',
      success: '$y = -2 \\cdot (-2) + 1 = 4 + 1 = 5$. הנקודה $(-2, 5)$ על הישר.' },
    // the teacher's "האם נקודה נמצאת על הישר?" (the council's round 3): the same substitution, read the other way
    { kind: 'rule', fig: plane({ lines: [{ m: 2, b: -3, label: 'y = 2x − 3' }], points: [P('(1, −1)', 1, -1), P('(−2, 2)', -2, 2)] }), text: 'האם נקודה נמצאת על הישר? מציבים את שיעור ה־$x$ שלה במשוואה. אם יוצא שיעור ה־$y$ שלה, היא על הישר. אם יוצא מספר אחר, היא לא עליו.', display: 'y_1 = m \\cdot x_1 + b',
      why: 'הישר הוא בדיוק הנקודות שהשיעורים שלהן מקיימים את המשוואה. כך גם מוצאים שיעור חסר: נקודה $(k, 7)$ על הישר מקיימת $7 = m \\cdot k + b$.' },
    { kind: 'say', fig: { type: 'table', head: ['x', 'y', 'הצעד'], rows: [[0, 1, ''], [1, 3, '+2'], [2, 6, '+3'], [3, 7, '+1']] }, mood: 'thinking', text: 'טיפ לבדיקה: אחרי שממלאים טבלה, בודקים שהצעד ב־$y$ קבוע. אם צעד אחד יוצא שונה, באותה עמודה יש טעות בחישוב.' },
  ],
  examples: [
    { problem: 'בטבלה של $y = 3x - 2$ חסר הערך של $y$ כש־$x = -1$. מה הוא?', display: tableTex([-1, 0, 1, 2], ['?', -2, 1, 4]), answer: -5, check: '3 * (-1) - 2',
      fig: { type: 'coord', range: 6, lines: [{ m: 3, b: -2, label: 'y = 3x − 2' }], points: [{ x: 0, y: -2, label: '' }, { x: 1, y: 1, label: '' }, { x: 2, y: 4, label: '' }] },
      steps: [
        { action: 'מציבים $-1$ במקום $x$, בתוך סוגריים.', why: 'הסוגריים שומרים על המינוס של $-1$. בלעדיהם קל לקרוא $3 - 1$.', result: 'y = 3 \\cdot (-1) - 2', value: '3 * (-1) - 2' },
        { action: 'כופלים לפני שמחסרים.', why: 'סדר פעולות: כפל קודם. חיובי כפול שלילי: $3 \\cdot (-1) = -3$.', result: 'y = -3 - 2', value: '-3 - 2' },
        { action: 'מחשבים.', why: 'מ־$-3$ יורדים עוד 2.', result: 'y = -5', value: '-5' },
        { action: 'בודקים בעזרת הצעד הקבוע.', why: 'ב־$y = 3x - 2$ כל צעד ימינה מוסיף 3. מ־$-5$ צריך להגיע ל־$-2$, הערך הבא בטבלה.', result: '-5 + 3 = -2', calc: { expr: '-5 + 3', value: -2 } },
      ] },
    { problem: 'השכרת אופניים עולה $15$ שקלים על הקסדה ועוד $8$ שקלים לכל שעה. כמה עולות $5$ שעות?', answer: 55, check: '8 * 5 + 15', fig: { type: 'machine', inX: 5, rule: '8x + 15', outY: '?' },
      steps: [
        { action: 'כותבים כלל: $x$ הוא מספר השעות, $y$ המחיר בשקלים.', why: 'כל שעה מוסיפה $8$, ואת הקסדה משלמים פעם אחת.', result: 'y = 8x + 15' },
        { action: 'מציבים $x = 5$.', why: 'חמש שעות: חמש פעמים $8$, ועוד הקסדה.', result: 'y = 8 \\cdot 5 + 15', value: '8 * 5 + 15' },
        { action: 'כפל לפני חיבור.', why: '$8 \\cdot 5 = 40$, ועוד $15$.', result: 'y = 40 + 15 = 55', value: '40 + 15' },
        { action: 'בודקים בטבלה, צעד אחר צעד.', why: 'שעה אחת עולה $8 + 15 = 23$, ועוד ארבע שעות מוסיפות $4 \\cdot 8$. שימו לב: $5 \\cdot 23 = 115$ היה מחייב את הקסדה חמש פעמים.', result: '23 + 4 \\cdot 8 = 55', calc: { expr: '23 + 4 * 8', value: 55 } },
      ] },
  ],
  together: [
    { problem: 'נמלא יחד עמודה בטבלה של $y = -2x + 3$.', display: 'y = -2x + 3, \\quad x = -4', fig: { type: 'machine', inX: -4, rule: '-2x + 3', outY: '?' },
      steps: [
        { prompt: 'איך מציבים?', choices: [
          { text: '$y = -2 \\cdot (-4) + 3$', ok: true, feedback: 'נכון: $-4$ נכנס במקום $x$, עם הסימן ובסוגריים.' },
          { text: '$y = -2 - 4 + 3$', ok: false, misc: 'added-m', feedback: 'בין $-2$ ל־$x$ יש כפל, לא חיבור: $-2x$ פירושו $-2$ כפול $x$.' },
          { text: '$y = -2 \\cdot 4 + 3$', ok: false, misc: 'neg-sub', feedback: 'המינוס של $-4$ נעלם. מציבים את כל המספר, עם הסימן, בתוך סוגריים.' },
        ], hints: ['בכל מקום שכתוב $x$ שמים $-4$.', 'מציבים בסוגריים: $-2 \\cdot (-4)$, ואחר כך מוסיפים $3$.'], done: '$y = -2 \\cdot (-4) + 3$' },
        { prompt: 'כמה זה $-2 \\cdot (-4)$?', choices: [
          { text: '$8$', ok: true, feedback: 'נכון: שלילי כפול שלילי נותן חיובי.' },
          { text: '$-8$', ok: false, feedback: 'שני הגורמים שליליים, ולכן המכפלה חיובית.' },
          { text: '$-6$', ok: false, feedback: '$-6$ הוא $-2 + (-4)$. כאן כופלים.' },
        ], hints: ['מה הסימן של מכפלה של שני מספרים שליליים?', 'שלילי כפול שלילי זה חיובי: $2 \\cdot 4 = 8$, ולכן $-2 \\cdot (-4) = 8$.'], done: '$-2 \\cdot (-4) = 8$' },
      ],
      final: { prompt: 'מה $y$ כש־$x = -4$?', answer: 11, check: '-2 * (-4) + 3', hints: ['נשאר להוסיף את $b = 3$.', '$8 + 3 = 11$.'] } },
    { problem: 'בטבלה של פונקציה קווית ידועות רק שתי עמודות. נשלים בעזרת הצעד הקבוע, בלי הכלל.', display: tableTex([0, 1, 2, 3, 4], [5, 2, '', '', '?']),
      steps: [
        { prompt: 'בכמה $y$ משתנה כש־$x$ גדל ב־1?', choices: [
          { text: 'קטן ב־3', ok: true, feedback: 'נכון: מ־$5$ ל־$2$ יורדים 3.' },
          { text: 'גדל ב־3', ok: false, feedback: 'מ־$5$ ל־$2$ יורדים, לא עולים.' },
          { text: 'קטן ב־2', ok: false, feedback: '$2$ הוא ה־$y$ של $x = 1$, לא השינוי. השינוי הוא $2 - 5$.' },
        ], hints: ['השוו את $y$ כש־$x = 0$ ל־$y$ כש־$x = 1$.', '$2 - 5 = -3$: בכל צעד $y$ קטן ב־3.'], done: 'בכל צעד ימינה $y$ קטן ב־3.', fig: plane({ lines: [{ m: -3, b: 5 }], points: [P('', 0, 5), P('', 1, 2)], riseRun: { x: 0, run: 1 } }) },
        { prompt: 'איך מגיעים ל־$x = 4$?', choices: [
          { text: '$5 + 4 \\cdot (-3)$', ok: true, feedback: 'נכון: ארבעה צעדים מ־$x = 0$, וכל צעד מוריד 3.' },
          { text: '$5 - 3$', ok: false, feedback: 'זה צעד אחד, עד $x = 1$. עד $x = 4$ יש ארבעה צעדים.' },
          { text: '$4 \\cdot 2$', ok: false, misc: 'proportional', feedback: 'זה כאילו $y$ גדל פי 4 כש־$x$ גדל פי 4. אבל בכל צעד מוסיפים את אותו שינוי, $-3$.' },
        ], hints: ['כמה צעדים של 1 יש מ־$x = 0$ עד $x = 4$?', 'ארבעה צעדים, וכל צעד מוריד 3: $5 + 4 \\cdot (-3)$.'], done: '$y = 5 + 4 \\cdot (-3)$' },
      ],
      final: { prompt: 'מה $y$ כש־$x = 4$?', answer: -7, check: '5 + 4 * (-3)', hints: ['$4 \\cdot (-3) = -12$.', '$5 - 12 = -7$.'] } },
  ],
  diag: substituteModel,
  transfer: growModel,
  misconceptions: [
    { id: 'forgot-b', title: 'שכחו להוסיף את $b$',
      cause: 'אחרי הכפל $mx$ נדמה שהחישוב נגמר, ו־$b$ נשאר מאחור.',
      explain: [
        'הכפל יצא נכון, אבל חסר החלק השני של הכלל.',
        '$y = mx + b$ הוא שני שלבים: קודם כופלים את $x$ ב־$m$, ואחר כך מוסיפים את $b$.',
        'בדיקה: הציבו $x = 0$. יוצא בדיוק $b$. אם בלי $b$ יוצא $0$, משהו חסר.',
      ],
      remedy: [
        { kind: 'predict', text: 'בכלל $y = 3x + 4$, מה $y$ כש־$x = 0$?', choices: ['$0$', '$4$', '$3$'], answer: 1,
          why: '$3 \\cdot 0 = 0$, ועוד $4$: $y = 4$. ה־$b$ שם תמיד, גם כש־$x = 0$.' },
        { kind: 'explore', text: 'שימו על הגרף של $y = x + 3$ את הנקודה שבה $x = 2$.', manip: onLine(1, 3), answer: [2, 5],
          hint: 'קודם $1 \\cdot 2 = 2$, ואז מוסיפים $3$.', success: '$y = 2 + 3 = 5$. הנקודה $(2, 2)$, בלי $b$, הייתה מתחת לישר.' },
      ] },
    { id: 'neg-sub', title: 'הציבו $x$ שלילי כאילו הוא חיובי (בלי סוגריים)', prereq: 'signed:3',
      cause: 'כשכותבים $2 \\cdot -3$ או $2 - 3$, המינוס של $x$ הולך לאיבוד ונשאר רק המרחק 3.',
      explain: [
        'מציבים את כל המספר, כולל הסימן, ובתוך סוגריים: $y = 2 \\cdot (-3) + 1$.',
        'אחר כך כפל של חיובי בשלילי: $2 \\cdot (-3) = -6$, ולכן $y = -6 + 1 = -5$.',
      ],
      remedy: [
        { kind: 'predict', text: 'בכלל $y = 4x + 1$, איזה חישוב נכון כש־$x = -2$?', choices: ['$y = 4 \\cdot 2 + 1 = 9$', '$y = 4 \\cdot (-2) + 1 = -7$'], answer: 1,
          why: 'מציבים $-2$ עם הסימן, בסוגריים. $4 \\cdot (-2) = -8$, ועוד 1: $-7$.' },
        { kind: 'explore', text: 'שימו על הגרף של $y = 2x + 3$ את הנקודה שבה $x = -2$.', manip: onLine(2, 3), answer: [-2, -1],
          hint: '$y = 2 \\cdot (-2) + 3$. כמה זה $2 \\cdot (-2)$?', success: '$2 \\cdot (-2) + 3 = -4 + 3 = -1$. הנקודה $(-2, -1)$.' },
      ] },
    { id: 'added-m', title: 'חיברו את $m$ ואת $x$ במקום לכפול',
      cause: 'ב־$3x$ אין סימן בין $3$ ל־$x$, וקל לשכוח שיש שם כפל.',
      explain: [
        '$3x$ פירושו $3 \\cdot x$: שלוש פעמים $x$. כשמציבים, הכפל חוזר להיות גלוי: $3 \\cdot 5$.',
        'ב־$y = 3x + 2$ עם $x = 5$: $3 \\cdot 5 + 2 = 17$, ולא $3 + 5 + 2 = 10$.',
      ],
      remedy: [
        { kind: 'predict', text: 'כמה זה $4x$ כש־$x = 3$?', choices: ['$4 + 3 = 7$', '$4 \\cdot 3 = 12$', '$43$'], answer: 1,
          why: 'מספר שצמוד ל־$x$ כופל אותו: $4x = 4 \\cdot x$. כש־$x = 3$, $4x = 12$.',
          wrongWhy: { 0: 'בין $4$ ל־$x$ מסתתר כפל, לא חיבור.', 2: 'הצבה לא כותבת ספרות זו ליד זו. $4x$ הוא ארבע פעמים $x$.' } },
        { kind: 'explore', text: 'שימו על הגרף של $y = 2x - 1$ את הנקודה שבה $x = 3$.', manip: onLine(2, -1), answer: [3, 5],
          hint: '$2x$ הוא $2 \\cdot 3$. אחר כך מחסרים 1.', success: '$2 \\cdot 3 - 1 = 5$. חיבור היה נותן $2 + 3 - 1 = 4$, נקודה מחוץ לישר.' },
      ] },
    { id: 'proportional', title: 'חשבו כאילו $y$ פרופורציוני ל־$x$',
      cause: '"פי 2 שעות, פי 2 מחיר" נשמע הגיוני, אבל זה נכון רק כש־$b = 0$. מה שמשלמים פעם אחת לא מוכפל.',
      explain: [
        'בכלל $y = 8x + 15$, הקסדה, $15$, משולמת פעם אחת. רק החלק $8x$ גדל עם השעות.',
        'לכן מ־$x = 1$ ל־$x = 5$ מוסיפים עוד ארבעה צעדים של $8$, ולא מכפילים את כל המחיר פי 5.',
      ],
      remedy: [
        { kind: 'predict', text: 'שעה של אופניים עולה $23$ שקלים: $15$ על הקסדה ו־$8$ לשעה. כמה עולות שעתיים?', choices: ['$46$', '$31$'], answer: 1,
          why: 'את הקסדה משלמים פעם אחת: $15 + 2 \\cdot 8 = 31$. רק החלק שתלוי בשעות מוכפל.' },
        { kind: 'predict', text: 'מה $y$ כש־$x = 4$?', display: tableTex([0, 1, 2, 3, 4], [5, 7, 9, '', '?']), choices: ['$13$', '$28$', '$8$'], answer: 0,
          why: 'מ־$x = 0$ מוסיפים 4 צעדים של 2: $5 + 4 \\cdot 2 = 13$. $28 = 7 \\cdot 4$ מכפיל גם את ההתחלה $5$.' },
        { kind: 'explore', text: 'על הגרף של $y = x + 2$, כש־$x = 1$ יוצא $y = 3$. שימו את הנקודה שבה $x = 3$. האם $y$ יהיה פי 3?', manip: onLine(1, 2), answer: [3, 5],
          hint: 'הציבו: $y = 3 + 2$.', success: '$y = 5$, לא $9$. הישר לא עובר בראשית, ולכן $y$ לא גדל פי כמה ש־$x$ גדל.' },
      ] },
  ],
};

// ================================================================ stair 2: what m and b say

// ask 0: m, 1: b; rev: written y = b + mx; x1, x2: two points of the line named in the question
type Read = { m: number; b: number; rev: number; ask: number; x1?: number; x2?: number };
const written = (p: Read) => (p.rev
  ? `y = ${T(p.b)} ${p.m < 0 ? '-' : '+'} ${Math.abs(p.m) === 1 ? '' : Math.abs(p.m)}x`
  : lineTex(p.m, p.b));
/** The two points of the line the question names, as TeX. */
const twoPoints = (p: Read) => [p.x1!, p.x2!].map((x) => `$(${T(x)}, ${T(p.m * x + p.b)})$`).join(' ו־');
const readModel: DiagModel<Read> = {
  // a third of the slopes are ±1 (x alone), and some equations are written with b first. Every question also names two
  // points of the line, placed so that the number asked for is never the first or the last number written (unless m and
  // b are equal): typing a number from the question is right about one time in six (src/learn/guessing.test.ts)
  params: (rnd) => {
    for (;;) {
      const m = rnd() < 0.3 ? rpick(rnd, [-1, 1]) : rnz(rnd, -5, 5);
      const b = rnd() < 0.1 ? 0 : rnz(rnd, -8, 8);
      // y = x and y = −x print no number of their own: the 0 of "(0, b)" would be the first number written
      if (b === 0 && Math.abs(m) === 1) continue;
      // a line through the origin is asked for its b: where it crosses the y-axis
      const ask = b === 0 ? 1 : rnd() < 0.5 ? 0 : 1;
      const xs = [-2, -1, 1, 2, 3];
      const x1 = rpick(rnd, xs); const x2 = rpick(rnd, xs.filter((x) => x !== x1));
      const ans = ask === 0 ? m : b;
      // the points' numbers are not the number asked for
      if ([x1, x2, m * x1 + b, m * x2 + b].some((v) => v === ans)) continue;
      return { m, b, rev: b !== 0 && rnd() < 0.4 ? 1 : 0, ask, x1: Math.min(x1, x2), x2: Math.max(x1, x2) };
    }
  },
  text: (p) => {
    const eq = `$${written(p)}$`; const pts = twoPoints(p);
    // the numbers the equation prints, in order: m is first in y = mx + b and last in y = b + mx, b the other way round;
    // m is not printed when it is ±1 (x alone), b not when it is 0. The points go before the equation when the number
    // asked for is the first it prints, after it otherwise; and "(0, b)" closes the sentence when b would be last
    const printed = (p.rev ? ['b', 'm'] : ['m', 'b']).filter((r) => (r === 'm' ? Math.abs(p.m) !== 1 : p.b !== 0));
    const answerFirst = printed[0] === (p.ask === 0 ? 'm' : 'b');
    if (p.ask === 0) {
      return answerFirst
        ? `הנקודות ${pts} נמצאות על הישר ${eq}. מה השיפוע $m$ של הישר?`
        : `הישר ${eq} עובר דרך הנקודות ${pts}. מה השיפוע $m$ של הישר?`;
    }
    return answerFirst
      ? `הנקודות ${pts} נמצאות על הישר ${eq}, שחותך את ציר $y$ בנקודה $(0, b)$. מה $b$?`
      : `הישר ${eq} חותך את ציר $y$ בנקודה $(0, b)$ ועובר דרך הנקודות ${pts}. מה $b$?`;
  },
  answer: (p) => (p.ask === 0 ? p.m : p.b),
  bugs: {
    // the step read as the intercept, or the other way round
    'm-b': (p) => (p.m === p.b ? null : p.ask === 0 ? p.b : p.m),
    // the minus in front of the number dropped
    sign: (p) => { const a = p.ask === 0 ? p.m : p.b; return a !== 0 ? -a : null; },
    // x alone read as "no slope"
    'hidden-one': (p) => (p.ask === 0 && Math.abs(p.m) === 1 ? 0 : null),
  },
  solution: (p) => [
    ...(p.rev ? [`בסדר הרגיל: $${lineTex(p.m, p.b)}$. הסימן שלפני ה־$x$ עובר איתו.`] : []),
    p.ask === 0
      ? `$m$ הוא המספר שכופל את $x$, עם הסימן שלו${Math.abs(p.m) === 1 ? ` ($${p.m < 0 ? '-x' : 'x'}$ הוא $${T(p.m)} \\cdot x$)` : ''}: $m = ${T(p.m)}$.`
      : `$b$ הוא $y$ כש־$x = 0$: $y = ${T(p.m)} \\cdot 0${plusB(p.b)} = ${T(p.b)}$, ולכן $b = ${T(p.b)}$.`,
  ],
  hint: (p) => (p.ask === 0
    ? 'איזה מספר כופל את $x$? הסימן שלפניו שייך אליו, ו־$x$ לבד הוא $1 \\cdot x$.'
    : 'הציבו $x = 0$: החלק עם $x$ נעלם. מה נשאר?'),
};

type TRead = { m: number; b: number; x0: number; dx: number; ask: number };
const tReadXs = (p: TRead) => [0, 1, 2, 3].map((i) => p.x0 + i * p.dx);
const tableReadModel: DiagModel<TRead> = {
  // the same two numbers read from a table: x may jump by 2, and the table may not start at x = 0
  params: (rnd) => {
    const m = rnz(rnd, -4, 4); const b = rnz(rnd, -6, 6);
    return rnd() < 0.5
      ? { m, b, ask: 0, dx: rnd() < 0.6 ? 2 : 1, x0: rpick(rnd, [0, 1, -2]) }
      : { m, b, ask: 1, dx: 1, x0: rpick(rnd, [1, 2, 3, -2]) };
  },
  text: (p) => `זו טבלת ערכים של פונקציה קווית $y = mx + b$. ${p.ask === 0 ? 'מה השיפוע $m$?' : 'מה $b$?'}`,
  display: (p) => { const xs = tReadXs(p); return tableTex(xs, xs.map((x) => p.m * x + p.b)); },
  answer: (p) => (p.ask === 0 ? p.m : p.b),
  bugs: {
    'm-b': (p) => (p.m === p.b ? null : p.ask === 0 ? p.b : p.m),
    // "b is where the table starts"
    'b-first': (p) => (p.ask === 1 && p.x0 !== 0 ? p.m * p.x0 + p.b : null),
    // the change between columns taken as m though x grew by 2
    'rise-only': (p) => (p.ask === 0 && p.dx !== 1 ? p.m * p.dx : null),
  },
  solution: (p) => {
    const y0 = p.m * p.x0 + p.b;
    if (p.ask === 0) {
      return [
        `כש־$x$ גדל ב־$${p.dx}$ (מ־$${T(p.x0)}$ ל־$${T(p.x0 + p.dx)}$), $y$ משתנה ב־$${T(p.m * p.dx)}$.`,
        p.dx === 1 ? `זה צעד אחד של $x$, ולכן $m = ${T(p.m)}$.` : `$m$ הוא השינוי בצעד אחד, חצי מזה: $m = \\frac{${T(p.m * p.dx)}}{2} = ${T(p.m)}$.`,
      ];
    }
    return [
      `הצעד: כש־$x$ גדל ב־1, $y$ משתנה ב־$${T(p.m)}$.`,
      p.x0 > 0
        ? `$b$ הוא $y$ כש־$x = 0$. מ־$x = ${p.x0}$ חוזרים ${p.x0 === 1 ? 'צעד אחד' : `$${p.x0}$ צעדים`} אחורה: $${T(y0)} - ${p.x0} \\cdot ${T(p.m, true)} = ${T(p.b)}$.`
        : `$b$ הוא $y$ כש־$x = 0$, ובטבלה יש עמודה כזאת: $b = ${T(p.b)}$.`,
    ];
  },
  hint: (p) => (p.ask === 0
    ? 'בכמה $x$ גדל מעמודה לעמודה? $m$ הוא השינוי ב־$y$ כש־$x$ גדל ב־1 בדיוק.'
    : '$b$ הוא $y$ כש־$x = 0$. מצאו את העמודה הזאת, או חזרו אליה בצעדים.'),
};

const stair2: StairContent = {
  skill: 'line:2', topic: 'line', level: 2, title: 'מה אומרים m ו־b',
  objectives: [
    'לזהות במשוואה $y = mx + b$ את השיפוע $m$ ואת $b$, גם כשהמשוואה כתובה בסדר אחר.',
    'להבין ש־$b$ הוא $y$ כש־$x = 0$: המקום שבו הישר חותך את ציר $y$.',
    'להבין ש־$m$ הוא הצעד, כמה הישר עולה או יורד בכל צעד ימינה, ולבנות ישר לפי המשוואה.',
  ],
  idea: '$b$ הוא נקודת ההתחלה: $y$ כש־$x = 0$, שם הישר חותך את ציר $y$. $m$ הוא הצעד: בכל צעד ימינה הישר עולה $m$, או יורד כש־$m$ שלילי.',
  why: [
    'כש־$x = 0$, החלק $mx$ שווה $0$, ונשאר $y = b$. לכן הנקודה $(0, b)$ תמיד על הישר, והיא על ציר $y$.',
    'כש־$x$ גדל ב־1, רק $mx$ משתנה, והוא משתנה ב־$m$. לכן מכל נקודה על הישר, צעד ימינה ו־$m$ למעלה מחזירים לישר.',
    'לכן שינוי של $b$ מזיז את כל הישר למעלה או למטה בלי לשנות את השיפוע, ושינוי של $m$ מסובב את הישר סביב $(0, b)$.',
  ],
  alt: [
    'חשבו על קופת חיסכון: $b$ הוא הסכום שיש בה היום, ו־$m$ הוא כמה מוסיפים בכל שבוע. $y = 20x + 50$: מתחילים ב־$50$ ומוסיפים $20$ בשבוע. אם מוציאים כל שבוע, $m$ שלילי.',
    'שאלו שתי שאלות על כל משוואה: "מה $y$ כש־$x = 0$?" זה $b$. "בכמה $y$ משתנה כש־$x$ גדל ב־1?" זה $m$. השאלות עובדות גם כשהמשוואה כתובה בסדר אחר, כמו $y = 4 - 3x$.',
  ],
  discover: [
    { kind: 'say', fig: plane({ lines: [{ m: 3, b: -2 }], riseRun: { x: 1, run: 1 }, points: [P('(0, b)', 0, -2)], words: [{ at: [4.2, 2.5], text: 'm = 3' }], anim: true }), mood: 'happy', text: 'בכל ישר יש שני מספרים שקובעים הכול: $m$ ו־$b$. נבנה ישר ונגלה מה כל אחד מהם עושה.', display: 'y = mx + b' },
    { kind: 'explore', text: 'בבונה הישר יש שתי נקודות. הנקודה שעל ציר $y$ קובעת את $b$. הזיזו אותה כך שהישר יחתוך את ציר $y$ ב־$3$.', manip: builder(1, 0), answer: { m: 1, b: 3 },
      hint: 'גררו את הנקודה שעל ציר $y$ למעלה, או לחצו על הכפתור של $b$.',
      success: 'המשוואה עכשיו $y = x + 3$. כל הישר זז למעלה, והשיפוע שלו לא השתנה.' },
    { kind: 'predict', fig: plane({ lines: [{ m: 2, b: -4 }], words: [{ at: [-3.5, 2], text: 'y = 2x − 4', tone: 'brand' }] }), text: 'הישר $y = 2x - 4$. איפה הוא חותך את ציר $y$?', choices: ['$(0, -4)$', '$(0, 2)$', '$(-4, 0)$'], answer: 0,
      why: 'על ציר $y$ מתקיים $x = 0$. מציבים: $y = 2 \\cdot 0 - 4 = -4$. החלק עם $x$ נעלם, ונשאר $b$.',
      wrongWhy: { 1: '$2$ הוא המספר שכופל את $x$, השיפוע. הוא לא אומר איפה הישר חותך את ציר $y$.', 2: '$(-4, 0)$ נמצאת על ציר $x$. על ציר $y$ ה־$x$ הוא $0$.' } },
    { kind: 'rule', fig: plane({ lines: [{ m: 2, b: -4 }], points: [P('(0, b)', 0, -4)], words: [{ at: [-3.5, 2], text: 'y = 2x − 4', tone: 'brand' }] }), text: '$b$ הוא $y$ כש־$x = 0$. הישר חותך את ציר $y$ בנקודה $(0, b)$.', display: 'y = m \\cdot 0 + b = b',
      why: 'על ציר $y$ כל הנקודות הן עם $x = 0$. כש־$x = 0$ גם $mx = 0$, ונשאר $y = b$.' },
    { kind: 'explore', text: 'עכשיו הנקודה השנייה: היא תמיד צעד אחד ימינה מהראשונה. בנו ישר שחותך את ציר $y$ ב־$1$ ועולה $2$ בכל צעד ימינה.', manip: builder(0, 1), answer: { m: 2, b: 1 },
      hint: 'השאירו את הנקודה שעל ציר $y$ ב־$1$, והרימו את הנקודה השנייה 2 משבצות מעליה.',
      success: 'המשוואה: $y = 2x + 1$. המספר שלפני $x$ הוא המדרגה: צעד ימינה, 2 למעלה.' },
    { kind: 'predict', fig: plane({ lines: [{ m: 2, b: 1 }], words: [{ at: [-3.4, 2.6], text: 'y = 2x + 1', tone: 'brand' }, { at: [3.6, -2], text: 'm = 2' }, { at: [3.6, -3.2], text: 'b = 1' }] }), text: 'מה יקרה לישר אם נשנה את $m$ מ־$2$ ל־$-2$, ואת $b$ נשאיר $1$?',
      choices: ['כל הישר יזוז למטה', 'הישר יסתובב סביב $(0, 1)$ ויירד משמאל לימין', 'שום דבר: רק הסימן השתנה'], answer: 1,
      why: '$b$ לא השתנה, ולכן הישר עדיין עובר ב־$(0, 1)$. עם $m = -2$, בכל צעד ימינה יורדים 2.',
      wrongWhy: { 0: 'הזזה של כל הישר למעלה או למטה היא שינוי של $b$. כאן משתנה $m$.', 2: 'הסימן של $m$ הוא הכיוון: פלוס עולה, מינוס יורד.' } },
    { kind: 'explore', text: 'בדקו: בנו את $y = -2x + 1$.', manip: builder(2, 1), answer: { m: -2, b: 1 },
      hint: 'רק $m$ משתנה. הורידו את הנקודה הימנית עד שהיא 2 משבצות מתחת לנקודה שעל ציר $y$.',
      success: 'הישר יורד משמאל לימין: $m$ שלילי, פונקציה יורדת. והוא עדיין עובר ב־$(0, 1)$.' },
    { kind: 'rule', fig: plane({ lines: [{ m: 2, b: 1 }, { m: -2, b: 1 }], words: [{ at: [4, 3.5], text: 'm = 2', tone: 'brand' }, { at: [-4.2, 3.5], text: 'm = −2', tone: 'alt' }] }), text: '$m$ הוא השיפוע: כמה $y$ משתנה בכל צעד ימינה. $m > 0$: הישר עולה. $m < 0$: הישר יורד. $m = 0$: ישר אופקי.', display: 'y = mx + b',
      why: 'כש־$x$ גדל ב־1, רק החלק $mx$ משתנה, ובדיוק ב־$m$. לכן מכל נקודה על הישר, צעד ימינה ו־$m$ למעלה מחזירים לישר. ו־$b$ רק מזיז את כל הישר למעלה או למטה.' },
    { kind: 'predict', fig: plane({ lines: [{ m: -3, b: 5 }], words: [{ at: [3.4, 4.6], text: 'y = 5 − 3x', tone: 'brand' }, { at: [3.4, 3.2], text: 'm = ?' }] }), text: 'המשוואה כתובה בסדר אחר: $y = 5 - 3x$. מה $m$?', choices: ['$5$', '$-3$', '$3$'], answer: 1,
      why: 'השיפוע הוא המספר שכופל את $x$, עם הסימן שלפניו: $-3$. אפשר לכתוב $y = -3x + 5$, ואז רואים ש־$b = 5$.',
      wrongWhy: { 0: '$5$ הוא המספר בלי $x$: זה $b$. הסדר לא משנה מי מהם $m$.', 2: 'לפני $3x$ כתוב מינוס, והוא שייך לשיפוע: $m = -3$.' } },
    { kind: 'explore', text: 'נסו לבד: בנו את $y = 4 - x$.', manip: builder(1, 0), answer: { m: -1, b: 4 },
      hint: 'קודם $b$: המספר בלי $x$ הוא $4$. אחר כך $m$: $-x$ הוא $-1 \\cdot x$.',
      success: '$y = -x + 4$: חותך את ציר $y$ ב־$4$ ויורד 1 בכל צעד ימינה.' },
    // the teacher's "ישרים מקבילים לצירים" (the council's round 3)
    { kind: 'rule', fig: plane({ lines: [{ m: 0, b: 3, label: 'y = 3' }], points: [P('(−3, 3)', -3, 3), P('(4, 3)', 4, 3)], segments: [[[-2, -6], [-2, 6]]], words: [{ at: [-3.4, -4.6], text: 'x = −2' }] }), text: 'ישר המקביל לציר $x$: לכל הנקודות שלו אותו שיעור $y$, והמשוואה שלו $y = k$ (השיפוע $0$). ישר המקביל לציר $y$: לכל הנקודות שלו אותו שיעור $x$, והמשוואה שלו $x = k$.', display: 'y = k \\qquad x = k',
      why: 'ב־$y = k$ אין $x$: מה שלא יהיה $x$, ה־$y$ הוא $k$, וזה קו אופקי. ישר $x = k$ אינו גרף של פונקציה: לאותו $x$ יש בו הרבה ערכי $y$.' },
  ],
  examples: [
    { problem: 'מה השיפוע $m$ של הישר $y = 7 - 2x$? בדרך נמצא גם איפה הוא חותך את ציר $y$.', answer: -2, check: '(7 - 2 * 1) - (7 - 2 * 0)',
      fig: { type: 'coord', range: 8, lines: [{ m: -2, b: 7, label: 'y = 7 − 2x' }], points: [{ x: 0, y: 7, label: '' }], words: [{ at: [-5, 6.6], text: 'm = ?' }] },
      steps: [
        { action: 'כותבים את המשוואה בסדר $y = mx + b$.', why: 'בחיבור הסדר לא משנה. המינוס שלפני $2x$ עובר איתו.', result: 'y = -2x + 7' },
        { action: '$m$ הוא המספר שכופל את $x$, עם הסימן.', why: 'זה הצעד: בכל צעד ימינה $y$ משתנה ב־$-2$, כלומר יורד 2.', result: 'm = -2', value: '-2' },
        { action: '$b$ הוא $y$ כש־$x = 0$.', why: 'כש־$x = 0$ החלק $-2x$ נעלם ונשאר $7$. הישר חותך את ציר $y$ ב־$(0, 7)$.', result: 'y = 7 - 2 \\cdot 0 = 7', calc: { expr: '7 - 2 * 0', value: 7 } },
        { action: 'בודקים בצעד אחד ימינה, $x = 1$.', why: 'מ־$(0, 7)$ צעד ימינה ויורדים 2: צריך לקבל $5$.', result: 'y = 7 - 2 \\cdot 1 = 5', calc: { expr: '7 - 2 * 1', value: 5 } },
      ] },
    { problem: 'גובה של נר בס״מ נמדד כל שעתיים, והוא יורד בקצב קבוע. בכמה ס״מ משתנה הגובה בכל שעה? (מה $m$?)', display: tableTex([0, 2, 4], [24, 18, 12]), answer: -3, check: '(18 - 24) / 2',
      steps: [
        { action: 'קוראים את $b$: הגובה כש־$x = 0$.', why: 'זה הגובה ברגע ההדלקה, הנקודה שבה הישר חותך את ציר $y$.', result: 'b = 24' },
        { action: 'מחשבים את השינוי בין שתי עמודות.', why: 'מ־$x = 0$ ל־$x = 2$ הנר התקצר.', result: '18 - 24 = -6', calc: { expr: '18 - 24', value: -6 },
          fig: { type: 'sgraph', x: { max: 8, step: 1, label: 'זמן', unit: 'שעות' }, y: { max: 24, step: 2, every: 3, label: 'גובה', unit: 'ס״מ' }, series: [{ pts: [[0, 24], [2, 18], [4, 12]], dots: true }], riseRun: { from: 0, to: 2 } } },
        { action: 'מחלקים במספר השעות.', why: '$m$ הוא השינוי בשעה אחת. $-6$ הוא השינוי בשעתיים, ולכן בשעה אחת $-3$.', result: 'm = \\frac{-6}{2} = -3', value: '-6 / 2' },
        { action: 'בודקים בעמודה האחרונה.', why: 'לפי $y = -3x + 24$, אחרי 4 שעות: $24 - 12 = 12$. מתאים לטבלה.', result: '-3 \\cdot 4 + 24 = 12', calc: { expr: '-3 * 4 + 24', value: 12 } },
      ] },
  ],
  together: [
    { problem: 'נמצא יחד את $m$ ואת $b$ של הישר.', display: 'y = -x - 2',
      steps: [
        { prompt: 'מה $b$?', choices: [
          { text: '$-2$', ok: true, feedback: 'נכון: כש־$x = 0$ נשאר $-2$.' },
          { text: '$2$', ok: false, misc: 'sign', feedback: 'הסימן שייך למספר: $- 2$ פירושו $b = -2$. הישר חותך את ציר $y$ מתחת לראשית.' },
          { text: '$-1$', ok: false, feedback: '$-1$ הוא המספר שכופל את $x$: זה $m$.' },
        ], hints: ['מה $y$ כש־$x = 0$?', '$y = -0 - 2 = -2$, ולכן $b = -2$.'], done: '$b = -2$: הישר עובר ב־$(0, -2)$.', fig: plane({ points: [P('(0, −2)', 0, -2)] }) },
        { prompt: 'מה $m$?', choices: [
          { text: '$-1$', ok: true, feedback: 'נכון: $-x$ הוא $-1 \\cdot x$.' },
          { text: '$0$', ok: false, misc: 'hidden-one', feedback: 'לפני $x$ לא כתוב מספר, אבל $-x$ הוא $-1 \\cdot x$. שיפוע $0$ היה ישר אופקי.' },
          { text: '$1$', ok: false, misc: 'sign', feedback: 'המינוס שלפני $x$ שייך לשיפוע.' },
        ], hints: ['איזה מספר כופל את $x$ ב־$-x$?', '$-x = -1 \\cdot x$, ולכן $m = -1$: יורדים 1 בכל צעד ימינה.'], done: '$m = -1$' },
      ],
      final: { prompt: 'צעד אחד ימינה מ־$(0, b)$: מה $y$ בנקודה של הישר שבה $x = 1$?', answer: -3, check: '-1 * 1 - 2', hints: ['מתחילים ב־$b = -2$ ועושים צעד אחד של $m$.', '$-2 + (-1) = -3$.'] } },
    { problem: 'הטבלה לא מתחילה ב־$x = 0$. נמצא את $b$.', display: tableTex([1, 2, 3, 4], [5, 8, 11, 14]),
      steps: [
        { prompt: 'מה הצעד, $m$?', choices: [
          { text: '$3$', ok: true, feedback: 'נכון: בכל צעד של $x$, $y$ גדל ב־3.' },
          { text: '$5$', ok: false, feedback: '$5$ הוא ה־$y$ הראשון, לא השינוי. השינוי הוא $8 - 5$.' },
          { text: '$1$', ok: false, feedback: '$1$ הוא השינוי ב־$x$. השיפוע הוא השינוי ב־$y$ לכל צעד של $x$.' },
        ], hints: ['בכמה $y$ גדל מעמודה לעמודה?', '$8 - 5 = 3$ וגם $11 - 8 = 3$.'], done: '$m = 3$', fig: { type: 'sgraph', x: { max: 5, step: 1, label: 'x' }, y: { max: 15, step: 1, every: 3, label: 'y' }, series: [{ pts: [[1, 5], [2, 8], [3, 11], [4, 14]], dots: true }], riseRun: { from: 1, to: 2 } } },
        { prompt: 'איפה $b$?', choices: [
          { text: 'הוא $y$ כש־$x = 0$, עמודה אחת לפני הטבלה', ok: true, feedback: 'נכון: $b$ הוא הערך ב־$x = 0$, גם כשהטבלה לא מראה אותו.' },
          { text: 'הוא $5$, הערך הראשון בטבלה', ok: false, misc: 'b-first', feedback: '$5$ הוא $y$ כש־$x = 1$. $b$ הוא $y$ כש־$x = 0$.' },
          { text: 'אין דרך לדעת', ok: false, feedback: 'יש: הצעד קבוע, ולכן אפשר ללכת צעד אחורה.' },
        ], hints: ['באיזה $x$ הישר חותך את ציר $y$?', 'ב־$x = 0$, צעד אחד לפני $x = 1$. מורידים צעד אחד של 3.'], done: '$b$ הוא $y$ כש־$x = 0$.' },
      ],
      final: { prompt: 'מה $b$?', answer: 2, check: '5 - 3', hints: ['מ־$x = 1$ חוזרים צעד אחד: מורידים $3$.', '$5 - 3 = 2$, ולכן $y = 3x + 2$.'] } },
  ],
  diag: readModel,
  transfer: tableReadModel,
  misconceptions: [
    { id: 'm-b', title: 'התבלבלו בין $m$ ל־$b$',
      cause: 'יש במשוואה שני מספרים, וקשה לזכור מי הצעד ומי ההתחלה, בעיקר כשהמשוואה כתובה בסדר אחר.',
      explain: [
        '$m$ הוא תמיד המספר שצמוד ל־$x$: כמה עולים בכל צעד ימינה.',
        '$b$ הוא המספר בלי $x$: $y$ כש־$x = 0$, הנקודה על ציר $y$.',
        'ב־$y = 5 + 2x$: $m = 2$ ו־$b = 5$, בלי קשר למי כתוב ראשון.',
      ],
      remedy: [
        { kind: 'explore', text: 'בנו את $y = 1 + 3x$. קודם את הנקודה שעל ציר $y$, ואחר כך את המדרגה.', manip: builder(1, 0), answer: { m: 3, b: 1 },
          hint: '$b$ הוא המספר בלי $x$: $1$. $m$ הוא המספר שצמוד ל־$x$: $3$.', success: 'הישר חותך את ציר $y$ ב־$1$ ועולה 3 בכל צעד ימינה: $y = 3x + 1$.' },
        { kind: 'predict', text: 'ב־$y = -4 + 6x$, מה $m$?', choices: ['$-4$', '$6$'], answer: 1,
          why: '$6$ צמוד ל־$x$, ולכן $m = 6$. $-4$ הוא $b$, אף שהוא כתוב ראשון.' },
      ] },
    { id: 'sign', title: 'הסימן של $m$ או של $b$ הלך לאיבוד',
      cause: 'הסימן כתוב לפני המספר, ולפעמים רחוק מה־$x$ (כמו ב־$y = 7 - 2x$), וקל לקרוא רק את המספר.',
      explain: [
        'הסימן שלפני מספר שייך למספר. ב־$y = 7 - 2x$ השיפוע הוא $-2$, וב־$y = 3x - 5$, $b = -5$.',
        'בדיקה בגרף: ישר שיורד משמאל לימין, השיפוע שלו שלילי. ישר שחותך את ציר $y$ מתחת לראשית, ה־$b$ שלו שלילי.',
      ],
      remedy: [
        { kind: 'explore', text: 'בנו את $y = 2 - 3x$.', manip: builder(3, 2), answer: { m: -3, b: 2 },
          hint: 'לפני $3x$ יש מינוס, ולכן הישר יורד. הורידו את הנקודה הימנית.', success: '$m = -3$: יורדים 3 בכל צעד ימינה. המינוס הפך את הכיוון.' },
        { kind: 'predict', text: 'ב־$y = 4x - 6$, איפה הישר חותך את ציר $y$?', choices: ['$(0, 6)$', '$(0, -6)$'], answer: 1,
          why: 'כש־$x = 0$: $y = 0 - 6 = -6$. הסימן הולך עם המספר.' },
      ] },
    { id: 'hidden-one', title: 'חשבו שכש־$x$ לבד, השיפוע הוא $0$',
      cause: 'כשלא כתוב מספר לפני $x$ נראה כאילו אין שם כלום. אבל $x$ לבד הוא פעם אחת $x$.',
      explain: [
        '$x = 1 \\cdot x$, ולכן ב־$y = x + 2$ השיפוע הוא $1$, וב־$y = 4 - x$ השיפוע הוא $-1$.',
        'שיפוע $0$ הוא ישר אופקי, כמו $y = 2$: שם $y$ לא משתנה בכלל.',
      ],
      remedy: [
        { kind: 'explore', text: 'בנו את $y = x + 2$.', manip: builder(0, 2), answer: { m: 1, b: 2 },
          hint: 'כמה עולים בצעד ימינה? $x$ הוא $1 \\cdot x$.', success: 'הישר עולה 1 בכל צעד. עם $m = 0$ הוא היה אופקי.' },
        { kind: 'predict', text: 'ב־$y = 5 - x$, מה $m$?', choices: ['$0$', '$-1$', '$5$'], answer: 1,
          why: '$-x = -1 \\cdot x$. הישר יורד 1 בכל צעד ימינה.' },
      ] },
    { id: 'b-first', title: 'לקחו את ה־$y$ הראשון בטבלה בתור $b$',
      cause: 'קוראים ל־$b$ "ערך ההתחלה", ואז נדמה שזה הערך הראשון בטבלה. אבל ההתחלה היא $x = 0$, לא העמודה הראשונה.',
      explain: [
        '$b$ הוא $y$ כש־$x = 0$. אם הטבלה מתחילה ב־$x = 2$, חוזרים שני צעדים אחורה.',
        'למשל $x = 2, 3, 4$ ו־$y = 7, 10, 13$: הצעד $3$, ולכן ב־$x = 0$: $7 - 2 \\cdot 3 = 1$. $b = 1$, לא $7$.',
      ],
      remedy: [
        { kind: 'predict', text: 'מה $b$ של הפונקציה בטבלה?', display: tableTex([1, 2, 3], [1, 3, 5]), choices: ['$1$', '$-1$', '$2$'], answer: 1,
          why: 'בכל צעד $y$ גדל ב־2. צעד אחד אחורה מ־$x = 1$: $1 - 2 = -1$.',
          wrongWhy: { 0: '$1$ הוא $y$ כש־$x = 1$. $b$ הוא $y$ כש־$x = 0$.', 2: '$2$ הוא הצעד, $m$.' } },
        { kind: 'explore', text: 'זה הגרף של אותה טבלה. שימו את הנקודה שבה הישר חותך את ציר $y$.', manip: onLine(2, -1, 'b'), answer: [0, -1],
          hint: 'על ציר $y$, $x = 0$. מ־$(1, 1)$ לכו צעד שמאלה על הישר.', success: 'הישר חותך את ציר $y$ ב־$(0, -1)$: $b = -1$.' },
      ] },
    { id: 'rise-only', title: 'לקחו את השינוי ב־$y$ כשיפוע, בלי לחלק בשינוי ב־$x$',
      cause: 'כש־$x$ בטבלה קופץ ב־2, השינוי ב־$y$ בין עמודות הוא של שני צעדים, לא של צעד אחד.',
      explain: [
        '$m$ הוא השינוי ב־$y$ כש־$x$ גדל ב־1 בדיוק.',
        'אם $x$ גדל ב־2 ו־$y$ גדל ב־6, אז בכל צעד של 1 הוא גדל ב־$\\frac{6}{2} = 3$.',
      ],
      remedy: [
        { kind: 'predict', text: 'כאן $x$ קופץ ב־2. מה $y$ כש־$x = 1$?', display: tableTex([0, 2, 4], [-5, -1, 3]), choices: ['$-3$', '$-1$', '$3$'], answer: 0,
          why: 'באמצע הדרך מ־$x = 0$ ל־$x = 2$, $y$ עובר חצי מהשינוי: מ־$-5$ עולים 2 ל־$-3$. לכן $m = 2$, לא $4$.' },
        { kind: 'explore', text: 'זה הגרף של הטבלה. מ־$(0, -5)$ זוזו צעד אחד ימינה ושימו נקודה על הישר.', manip: onLine(2, -5), answer: [1, -3],
          hint: 'צעד ימינה מביא ל־$x = 1$. כמה משבצות למעלה הישר?', success: 'צעד ימינה, 2 למעלה: $m = 2$. בטבלה $y$ גדל ב־4, אבל על שני צעדים.' },
      ] },
    { id: 'sign-from-b', title: 'קבעו עולה או יורדת לפי $b$ ולא לפי $m$',
      cause: 'כש־$b$ שלילי הישר מתחיל מתחת לראשית, וזה נראה כמו "יורד". אבל הכיוון נקבע רק לפי הצעד, $m$.',
      explain: [
        '$b$ אומר איפה הישר חותך את ציר $y$: גבוה או נמוך. הוא לא משנה את הכיוון.',
        '$m$ אומר מה קורה בכל צעד ימינה: $m > 0$ עולה, $m < 0$ יורדת. $y = 2x - 5$ עולה, אף ש־$b$ שלילי.',
      ],
      remedy: [
        { kind: 'explore', text: 'בנו את $y = 2x - 5$ ובדקו אם הוא עולה.', manip: builder(0, -5), answer: { m: 2, b: -5 },
          hint: '$b = -5$ כבר במקום. עכשיו צעד ימינה ו־2 למעלה.', success: 'הישר מתחיל נמוך, אבל עולה 2 בכל צעד ימינה: פונקציה עולה.' },
        { kind: 'predict', text: 'הפונקציה $y = -3x + 4$ היא:', choices: ['עולה', 'יורדת'], answer: 1,
          why: 'מסתכלים רק על $m = -3$: שלילי, ולכן יורדת. ה־$4$ רק אומר שהיא חותכת את ציר $y$ גבוה.' },
      ] },
  ],
};

// ================================================================ stair 3: slope from the graph, in stairs

type Steps = { run: number; rise: number };
const stepsModel: DiagModel<Steps> = {
  // a slope such as -2/3 is typed exactly or rounded right (-0.67), as the stairs' exercises (lf3, lf4): never cut off
  // (-0.66). The three models after this one are precise too (the council's round 4, lineSlopes.test.ts)
  precise: true,
  // a stair as the student counts it on the grid: run squares right, then rise squares up (or down)
  params: (rnd) => {
    const run = rpick(rnd, [1, 2, 2, 3, 3, 4]);
    let rise = rnz(rnd, -6, 6);
    while (Math.abs(rise) === run) rise = rnz(rnd, -6, 6);
    return { run, rise };
  },
  text: (p) => `מנקודה על הישר הולכים ${p.run === 1 ? 'צעד אחד' : `$${p.run}$ צעדים`} ימינה, ואז ${p.rise > 0 ? 'עולים' : 'יורדים'} ${Math.abs(p.rise) === 1 ? 'משבצת אחת' : `$${Math.abs(p.rise)}$ משבצות`} וחוזרים בדיוק לישר. מה השיפוע של הישר?`,
  display: (p) => `\\rightarrow ${p.run} \\qquad ${p.rise > 0 ? '\\uparrow' : '\\downarrow'} ${Math.abs(p.rise)}`,
  answer: (p) => p.rise / p.run,
  bugs: {
    inverse: (p) => p.run / p.rise,
    sign: (p) => -p.rise / p.run,
    'rise-only': (p) => (p.run > 1 ? p.rise : null),
  },
  solution: (p) => [
    p.rise > 0 ? `השינוי ב־$y$: עלייה של $${p.rise}$.` : `השינוי ב־$y$: ירידה של $${-p.rise}$, כלומר $${p.rise}$.`,
    `מחלקים במספר הצעדים ימינה: $m = ${fracEq(p.rise, p.run)}$.`,
  ],
  hint: () => 'השיפוע הוא כמה $y$ משתנה בצעד אחד ימינה: השינוי ב־$y$ חלקי מספר הצעדים ימינה. ירידה היא שינוי שלילי.',
};

type Story3 = { k: number; run: number; rise: number };
const slopeStoryModel: DiagModel<Story3> = {
  precise: true,
  // the same stair in a story: a path that climbs, a tank that empties
  params: (rnd) => {
    if (rnd() < 0.5) return { k: 0, run: rpick(rnd, [4, 5, 6, 8, 10, 12]), rise: rint(rnd, 1, 3) };
    // litres per minute from friendly rates, so the answer is a whole number or a half
    let run = 2; let rate = 0.5;
    do { run = rint(rnd, 2, 6); rate = rpick(rnd, [0.5, 1.5, 2, 2.5, 3, 4]); } while (!Number.isInteger(rate * run));
    return { k: 1, run, rise: -rate * run };
  },
  text: (p) => (p.k === 0
    ? `שביל בפארק עולה $${p.rise}$ ${p.rise === 1 ? 'מטר' : 'מטרים'} על כל $${p.run}$ מטרים אופקיים. בגרף של הגובה לפי המרחק האופקי, מה השיפוע של השביל?`
    : `מכל מים מתרוקן בקצב קבוע: בכל $${p.run}$ דקות יוצאים ממנו ${p.rise === -1 ? 'ליטר אחד' : `$${-p.rise}$ ליטרים`}. בגרף של כמות המים (בליטרים) לפי הזמן (בדקות), מה השיפוע?`),
  answer: (p) => p.rise / p.run,
  bugs: {
    inverse: (p) => p.run / p.rise,
    sign: (p) => (p.k === 1 ? -p.rise / p.run : null),
    'rise-only': (p) => p.rise,
  },
  solution: (p) => (p.k === 0
    ? [`בכל $${p.run}$ מטרים ימינה הגרף עולה $${p.rise}$.`, `השיפוע הוא העלייה לכל מטר אופקי: $m = ${fracEq(p.rise, p.run)}$.`]
    : [`הכמות יורדת, ולכן השינוי ב־$y$ שלילי: $${T(p.rise)}$ ליטרים בכל $${p.run}$ דקות.`, `השיפוע הוא השינוי בדקה אחת: $m = ${fracEq(p.rise, p.run)}$ ליטרים לדקה.`]),
  hint: (p) => (p.k === 0 ? 'השיפוע הוא כמה השביל עולה על כל מטר אחד ימינה.' : 'בכמה ליטרים משתנה הכמות בכל דקה? כשהכמות יורדת, השינוי שלילי.'),
};

const stair3: StairContent = {
  skill: 'line:3', topic: 'line', level: 3, title: 'שיפוע מהגרף: מדרגות',
  objectives: [
    'למצוא שיפוע של ישר מהגרף בעזרת מדרגה: כמה ימינה, וכמה למעלה או למטה.',
    'להבין למה מחלקים את העלייה במספר הצעדים ימינה, ולמצוא גם שיפוע שהוא שבר.',
    'לזהות שיפוע שלילי בישר יורד, ולדעת שכל מדרגה על הישר נותנת אותו שיפוע.',
  ],
  idea: 'שיפוע מהגרף הוא מדרגה: מנקודה על הישר הולכים ימינה, ואז עולים או יורדים עד שחוזרים לישר. השיפוע הוא העלייה חלקי הצעדים ימינה, וירידה נספרת כשלילית.',
  why: [
    'השיפוע הוא כמה $y$ משתנה בצעד אחד ימינה. כשהמדרגה ארוכה יותר, מחלקים את העלייה במספר הצעדים, וכך יודעים כמה עולים בצעד אחד.',
    'כל המדרגות על אותו ישר דומות: מדרגה כפולה היא פי 2 ימינה ופי 2 למעלה. לכן היחס, השיפוע, יוצא אותו דבר בכל מקום על הישר.',
    'כשהולכים ימינה ויורדים, $y$ קטן, והשינוי שלילי. לכן לישר שיורד משמאל לימין יש שיפוע שלילי.',
  ],
  alt: [
    'חשבו על מדרגות אמיתיות: מדרגה גבוהה וקצרה היא תלולה. השיפוע משווה את הגובה של המדרגה לעומק שלה.',
    'אפשר לקרוא את השיפוע כמו מהירות: כמה משבצות למעלה על כל משבצת ימינה. $\\frac{2}{3}$ אומר "2 למעלה על כל 3 ימינה", כלומר $\\frac{2}{3}$ משבצת לכל צעד.',
    'את הסימן רואים לפני שסופרים: קוראים את הגרף משמאל לימין. עולה: חיובי. יורד: שלילי. אופקי: אפס.',
  ],
  discover: [
    { kind: 'say', fig: plane({ lines: [{ m: 0.5, b: 1 }], riseRun: { x: 0, run: 2 }, anim: true }), mood: 'happy', text: 'שיפוע אומר כמה ישר תלול. על משבצות מודדים אותו כמו מדרגות: הולכים ימינה, ואז עולים או יורדים עד שחוזרים לישר.' },
    { kind: 'explore', text: 'הישר בגרף עובר בראשית, $(0, 0)$. זוזו משם צעד אחד ימינה, ואז עלו עד שאתם שוב על הישר. שימו שם נקודה.', manip: onLine(3, 0), answer: [1, 3],
      hint: 'צעד ימינה מביא ל־$x = 1$. עכשיו עלו משבצת אחר משבצת עד שהנקודה יושבת על הישר.',
      success: 'צעד אחד ימינה, 3 למעלה. המדרגה של הישר הזה היא 3, וזה השיפוע שלו: $m = 3$.' },
    { kind: 'predict', fig: plane({ lines: [{ m: -2, b: 3 }], segments: [[[0, 3], [1, 3]], [[1, 3], [1, 1]]] }), text: 'ישר אחר יורד משמאל לימין. מנקודה עליו זזים צעד ימינה, וצריך לרדת 2 משבצות כדי לחזור אליו. מה השיפוע?', choices: ['$2$', '$-2$', '$\\frac{1}{2}$'], answer: 1,
      why: 'ירידה היא שינוי שלילי ב־$y$: בכל צעד ימינה $y$ משתנה ב־$-2$. לכן $m = -2$. ישר שיורד משמאל לימין, השיפוע שלו שלילי.',
      wrongWhy: { 0: 'המדרגה יורדת. ירידה של 2 היא שינוי של $-2$.', 2: 'השיפוע הוא כמה עולים או יורדים בצעד ימינה, לא כמה ימינה בכל משבצת למטה.' } },
    { kind: 'explore', text: 'הנה ישר יורד. מהנקודה $(0, 4)$ שעליו עשו מדרגה כפולה: 2 צעדים ימינה, ואז רדו עד הישר.', manip: onLine(-2, 4), answer: [2, 0],
      hint: 'אחרי 2 צעדים ימינה אתם ב־$x = 2$. רדו משבצת אחר משבצת עד הישר.',
      success: '2 ימינה, 4 למטה. בכל צעד ימינה יורדים 2: $m = \\frac{-4}{2} = -2$.' },
    { kind: 'predict', fig: plane({ lines: [{ m: 2 / 3, b: -1 }], segments: [[[0, -1], [1, -1]], [[1, -1], [1, -1 / 3]]] }), text: 'בישר הבא יש בעיה: אחרי צעד אחד ימינה הישר עובר באמצע משבצת, לא בפינה. מה עושים?',
      choices: ['ממשיכים ימינה עד שהישר עובר בפינה של משבצת, ושם סופרים', 'מעגלים, ואומרים שהשיפוע 1', 'אומרים שאין לו שיפוע'], answer: 0,
      why: 'שיפוע הוא יחס: כמה עולים לעומת כמה זזים ימינה. אפשר למדוד מדרגה גדולה, ואז לחלק אותה לצעדים.',
      wrongWhy: { 1: 'עיגול משנה את הישר. אפשר למצוא את השיפוע בדיוק: ממשיכים עד פינה.', 2: 'לכל ישר שאינו אנכי יש שיפוע. כאן רק צריך מדרגה גדולה יותר.' } },
    { kind: 'explore', text: 'הישר עובר ב־$(0, -1)$. זוזו משם 3 צעדים ימינה, ואז עלו עד הישר.', manip: onLine(2 / 3, -1), answer: [3, 1],
      hint: 'אחרי 3 צעדים ימינה הישר עובר בדיוק בפינה של משבצת. כמה משבצות למעלה?',
      success: '3 ימינה, 2 למעלה. בכל צעד ימינה הישר עולה רק $\\frac{2}{3}$ משבצת: $m = \\frac{2}{3}$.' },
    { kind: 'rule', fig: THIRDS, text: 'השיפוע מהגרף: בוחרים שתי נקודות על הישר בפינות של משבצות, וסופרים את המדרגה ביניהן. השיפוע הוא העלייה חלקי הצעדים ימינה. ירידה נספרת כמספר שלילי.', display: 'm = \\frac{\\uparrow}{\\rightarrow}',
      why: 'השיפוע הוא כמה $y$ משתנה בצעד אחד ימינה. אם ב־3 צעדים עולים 2, אז בכל צעד עולים שליש מזה: $\\frac{2}{3}$.' },
    { kind: 'predict', fig: plane({ lines: [{ m: 2 / 3, b: -1 }], points: [P('(0, −1)', 0, -1)], segments: [[[0, -1], [6, -1]]] }), text: 'על אותו ישר, מ־$(0, -1)$ הולכים 6 צעדים ימינה במקום 3. כמה צריך לעלות כדי לחזור לישר?', choices: ['$2$', '$4$', '$6$'], answer: 1,
      why: 'מדרגה כפולה: פי 2 ימינה ופי 2 למעלה. $\\frac{4}{6} = \\frac{2}{3}$, אותו שיפוע. על ישר כל המדרגות באותו יחס, ולכן לא משנה איזו בוחרים.',
      wrongWhy: { 0: 'אחרי 3 צעדים כבר עלינו 2. בעוד 3 צעדים עולים עוד 2.', 2: 'הישר עולה פחות ממשבצת בכל צעד, ולכן ב־6 צעדים הוא עולה פחות מ־6.' } },
    { kind: 'predict', fig: THIRDS, text: 'דני ספר על אותו ישר 3 ימינה ו־2 למעלה, וכתב $m = \\frac{3}{2}$. מה דעתכם?', choices: ['צודק', 'טעה: השיפוע הוא העלייה חלקי הצעדים ימינה, $\\frac{2}{3}$'], answer: 1,
      why: '$\\frac{3}{2}$ אומר "עולים משבצת וחצי בכל צעד ימינה": ישר תלול יותר. אבל הישר שלנו עולה פחות ממשבצת בכל צעד.',
      wrongWhy: { 0: 'דני חילק הפוך: הצעדים ימינה חלקי העלייה. השיפוע הוא העלייה חלקי הצעדים.' } },
    { kind: 'explore', text: 'נסו לבד: הישר עובר ב־$(0, 2)$ ויורד לאט. זוזו 2 צעדים ימינה ושימו נקודה על הישר.', manip: onLine(-1 / 2, 2), answer: [2, 1],
      hint: 'אחרי 2 צעדים ימינה, רדו עד הישר. כמה משבצות ירדתם?',
      success: '2 ימינה, 1 למטה: $m = \\frac{-1}{2} = -\\frac{1}{2}$. חצי משבצת למטה בכל צעד ימינה.' },
  ],
  examples: [
    { problem: 'ישר עובר בגרף דרך $A(-2, -3)$ ו־$B(2, 3)$, שתיהן בפינות של משבצות. ספרו מדרגה ומצאו את השיפוע.', answer: 1.5, check: '(3 - (-3)) / (2 - (-2))',
      fig: { type: 'coord', range: 6, lines: [{ m: 1.5, b: 0 }], points: [{ x: -2, y: -3, label: 'A' }, { x: 2, y: 3, label: 'B' }], riseRun: { x: -2, run: 4 } },
      steps: [
        { action: 'מ־$A$ הולכים ימינה עד מתחת ל־$B$.', why: 'מ־$x = -2$ עד $x = 2$: שתי משבצות עד ציר $y$ ועוד שתיים אחריו.', result: '\\rightarrow 4', calc: { expr: '2 - (-2)', value: 4 } },
        { action: 'משם עולים עד $B$.', why: 'מ־$y = -3$ עד $y = 3$. עולים, ולכן השינוי חיובי.', result: '\\uparrow 6', calc: { expr: '3 - (-3)', value: 6 } },
        { action: 'מחלקים: העלייה חלקי הצעדים ימינה.', why: 'כך יודעים כמה עולים בצעד אחד.', result: 'm = \\frac{6}{4} = \\frac{3}{2}', value: '6 / 4' },
        { action: 'בודקים במדרגה קטנה יותר.', why: 'מ־$A$, 2 ימינה ו־3 למעלה מגיעים ל־$(0, 0)$, וגם היא על הישר. אותו יחס.', result: '\\frac{3}{2}', value: '3 / 2' },
      ] },
    { problem: 'בשרטוט של מגלשה על דף משבצות, הקצה העליון שלה ב־$(0, 6)$ והתחתון ב־$(8, 0)$. מה השיפוע של המגלשה?', answer: -0.75, check: '(0 - 6) / (8 - 0)',
      fig: { type: 'coord', range: 8, points: [{ x: 0, y: 6, label: '' }, { x: 8, y: 0, label: '' }], segments: [[[0, 6], [8, 0]]], words: [{ at: [5.2, 3.6], text: 'מגלשה' }] },
      steps: [
        { action: 'סופרים ימינה מהקצה העליון עד מעל הקצה התחתון.', why: 'מ־$x = 0$ עד $x = 8$.', result: '\\rightarrow 8', calc: { expr: '8 - 0', value: 8 } },
        { action: 'סופרים את הירידה.', why: 'מגובה $6$ לגובה $0$ יורדים 6, ולכן השינוי ב־$y$ הוא $-6$.', result: '\\downarrow 6 \\;\\Rightarrow\\; -6', calc: { expr: '0 - 6', value: -6 } },
        { action: 'מחלקים ומצמצמים.', why: 'השינוי ב־$y$ חלקי הצעדים ימינה.', result: 'm = \\frac{-6}{8} = -\\frac{3}{4}', value: '-6 / 8' },
        { action: 'מפרשים.', why: 'בכל משבצת ימינה המגלשה יורדת $\\frac{3}{4}$ משבצת. במדרגה קטנה: 4 ימינה ו־3 למטה.', result: 'm = \\frac{-3}{4}', value: '-3 / 4' },
      ] },
  ],
  together: [
    { problem: 'ישר עובר בגרף דרך $(-3, 4)$ ו־$(3, 0)$. נמצא את השיפוע במדרגה.',
      fig: { type: 'coord', range: 6, lines: [{ m: -2 / 3, b: 2 }], points: [{ x: -3, y: 4, label: '' }, { x: 3, y: 0, label: '' }] },
      steps: [
        { prompt: 'כמה צעדים ימינה מהנקודה השמאלית לימנית?', choices: [
          { text: '$6$', ok: true, feedback: 'נכון: 3 משבצות עד ציר $y$ ועוד 3 אחריו.' },
          { text: '$3$', ok: false, feedback: '$3$ הוא ה־$x$ של הנקודה הימנית. הצעדים הם המרחק מ־$-3$ עד $3$.' },
          { text: '$-6$', ok: false, feedback: 'הולכים מהנקודה השמאלית לימנית, כלומר ימינה: מספר חיובי.' },
        ], hints: ['מ־$x = -3$ עד $x = 3$: כמה משבצות?', '3 משבצות עד ציר $y$ ועוד 3 אחריו: 6.'], done: 'ימינה $6$.' },
        { prompt: 'ובגובה?', choices: [
          { text: 'יורדים 4: שינוי של $-4$', ok: true, feedback: 'נכון: מ־$4$ ל־$0$ יורדים 4.' },
          { text: 'עולים 4', ok: false, misc: 'sign', feedback: 'מ־$y = 4$ ל־$y = 0$ יורדים. הישר יורד משמאל לימין.' },
          { text: 'יורדים 6', ok: false, feedback: '6 הם הצעדים ימינה. בגובה עוברים מ־$4$ ל־$0$.' },
        ], hints: ['מ־$y = 4$ ל־$y = 0$: למעלה או למטה?', 'יורדים 4 משבצות, ולכן השינוי ב־$y$ הוא $-4$.'], done: 'למטה 4: השינוי $-4$.' },
      ],
      final: { prompt: 'מה השיפוע? (אפשר לכתוב שבר, כמו $-1/2$)', answer: -2 / 3, check: '-4 / 6', hints: ['השינוי ב־$y$ חלקי הצעדים ימינה: $\\frac{-4}{6}$.', 'מצמצמים ב־2: $\\frac{-4}{6} = -\\frac{2}{3}$.'] } },
    { problem: 'ישר עובר דרך $(0, 1)$ ו־$(2, 6)$.',
      fig: { type: 'coord', range: 6, lines: [{ m: 2.5, b: 1 }], points: [{ x: 0, y: 1, label: '' }, { x: 2, y: 6, label: '' }] },
      steps: [
        { prompt: 'מה המדרגה מ־$(0, 1)$ ל־$(2, 6)$?', choices: [
          { text: '2 ימינה, 5 למעלה', ok: true, feedback: 'נכון.' },
          { text: '2 ימינה, 6 למעלה', ok: false, feedback: '$6$ הוא הגובה של הנקודה. העלייה היא מ־$1$ עד $6$.' },
          { text: '1 ימינה, 5 למעלה', ok: false, feedback: 'מ־$x = 0$ עד $x = 2$ יש 2 צעדים.' },
        ], hints: ['כמה מ־$x = 0$ עד $x = 2$? וכמה מ־$y = 1$ עד $y = 6$?', 'ימינה $2 - 0 = 2$, למעלה $6 - 1 = 5$.'], done: 'ימינה 2, למעלה 5.' },
        { prompt: 'מה מחלקים במה?', choices: [
          { text: '$\\frac{5}{2}$: העלייה חלקי הצעדים ימינה', ok: true, feedback: 'נכון: כמה עולים בכל צעד ימינה.' },
          { text: '$\\frac{2}{5}$: הצעדים ימינה חלקי העלייה', ok: false, misc: 'inverse', feedback: 'זה "כמה ימינה לכל משבצת למעלה". השיפוע הפוך: כמה למעלה לכל צעד ימינה.' },
          { text: '$5 \\cdot 2$', ok: false, feedback: 'מכפלה לא אומרת כמה עולים בצעד אחד. את העלייה מחלקים בין הצעדים.' },
        ], hints: ['השיפוע עונה על השאלה: כמה עולים בצעד אחד ימינה?', '5 משבצות למעלה מתחלקות על 2 צעדים: $\\frac{5}{2}$.'], done: '$m = \\frac{5}{2}$' },
      ],
      final: { prompt: 'כתבו את השיפוע (שבר או מספר עשרוני).', answer: 2.5, check: '(6 - 1) / (2 - 0)', hints: ['5 למעלה על 2 ימינה.', 'בכל צעד ימינה עולים שתי משבצות וחצי.'] } },
  ],
  diag: stepsModel,
  transfer: slopeStoryModel,
  misconceptions: [
    { id: 'inverse', title: 'חילקו את הצעדים ימינה בעלייה (הפוך)',
      cause: 'במדרגה יש שני מספרים, ולא ברור מי במונה. השיפוע עונה על השאלה "כמה עולים בכל צעד ימינה", ולכן העלייה למעלה.',
      explain: [
        'עלייה של 2 על 3 צעדים ימינה היא $\\frac{2}{3}$ לכל צעד: פחות ממשבצת. ישר כזה עולה לאט.',
        'בדיקה בעין: אם הישר עולה פחות ממשבצת בכל צעד ימינה, השיפוע קטן מ־1. אם יותר, גדול מ־1.',
      ],
      remedy: [
        { kind: 'explore', text: 'הישר עולה לאט. מ־$(0, 0)$ זוזו 2 צעדים ימינה, ואז עלו עד הישר.', manip: onLine(1 / 2, 0), answer: [2, 1],
          hint: 'אחרי 2 צעדים ימינה הישר עלה רק משבצת אחת.', success: '2 ימינה, 1 למעלה: חצי משבצת לכל צעד ימינה. $m = \\frac{1}{2}$, לא $2$.' },
        { kind: 'predict', text: 'ישר עולה 4 משבצות על כל 2 צעדים ימינה. מה השיפוע?', choices: ['$\\frac{1}{2}$', '$2$'], answer: 1,
          why: '4 למעלה על 2 ימינה: 2 לכל צעד ימינה. ישר תלול, שיפוע גדול מ־1.' },
      ] },
    { id: 'sign', title: 'השיפוע יצא בסימן ההפוך: ירידה נספרה כעלייה, או להפך',
      cause: 'סופרים משבצות, והמספר יוצא חיובי. אבל כשהמדרגה יורדת, השינוי ב־$y$ שלילי.',
      explain: [
        'כשהולכים ימינה ויורדים, $y$ קטן: השינוי שלילי, ולכן גם השיפוע.',
        'בדיקה מהירה: ישר שיורד משמאל לימין, כמו מגלשה, השיפוע שלו שלילי.',
      ],
      remedy: [
        { kind: 'predict', text: 'ישר עובר דרך $(0, 3)$ ו־$(1, 1)$. בצעד ימינה, $y$:', choices: ['גדל ב־2', 'קטן ב־2'], answer: 1,
          why: 'מ־$3$ ל־$1$: $y$ קטן ב־2. השינוי $-2$, ולכן $m = -2$.' },
        { kind: 'explore', text: 'מ־$(0, 3)$ על הישר זוזו 2 צעדים ימינה ושימו נקודה על הישר.', manip: onLine(-2, 3), answer: [2, -1],
          hint: 'אחרי 2 צעדים ימינה, רדו עד הישר.', success: '2 ימינה, 4 למטה: $m = \\frac{-4}{2} = -2$.' },
      ] },
    { id: 'rise-only', title: 'ספרו רק את העלייה ולא חילקו בצעדים ימינה',
      cause: 'כשהמדרגה ארוכה יותר מצעד אחד, קל לספור רק את העלייה ולשכוח שהיא מתחלקת על כמה צעדים.',
      explain: [
        'השיפוע הוא העלייה בצעד אחד ימינה. אם עלינו 4 על 2 צעדים, בכל צעד עלינו 2.',
        'לכן תמיד מחלקים: העלייה חלקי מספר הצעדים ימינה. רק כשהמדרגה היא צעד אחד, מחלקים ב־1.',
      ],
      remedy: [
        { kind: 'explore', text: 'מ־$(0, -2)$ על הישר זוזו 3 צעדים ימינה, ואז עלו עד הישר.', manip: onLine(2 / 3, -2), answer: [3, 0],
          hint: 'אחרי 3 צעדים ימינה הישר עובר בפינה של משבצת.', success: '3 ימינה, 2 למעלה. השיפוע $\\frac{2}{3}$, לא $2$: ה־2 מתחלק על 3 צעדים.' },
        { kind: 'predict', text: 'ישר יורד 6 משבצות על כל 3 צעדים ימינה. מה השיפוע?', choices: ['$-6$', '$-2$', '$-\\frac{1}{2}$'], answer: 1,
          why: '$\\frac{-6}{3} = -2$: בכל צעד ימינה יורדים 2.' },
      ] },
  ],
};

// ================================================================ stair 4: slope between two points

type Two = { x1: number; y1: number; x2: number; y2: number };
const twoPointsModel: DiagModel<Two> = {
  precise: true,
  params: (rnd) => {
    for (;;) {
      const x1 = rint(rnd, -6, 4); const x2 = rint(rnd, -5, 6); const y1 = rint(rnd, -7, 7); const y2 = rint(rnd, -7, 9);
      const dx = x2 - x1; const dy = y2 - y1;
      if (!dx || !dy || Math.abs(dy / dx) > 8 || Math.abs(reduce(dy, dx)[1]) > 6) continue;
      return { x1, y1, x2, y2 };
    }
  },
  text: (p) => `מה השיפוע של הישר שעובר דרך הנקודות $A(${p.x1}, ${p.y1})$ ו־$B(${p.x2}, ${p.y2})$?`,
  answer: (p) => (p.y2 - p.y1) / (p.x2 - p.x1),
  bugs: {
    inverse: (p) => (p.x2 - p.x1) / (p.y2 - p.y1),
    // B first on top, A first below
    'mixed-order': (p) => (p.y2 - p.y1) / (p.x1 - p.x2),
    // a − (−c) computed as a − c in a difference
    'minus-minus': (p) => {
      if (p.x1 >= 0 && p.y1 >= 0) return null;
      const dy = p.y1 < 0 ? p.y2 + p.y1 : p.y2 - p.y1;
      const dx = p.x1 < 0 ? p.x2 + p.x1 : p.x2 - p.x1;
      return dx === 0 ? null : dy / dx;
    },
  },
  solution: (p) => {
    const dy = p.y2 - p.y1; const dx = p.x2 - p.x1;
    return [
      `מ־$A$ ל־$B$, באותו סדר למעלה ולמטה: $m = \\frac{${T(p.y2)} - ${T(p.y1, true)}}{${T(p.x2)} - ${T(p.x1, true)}}$`,
      `$m = ${fracEq(dy, dx)}$`,
    ];
  },
  hint: () => 'למעלה ההפרש של ה־$y$־ים, למטה ההפרש של ה־$x$־ים, ובשניהם מתחילים מאותה נקודה. שיעור שלילי שמחסרים כותבים בסוגריים.',
};

type Temp = { k: number; t1: number; d: number; T1: number; dT: number };
const tempModel: DiagModel<Temp> = {
  precise: true,
  // two measurements of a temperature that changes at a steady rate: a winter night warming up, an evening cooling
  // degrees per hour from friendly rates (a whole number or a half), never 1, so the inverse always shows
  params: (rnd) => {
    const k = rnd() < 0.5 ? 0 : 1;
    let d = 2; let rate = 0.5;
    do { d = rint(rnd, 2, 5); rate = rpick(rnd, k === 0 ? [0.5, 1.5, 2, 2.5] : [1.5, 2, 2.5, 3]); } while (!Number.isInteger(rate * d));
    return k === 0
      ? { k, t1: rint(rnd, 5, 7), d, T1: -rint(rnd, 1, 8), dT: rate * d }
      : { k, t1: rint(rnd, 16, 18), d, T1: rint(rnd, 6, 14), dT: -rate * d };
  },
  text: (p) => `${p.k === 0 ? 'בבוקר חורפי' : 'בערב במדבר'} מדדו את הטמפרטורה. בשעה ${p.t1}:00 היא הייתה $${T(p.T1)}$ מעלות, ובשעה ${p.t1 + p.d}:00 היא הייתה ${p.T1 + p.dT === 1 ? 'מעלה אחת' : `$${T(p.T1 + p.dT)}$ מעלות`}. הטמפרטורה ${p.k === 0 ? 'עלתה' : 'ירדה'} בקצב קבוע. מה השיפוע של גרף הטמפרטורה לפי השעה, במעלות לשעה?`,
  answer: (p) => p.dT / p.d,
  bugs: {
    inverse: (p) => p.d / p.dT,
    'mixed-order': (p) => -p.dT / p.d,
    // the minus of the morning temperature dropped in the difference
    'minus-minus': (p) => (p.k === 0 ? (p.T1 + p.dT + p.T1) / p.d : null),
  },
  solution: (p) => {
    const t2 = p.t1 + p.d; const T2 = p.T1 + p.dT;
    return [
      `כל מדידה היא נקודה (שעה, טמפרטורה): $(${p.t1}, ${T(p.T1)})$ ו־$(${t2}, ${T(T2)})$.`,
      `$m = \\frac{${T(T2)} - ${T(p.T1, true)}}{${t2} - ${p.t1}} = ${fracEq(p.dT, p.d)}$`,
      p.k === 0 ? 'השיפוע חיובי: הטמפרטורה עלתה בכל שעה.' : 'השיפוע שלילי: הטמפרטורה ירדה בכל שעה.',
    ];
  },
  hint: () => 'כל מדידה היא נקודה (שעה, טמפרטורה). השיפוע: הפרש הטמפרטורות חלקי הפרש השעות, באותו סדר.',
};

const stair4: StairContent = {
  skill: 'line:4', topic: 'line', level: 4, title: 'שיפוע בין שתי נקודות',
  objectives: [
    'לחשב שיפוע בין שתי נקודות: $m = \\frac{y_2 - y_1}{x_2 - x_1}$.',
    'לשמור על אותו סדר במונה ובמכנה, ולהבין למה.',
    'לחשב נכון הפרשים עם מספרים שליליים, ולפרש שיפוע בסיפור כקצב.',
  ],
  idea: 'שיפוע בין שתי נקודות הוא המדרגה ביניהן, מחושבת בלי משבצות: ההפרש בין ה־$y$־ים חלקי ההפרש בין ה־$x$־ים, ובשניהם מתחילים מאותה נקודה.',
  why: [
    'ההפרש בין ה־$x$־ים הוא כמה צעדים זזים ימינה מנקודה לנקודה, וההפרש בין ה־$y$־ים הוא כמה עולים. המנה היא העלייה לכל צעד: השיפוע.',
    'המונה והמכנה מתארים את אותה תנועה. אם מתחילים מהנקודה השנייה, שני ההפרשים מחליפים סימן והמנה לא משתנה. אם מחליפים סדר רק באחד מהם, הסימן מתהפך.',
    'על ישר כל שתי נקודות נותנות את אותו שיפוע, כי כל המדרגות עליו באותו יחס. לכן מותר לבחור כל שתי נקודות שנוח.',
  ],
  alt: [
    'חשבו על קופת חיסכון שמתמלאת בקצב קבוע: ביום $3$ היו בה $50$ שקלים, וביום $7$ היו $90$. ב־4 ימים נוספו $40$ שקלים, כלומר $10$ ליום. זה בדיוק $\\frac{90 - 50}{7 - 3}$.',
    'ציירו את המדרגה בראש: מ־$A$ ימינה עד מתחת ל־$B$ (ההפרש ב־$x$), ומשם למעלה או למטה עד $B$ (ההפרש ב־$y$). הנוסחה רק מודדת את שתי הצלעות האלה.',
    'בדיקה מהירה של הסימן: אם הנקודה הימנית גבוהה יותר, השיפוע חיובי. אם היא נמוכה יותר, שלילי.',
  ],
  discover: [
    { kind: 'say', fig: plane({ lines: [{ m: 2 / 3, b: -5 / 3 }], riseRun: { x: -5, run: 9 }, anim: true }), mood: 'happy', text: 'עד עכשיו ספרנו מדרגות על משבצות. אבל מה אם הנקודות רחוקות, או שאין גרף בכלל? נחשב את המדרגה מהשיעורים של הנקודות.' },
    { kind: 'predict', fig: AB, text: 'הישר עובר ב־$A(1, 0)$ וב־$B(4, 6)$. כמה צעדים ימינה יש מ־$A$ ל־$B$?', choices: ['$3$', '$4$', '$5$'], answer: 0,
      why: 'ה־$x$ עובר מ־$1$ ל־$4$: $4 - 1 = 3$ צעדים. הצעדים ימינה הם ההפרש בין ה־$x$־ים.',
      wrongWhy: { 2: 'חיברתם $4 + 1$. כמה צעדים יש מ־$1$ עד $4$? מחסרים.', 1: '$4$ הוא ה־$x$ של $B$. מ־$A$ מתחילים ב־$x = 1$, לא ב־$0$.' } },
    { kind: 'predict', fig: AB, text: 'וכמה עולים מ־$A$ ל־$B$?', choices: ['$6$', '$5$', '$2$'], answer: 0,
      why: 'ה־$y$ עובר מ־$0$ ל־$6$: $6 - 0 = 6$. העלייה היא ההפרש בין ה־$y$־ים.',
      wrongWhy: { 1: 'חיסרתם את ה־$x$ של $A$. העלייה היא הפרש ה־$y$־ים: $6 - 0$.', 2: '$2$ הוא השיפוע, $\\frac{6}{3}$. כאן שואלים רק כמה עולים.' } },
    { kind: 'explore', text: 'ב־3 צעדים עולים 6. בדקו בגרף: מ־$A(1, 0)$ זוזו צעד אחד ימינה ושימו נקודה על הישר.', manip: onLine(2, -2), answer: [2, 2],
      hint: 'צעד ימינה מביא ל־$x = 2$. כמה משבצות למעלה הישר?',
      success: 'צעד ימינה, 2 למעלה. וזה בדיוק $\\frac{6}{3} = 2$: המדרגה הגדולה מתחלקת לצעדים.' },
    { kind: 'predict', fig: AB_BACK, text: 'ומה אם מתחילים מ־$B$, גם למעלה וגם למטה? מה יוצא?', display: '\\frac{0 - 6}{1 - 4}', choices: ['$2$', '$-2$', '$\\frac{1}{2}$'], answer: 0,
      why: '$\\frac{-6}{-3} = 2$. מ־$B$ ל־$A$ הולכים 3 שמאלה ויורדים 6: אותה מדרגה, בכיוון ההפוך. שני ההפרשים מחליפים סימן, והמנה לא משתנה.',
      wrongWhy: { 1: 'שני ההפרשים הפכו סימן: $\\frac{-6}{-3}$. מינוס חלקי מינוס הוא פלוס.', 2: '$\\frac{1}{2}$ הוא הפוך: הצעדים חלקי העלייה. למעלה תמיד הפרש ה־$y$־ים.' } },
    { kind: 'predict', fig: AB, text: 'ועכשיו מערבבים: למעלה מתחילים מ־$B$, ולמטה מ־$A$. מה יוצא?', display: '\\frac{6 - 0}{1 - 4}', choices: ['$2$', '$-2$'], answer: 1,
      why: '$\\frac{6}{-3} = -2$: יצא ישר יורד, אבל הישר שלנו עולה. רק אחד ההפרשים הפך סימן, ולכן הסימן של השיפוע התהפך.',
      wrongWhy: { 0: 'כאן רק אחד ההפרשים הפך סימן: $\\frac{6}{-3}$. בגלל זה לא מערבבים.' } },
    { kind: 'rule', fig: AB_BACK, text: 'שיפוע בין שתי נקודות: ההפרש בין ה־$y$־ים חלקי ההפרש בין ה־$x$־ים. בשניהם מתחילים מאותה נקודה, ומותר להתחיל מכל אחת מהשתיים.', display: 'm = \\frac{y_2 - y_1}{x_2 - x_1} = \\frac{y_1 - y_2}{x_1 - x_2}',
      why: 'ההפרש ב־$x$ הוא כמה זזים ימינה, וההפרש ב־$y$ הוא כמה עולים: זו המדרגה, בחיסור במקום בספירה. כשמתחילים מהנקודה השנייה שני ההפרשים מחליפים סימן, ומינוס חלקי מינוס הוא פלוס.' },
    { kind: 'predict', fig: plane({ lines: [{ m: 2, b: -2 }], points: [P('A', 1, 0), P('C', -1, -4)] }), text: 'גם $C(-1, -4)$ על אותו ישר. מה השיפוע בין $A(1, 0)$ ל־$C$?', display: '\\frac{-4 - 0}{-1 - 1}', choices: ['$2$', '$-2$', 'תלוי באיזו נקודה בוחרים'], answer: 0,
      why: '$\\frac{-4}{-2} = 2$. על ישר כל המדרגות באותו יחס, ולכן כל שתי נקודות עליו נותנות את אותו שיפוע.',
      wrongWhy: { 1: 'שני ההפרשים שליליים: $\\frac{-4}{-2}$. מינוס חלקי מינוס הוא פלוס.', 2: 'על ישר כל המדרגות באותו יחס. לכן כל זוג נקודות נותן אותו שיפוע.' } },
    { kind: 'predict', fig: plane({ lines: [{ m: -1.5, b: 2 }], points: [P('P', -2, 5), P('Q', 2, -1)] }), text: 'ועם מספרים שליליים: $P(-2, 5)$ ו־$Q(2, -1)$. מה השיפוע?', display: '\\frac{-1 - 5}{2 - (-2)}', choices: ['$-\\frac{3}{2}$', '$\\frac{3}{2}$', '$-\\frac{2}{3}$'], answer: 0,
      why: 'למעלה $-1 - 5 = -6$, למטה $2 - (-2) = 2 + 2 = 4$. $\\frac{-6}{4} = -\\frac{3}{2}$.',
      wrongWhy: { 1: 'ה־$y$ ירד מ־$5$ ל־$-1$: השינוי שלילי.', 2: 'זה הפרש ה־$x$ חלקי הפרש ה־$y$, הפוך.' } },
    { kind: 'explore', text: 'בדקו בגרף: הישר עובר ב־$P(-2, 5)$. זוזו 2 צעדים ימינה ושימו נקודה על הישר.', manip: onLine(-3 / 2, 2), answer: [0, 2],
      hint: 'אחרי 2 צעדים ימינה אתם על ציר $y$. רדו עד הישר.',
      success: '2 ימינה, 3 למטה: $-\\frac{3}{2}$ לכל צעד, כמו בחישוב.' },
  ],
  examples: [
    { problem: 'מה השיפוע של הישר שעובר דרך $A(-3, 4)$ ו־$B(2, -6)$?', answer: -2, check: '(-6 - 4) / (2 - (-3))',
      fig: { type: 'coord', range: 7, lines: [{ m: -2, b: -2 }], points: [{ x: -3, y: 4, label: 'A' }, { x: 2, y: -6, label: 'B' }] },
      steps: [
        { action: 'כותבים את ההפרשים: $B$ פחות $A$, למעלה ולמטה.', why: 'אותו סדר במונה ובמכנה. את $-3$ שמים בסוגריים.', result: 'm = \\frac{-6 - 4}{2 - (-3)}', value: '(-6 - 4) / (2 - (-3))' },
        { action: 'מחשבים את המונה.', why: 'מ־$4$ יורדים ל־$-6$: ירידה של 10.', result: '-6 - 4 = -10', calc: { expr: '-6 - 4', value: -10 } },
        { action: 'מחשבים את המכנה.', why: 'חיסור של $-3$ הוא חיבור של $3$: מ־$-3$ עד $2$ יש 5 צעדים.', result: '2 - (-3) = 5', calc: { expr: '2 - (-3)', value: 5 } },
        { action: 'מחלקים.', why: 'בכל צעד ימינה יורדים 2.', result: 'm = \\frac{-10}{5} = -2', value: '-10 / 5' },
        { action: 'בודקים בסדר ההפוך.', why: '$A$ פחות $B$, למעלה ולמטה, צריך לתת אותו דבר.', result: '\\frac{4 - (-6)}{-3 - 2} = \\frac{10}{-5} = -2', value: '(4 - (-6)) / (-3 - 2)' },
      ] },
    { problem: 'נסיעה של $4$ ק״מ במונית עלתה $26$ שקלים, ונסיעה של $10$ ק״מ עלתה $44$ שקלים. המחיר הוא פונקציה קווית של המרחק. כמה עולה כל קילומטר?', answer: 3,
      fig: { type: 'sgraph', x: { max: 12, step: 1, every: 2, label: 'מרחק', unit: 'ק״מ' }, y: { max: 50, step: 2, every: 5, label: 'מחיר', unit: 'ש״ח' }, series: [{ pts: [[4, 26], [10, 44]], dots: true }] }, check: '(44 - 26) / (10 - 4)',
      steps: [
        { action: 'כל נסיעה היא נקודה (ק״מ, מחיר).', why: 'ה־$x$ הוא המרחק וה־$y$ הוא המחיר.', result: '(4, 26),\\ (10, 44)' },
        { action: 'ההפרש במחיר.', why: 'כמה המחיר עלה בין שתי הנסיעות.', result: '44 - 26 = 18', calc: { expr: '44 - 26', value: 18 } },
        { action: 'ההפרש במרחק, באותו סדר.', why: 'כמה קילומטרים נוספו.', result: '10 - 4 = 6', calc: { expr: '10 - 4', value: 6 } },
        { action: 'מחלקים.', why: '18 שקלים נוספו על 6 ק״מ: כמה לכל קילומטר.', result: 'm = \\frac{18}{6} = 3', value: '18 / 6' },
        { action: 'בודקים.', why: '4 ק״מ עולים $4 \\cdot 3 = 12$, אז שאר המחיר, $14$, הוא מחיר הכניסה. ו־$10$ ק״מ: $3 \\cdot 10 + 14 = 44$.', result: '3 \\cdot 10 + 14 = 44', calc: { expr: '3 * 10 + (26 - 4 * 3)', value: 44 } },
      ] },
  ],
  together: [
    { problem: 'נחשב יחד את השיפוע בין $A(-1, 3)$ ל־$B(3, -5)$.',
      fig: { type: 'coord', range: 6, lines: [{ m: -2, b: 1 }], points: [{ x: -1, y: 3, label: 'A' }, { x: 3, y: -5, label: 'B' }] },
      steps: [
        { prompt: 'איך כותבים את השיפוע?', choices: [
          { text: '$\\frac{-5 - 3}{3 - (-1)}$', ok: true, feedback: 'נכון: $B$ פחות $A$, גם למעלה וגם למטה.' },
          { text: '$\\frac{-5 - 3}{-1 - 3}$', ok: false, misc: 'mixed-order', feedback: 'במונה התחלתם מ־$B$ ובמכנה מ־$A$. הסדר חייב להיות זהה.' },
          { text: '$\\frac{3 - (-1)}{-5 - 3}$', ok: false, misc: 'inverse', feedback: 'למעלה הפרש ה־$y$־ים, למטה הפרש ה־$x$־ים. כאן זה הפוך.' },
        ], hints: ['למעלה: הפרש ה־$y$־ים. למטה: הפרש ה־$x$־ים.', 'מתחילים מ־$B$ גם למעלה וגם למטה: $\\frac{-5 - 3}{3 - (-1)}$.'], done: '$m = \\frac{-5 - 3}{3 - (-1)}$' },
        { prompt: 'כמה זה $3 - (-1)$?', choices: [
          { text: '$4$', ok: true, feedback: 'נכון: חיסור של $-1$ הוא חיבור של $1$.' },
          { text: '$2$', ok: false, misc: 'minus-minus', feedback: 'חיסור של $-1$ הוא חיבור של $1$: $3 + 1$.' },
          { text: '$-4$', ok: false, feedback: 'מ־$x = -1$ עד $x = 3$ הולכים ימינה: ההפרש חיובי.' },
        ], hints: ['על ציר המספרים: כמה צעדים מ־$-1$ עד $3$?', '$3 - (-1) = 3 + 1 = 4$.'], done: '$3 - (-1) = 4$' },
      ],
      final: { prompt: 'מה השיפוע?', answer: -2, check: '(-5 - 3) / (3 - (-1))', hints: ['למעלה: $-5 - 3 = -8$.', '$\\frac{-8}{4} = -2$.'] } },
    { problem: 'האם הנקודות $(0, 1)$, $(2, 4)$ ו־$(6, 10)$ על ישר אחד?',
      fig: { type: 'coord', range: 10, points: [{ x: 0, y: 1, label: '' }, { x: 2, y: 4, label: '' }, { x: 6, y: 10, label: '' }] },
      steps: [
        { prompt: 'מה השיפוע בין $(0, 1)$ ל־$(2, 4)$?', choices: [
          { text: '$\\frac{3}{2}$', ok: true, feedback: 'נכון: $\\frac{4 - 1}{2 - 0} = \\frac{3}{2}$.' },
          { text: '$\\frac{2}{3}$', ok: false, feedback: 'זה הפרש ה־$x$ חלקי הפרש ה־$y$, הפוך. למעלה הולך ההפרש ב־$y$.' },
          { text: '$2$', ok: false, feedback: '$\\frac{4}{2}$ לוקח את $y = 4$ במקום את ההפרש $4 - 1$.' },
        ], hints: ['למעלה: $4 - 1$. למטה: $2 - 0$.', '$\\frac{4 - 1}{2 - 0} = \\frac{3}{2}$.'], done: 'השיפוע בין שתי הנקודות הראשונות: $\\frac{3}{2}$.' },
        { prompt: 'כדי לדעת אם $(6, 10)$ על אותו ישר, מה בודקים?', choices: [
          { text: 'אם גם השיפוע מ־$(2, 4)$ אליה הוא $\\frac{3}{2}$', ok: true, feedback: 'נכון: על ישר השיפוע בין כל שתי נקודות זהה.' },
          { text: 'אם $10$ גדול מ־$4$', ok: false, feedback: 'גם נקודה שלא על הישר יכולה להיות גבוהה יותר. צריך את אותו קצב.' },
          { text: 'אם $\\frac{10}{6} = \\frac{3}{2}$', ok: false, feedback: '$\\frac{10}{6}$ הוא $\\frac{y}{x}$ של נקודה אחת. הוא שווה לשיפוע רק כשהישר עובר בראשית, וכאן הישר חותך את ציר $y$ ב־$1$.' },
        ], hints: ['על ישר, השיפוע בין כל שתי נקודות זהה.', 'מחשבים את השיפוע מ־$(2, 4)$ ל־$(6, 10)$ ומשווים ל־$\\frac{3}{2}$.'], done: 'בודקים את השיפוע מ־$(2, 4)$ ל־$(6, 10)$.' },
      ],
      final: { prompt: 'מה השיפוע בין $(2, 4)$ ל־$(6, 10)$? (אפשר לכתוב שבר)', answer: 1.5, check: '(10 - 4) / (6 - 2)', hints: ['$\\frac{10 - 4}{6 - 2}$.', '$\\frac{6}{4} = \\frac{3}{2}$: אותו שיפוע, ולכן שלוש הנקודות על ישר אחד.'] } },
  ],
  diag: twoPointsModel,
  transfer: tempModel,
  misconceptions: [
    { id: 'inverse', title: 'חילקו את הפרש ה־$x$־ים בהפרש ה־$y$־ים (הפוך)',
      cause: 'בנוסחה יש שני הפרשים, וקל לשים את ה־$x$־ים למעלה כי $x$ בא ראשון בנקודה.',
      explain: [
        'במונה הפרש ה־$y$־ים, במכנה הפרש ה־$x$־ים. כך זה עונה על השאלה "כמה $y$ משתנה לכל צעד של $x$".',
        'זכרו את המדרגה: העלייה (ב־$y$) מעל הצעדים ימינה (ב־$x$).',
      ],
      remedy: [
        { kind: 'predict', text: '$A(0, 0)$ ו־$B(2, 6)$. כמה עולים בכל צעד ימינה?', choices: ['$3$', '$\\frac{1}{3}$'], answer: 0,
          why: 'ב־2 צעדים ימינה עולים 6, אז בכל צעד 3: $\\frac{6}{2} = 3$. $\\frac{2}{6}$ היה מתאר ישר כמעט שטוח.' },
        { kind: 'explore', text: 'הישר עובר ב־$A(0, 0)$ וב־$B(2, 6)$. שימו את הנקודה שלו שבה $x = 1$.', manip: onLine(3, 0), answer: [1, 3],
          hint: 'צעד אחד ימינה מ־$A$. כמה משבצות למעלה הישר?', success: 'צעד ימינה, 3 למעלה: $m = \\frac{6 - 0}{2 - 0} = 3$.' },
      ] },
    { id: 'mixed-order', title: 'ערבבו את סדר הנקודות בין המונה למכנה',
      cause: 'בכל חיסור בוחרים מחדש מי ראשון, ובלי לשים לב מתחילים מ־$B$ למעלה ומ־$A$ למטה.',
      explain: [
        'המונה והמכנה מתארים את אותה תנועה: מנקודה אחת לשנייה. אם למעלה הולכים מ־$A$ ל־$B$, גם למטה הולכים מ־$A$ ל־$B$.',
        'כשמערבבים, רק אחד ההפרשים מתהפך, והסימן של השיפוע יוצא הפוך: ישר עולה נראה יורד.',
      ],
      remedy: [
        { kind: 'predict', text: '$A(1, 1)$ ו־$B(3, 5)$. איזה חישוב נכון?', choices: ['$\\frac{5 - 1}{3 - 1}$', '$\\frac{5 - 1}{1 - 3}$'], answer: 0,
          why: 'בראשון מתחילים מ־$B$ בשני ההפרשים: $\\frac{4}{2} = 2$. בשני יוצא $-2$, ישר יורד, אבל מ־$A$ ל־$B$ הולכים ימינה ולמעלה.' },
        { kind: 'explore', text: 'הישר עובר ב־$A(1, 1)$ וב־$B(3, 5)$. שימו את הנקודה שלו שבה $x = 2$. הישר עולה או יורד?', manip: onLine(2, -1), answer: [2, 3],
          hint: 'מ־$A$ צעד אחד ימינה. למעלה או למטה?', success: 'מ־$A$ צעד ימינה ו־2 למעלה: הישר עולה, $m = 2$, חיובי.' },
      ] },
    { id: 'minus-minus', title: 'בהפרש, חיסור של מספר שלילי חושב כמו חיסור של חיובי', prereq: 'signed:1',
      cause: 'בהפרש כמו $3 - (-2)$ יש שני מינוסים צמודים, וקל לחשב $3 - 2$.',
      explain: [
        'ההפרש הוא המרחק מנקודה לנקודה. מ־$-2$ עד $3$ יש 5 צעדים: $3 - (-2) = 3 + 2 = 5$.',
        'לכן כשמציבים נקודה עם שיעור שלילי, כותבים אותו בסוגריים, וחיסור של שלילי הופך לחיבור.',
      ],
      remedy: [
        { kind: 'explore', text: 'מתחילים ב־$3$ ומחסרים $-2$. חיסור של שלילי מזיז ימינה.', display: '3 - (-2)', manip: nl(3), answer: 5,
          hint: 'חיבור של $-2$ היה מזיז שמאלה. חיסור עושה את ההפך: 2 צעדים ימינה.', success: '$3 - (-2) = 5$: מ־$-2$ עד $3$ יש בדיוק 5 צעדים.' },
        { kind: 'predict', text: '$A(-2, -3)$ ו־$B(2, 5)$. כמה זה ההפרש ב־$x$, $2 - (-2)$?', choices: ['$0$', '$4$'], answer: 1,
          why: '$2 - (-2) = 2 + 2 = 4$: מ־$-2$ עד $2$ ארבעה צעדים. הפרש $0$ היה אומר ש־$A$ ו־$B$ אחת מעל השנייה, אבל $B$ ארבעה צעדים מימין ל־$A$.' },
      ] },
  ],
};

export const LINE1: StairContent[] = [stair1, stair2, stair3, stair4];
/** Names of misconceptions new to this topic (merged into the topic's cats so the board can name them). */
export const CATS_LINE1: Record<string, string> = {
  proportional: 'חשבו כאילו $y$ פרופורציוני ל־$x$ (הכפילו גם את $b$)',
  'hidden-one': 'חשבו שכש־$x$ לבד, השיפוע הוא $0$ ולא $1$',
  'b-first': 'לקחו את ה־$y$ הראשון בטבלה בתור $b$, גם כשה־$x$ שם אינו $0$',
  'rise-only': 'לקחו את השינוי ב־$y$ כשיפוע, בלי לחלק בשינוי ב־$x$',
  'minus-minus': 'בהפרש, חיסור של מספר שלילי חושב כמו חיסור של חיובי',
};
