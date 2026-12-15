// מדי's joke before practice (JokeSheet.jsx): when it is due (practice only, once a day on this device, in Hebrew, where
// the browser keeps things, not under automation), which joke a day brings, the card before and after the punchline
// (a real button, a polite live region), its two buttons, and how the lesson wires it (its keys wait while it is up,
// its clock starts again after).
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { useApp } from '@/lib/store.js';
import { JOKES } from '@/content/jokes.js';
import { jokeDue, jokeOf, pickJoke, markJoke, JokeCard, JokeStart, JOKE_KINDS, JOKE_WAIT, JOKE_TITLE, JOKE_REVEAL, JOKE_START } from './JokeSheet.jsx';

const DAY = '2026-12-14';
const NEXT = '2026-12-15';
const here = { lang: 'he', kept: true, auto: false };
const JOKE = { q: 'למה $12$ ו־$4$ לא מפסיקים להתווכח?', a: 'יש ביניהם חילוקי דעות. התוצאה: $3$.' };
const load = async () => ({ JOKES });

/** The elements of a rendered tree (a component called as a function), depth first. */
function* walk(el) {
  if (Array.isArray(el)) { for (const x of el) yield* walk(x); return; }
  if (!el || typeof el !== 'object' || !el.props) return;
  yield el;
  yield* walk(el.props.children);
}
const byText = (tree, text) => [...walk(tree)].find((el) => el.props.children === text);

beforeEach(() => { useApp.getState().setNudge({ jokeDay: null }); });

describe('when a joke is due', () => {
  it('before practice only: a stage\'s lesson, a review and the multiplication facts', () => {
    for (const kind of JOKE_KINDS) expect(jokeDue({ kind, day: DAY }), kind).toBe(true);
    expect([...JOKE_KINDS].sort()).toEqual(['facts', 'node', 'review']);
  });

  it('never in a check, an exam, a class exam, the placement test or a jump', () => {
    // every exam and test runs as kind 'check' (mastery, review, verify, class, floor, exam, diagnostic, quick)
    for (const kind of ['check', 'placement', 'jump', undefined, '']) expect(jokeDue({ kind, day: DAY }), String(kind)).toBe(false);
  });

  it('once a day: not again on a day it was shown, and again the next day', () => {
    expect(jokeDue({ kind: 'node', day: DAY, seen: DAY })).toBe(false);
    expect(jokeDue({ kind: 'node', day: NEXT, seen: DAY })).toBe(true);
    expect(jokeDue({ kind: 'node', day: DAY, seen: null })).toBe(true);
  });

  it('nothing in Arabic, nothing where the browser keeps nothing, nothing under automation', () => {
    expect(jokeDue({ kind: 'node', day: DAY, lang: 'ar' })).toBe(false);
    expect(jokeDue({ kind: 'node', day: DAY, kept: false })).toBe(false);
    expect(jokeDue({ kind: 'node', day: DAY, auto: true })).toBe(false);
  });
});

describe('the joke of the day', () => {
  it('the same all day, the next one tomorrow, and every joke before the first comes back', () => {
    expect(jokeOf(JOKES, DAY)).toBe(jokeOf(JOKES, DAY));
    expect(jokeOf(JOKES, NEXT)).not.toBe(jokeOf(JOKES, DAY));
    const days = Array.from({ length: JOKES.length }, (_, i) => new Date(Date.UTC(2026, 11, 14 + i)).toISOString().slice(0, 10));
    expect(new Set(days.map((d) => jokeOf(JOKES, d))).size).toBe(JOKES.length);
  });

  it('a list with nothing in it, or a day it cannot read, still gives no error', () => {
    expect(jokeOf([], DAY)).toBeNull();
    expect(jokeOf(JOKES, 'not a day')).toBe(JOKES[0]);
  });
});

describe('show it once a day (pickJoke, markJoke on this device\'s notes)', () => {
  it('shows the day\'s joke, then not again that day once it was shown, and again the next day', async () => {
    expect(await pickJoke({ kind: 'node', day: DAY, load, env: here })).toBe(jokeOf(JOKES, DAY));
    markJoke(DAY);
    expect(useApp.getState().nudges.jokeDay).toBe(DAY);
    expect(await pickJoke({ kind: 'review', day: DAY, load, env: here })).toBeNull();
    expect(await pickJoke({ kind: 'node', day: NEXT, load, env: here })).toBe(jokeOf(JOKES, NEXT));
  });

  it('never before a check, and nothing when the browser keeps nothing', async () => {
    let asked = 0;
    const counting = async () => { asked += 1; return { JOKES }; };
    expect(await pickJoke({ kind: 'check', day: DAY, load: counting, env: here })).toBeNull();
    expect(await pickJoke({ kind: 'node', day: DAY, load: counting, env: { ...here, kept: false } })).toBeNull();
    expect(asked).toBe(0); // the jokes are not even fetched
  });

  it('nothing when the jokes cannot load or come too late: the lesson has begun', async () => {
    expect(await pickJoke({ kind: 'node', day: DAY, load: async () => { throw new Error('offline'); }, env: here })).toBeNull();
    let t = 0;
    const clock = () => { t += JOKE_WAIT + 1; return t; };
    expect(await pickJoke({ kind: 'node', day: DAY, load, clock, env: here })).toBeNull();
    expect(useApp.getState().nudges.jokeDay).toBeNull(); // not shown, so not marked
  });
});

describe('the card', () => {
  it('before the punchline: מדי beside the question, a real button to reveal it, inside a polite live region', () => {
    const out = renderToStaticMarkup(<JokeCard joke={JOKE} shown={false} onReveal={() => {}} />);
    expect(out).toMatch(/<div class="ob-ask ob-ask-madi sheet-ask"><svg[^>]*class="mascot mascot-thinking ob-madi"[^>]*aria-hidden="true"/);
    expect(out).toContain('class="ob-bubble"');
    expect(out).toContain('לא מפסיקים להתווכח?');
    expect(out).toContain(`<div class="joke-a" aria-live="polite"><button type="button" class="btn btn-secondary btn-block">${JOKE_REVEAL}</button></div>`);
    expect(out).not.toContain('חילוקי דעות');
  });

  it('after the tap: the punchline in the same live region, the button gone, מדי glad', () => {
    const out = renderToStaticMarkup(<JokeCard joke={JOKE} shown onReveal={() => {}} />);
    expect(out).toMatch(/<div class="joke-a" aria-live="polite"><p class="joke-line">[\s\S]*חילוקי דעות[\s\S]*<\/p><\/div>/);
    expect(out).not.toContain(JOKE_REVEAL);
    expect(out).toContain('mascot-happy');
  });

  it('the reveal button reveals, and "מתחילים" closes it (to the first exercise)', () => {
    let revealed = 0; let done = 0;
    const reveal = byText(JokeCard({ joke: JOKE, shown: false, onReveal: () => { revealed += 1; } }), JOKE_REVEAL);
    reveal.props.onClick();
    expect(revealed).toBe(1);
    const start = JokeStart({ onDone: () => { done += 1; } });
    expect(start.props.children).toBe(JOKE_START);
    start.props.onClick();
    expect(done).toBe(1);
    expect(renderToStaticMarkup(start)).toBe(`<button type="button" class="btn btn-primary btn-block btn-lg">${JOKE_START}</button>`);
  });
});

describe('the sheet and the lesson', () => {
  const sheet = readFileSync(new URL('./JokeSheet.jsx', import.meta.url), 'utf8');
  const lesson = readFileSync(new URL('../../screens/Lesson.jsx', import.meta.url), 'utf8');

  it('a sheet titled "בדיחה לפני שמתחילים?", skipped in one tap (its close button, a tap outside, Escape or "מתחילים")', () => {
    expect(JOKE_TITLE).toBe('בדיחה לפני שמתחילים?');
    expect(sheet).toMatch(/<Sheet open=\{open\} onOpenChange=\{\(o\) => \{ if \(!o\) close\(\); \}\} title=\{JOKE_TITLE\} footer=\{<JokeStart onDone=\{close\} ref=\{startRef\} \/>\}>/);
    expect(sheet).not.toMatch(/dismissible=\{false\}/);
    // marked as shown only once it shows
    expect(sheet).toMatch(/if \(!live \|\| !j\) return;\s*markJoke\(day\);/);
  });

  it('the lesson shows it with its kind, waits with its keys while it is up, and starts its clock again after', () => {
    expect(lesson).toMatch(/import JokeSheet from '@\/components\/lesson\/JokeSheet\.jsx';/);
    expect(lesson).toMatch(/<JokeSheet kind=\{spec\.kind\} onOpenChange=\{onJoke\} \/>/);
    expect(lesson).toMatch(/if \(done \|\| chatOpen \|\| helpOpen \|\| exitOpen \|\| tutorOpen \|\| remedy \|\| jokeOpen\) return;/);
    expect(lesson).toMatch(/startedAt: Date\.now\(\), itemStartedAt: Date\.now\(\)/);
  });
});
