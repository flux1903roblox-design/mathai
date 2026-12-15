// A joke before practice (the class's teacher likes a good joke, and a light start helps): מדי asks "בדיחה לפני
// שמתחילים?", a tap on "מה התשובה?" tells the punchline, and "מתחילים" (or the close button, a tap outside, Escape)
// goes to the first exercise. At most once a day on this device (nudges.jokeDay, kept with the device's other one-time
// notes), and only before practice: never in a check, a class exam, an exam's practice, the placement test or a jump,
// where there is one try and no help. Nothing at all when the browser keeps nothing (a private window would bring it
// back on every lesson), in Arabic (the jokes are Hebrew), or under automation (the browser tests and the store's
// screenshots open lessons on a fresh device every time). The jokes load with import() once one is due
// (content/jokes.js), so neither the first load nor the lesson carries them; if they are not here quickly, the lesson
// has begun and no joke comes.
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/lib/store.js';
import { today } from '@/lib/days.js';
import { locale } from '@/lib/i18n.js';
import { pageStorage } from '@/lib/durable/storage.js';
import Mascot from '@/components/Mascot.jsx';
import { MathText } from '@/components/MathText.jsx';
import { Button, Sheet } from '@/components/ui.jsx';
import '@/styles/lazy/lesson.css'; // the punchline's rule sits with the lesson's (.joke-line); the rest is the app's own

/** The lessons that are practice: a stage's lesson (node), a review and the multiplication facts. Any other is a test. */
export const JOKE_KINDS = Object.freeze(['node', 'review', 'facts']);
/** How long the jokes may take to arrive (ms): later than this the student has started, and no joke comes. */
export const JOKE_WAIT = 1200;
export const JOKE_TITLE = 'בדיחה לפני שמתחילים?';
export const JOKE_REVEAL = 'מה התשובה?';
export const JOKE_START = 'מתחילים';

/**
 * Is a joke due before this lesson? Practice only, in Hebrew, on a device that keeps what it is told (`kept`), not under
 * automation (`auto`), and not on a day one was shown already (`seen`: nudges.jokeDay, `day`: today()).
 * @param {{ kind?: string, day: string, seen?: string | null, lang?: string, kept?: boolean, auto?: boolean }} o
 */
export function jokeDue({ kind, day, seen = null, lang = 'he', kept = true, auto = false }) {
  return JOKE_KINDS.includes(kind) && lang === 'he' && kept && !auto && !!day && seen !== day;
}

/** The day's joke: the next one each day, every one of them before the first comes back. */
export function jokeOf(list, day) {
  const n = Math.floor(Date.parse(`${day}T12:00:00Z`) / 86_400_000);
  if (!list.length) return null;
  return list[Number.isFinite(n) ? ((n % list.length) + list.length) % list.length : 0];
}

/** Does this browser keep what the app saves? A blocked or private storage reads as no (no joke rather than one a lesson). */
function keeps() {
  try { return !!pageStorage(); } catch { return false; }
}
/** Is the page driven by a test robot (navigator.webdriver)? */
const automated = () => { try { return globalThis.navigator?.webdriver === true; } catch { return false; } };

/** The joke was shown today on this device: it does not come again before tomorrow. */
export const markJoke = (day) => useApp.getState().setNudge({ jokeDay: day });

/**
 * The joke for a lesson of this `kind` on `day`, or null: due (jokeDue, with this device's language, storage and driver
 * unless `env` says), and loaded within `wait` ms (`clock` reads the time). It is not marked as shown here (markJoke).
 * @param {{ kind?: string, day?: string, load?: () => Promise<{ JOKES: ReadonlyArray<{ q: string, a: string }> }>, wait?: number, clock?: () => number, env?: { lang?: string, kept?: boolean, auto?: boolean } }} o
 */
export async function pickJoke({ kind, day = today(), load = () => import('@/content/jokes.js'), wait = JOKE_WAIT, clock = Date.now, env = {} }) {
  const seen = useApp.getState().nudges?.jokeDay ?? null;
  if (!jokeDue({ kind, day, seen, lang: env.lang ?? locale(), kept: env.kept ?? keeps(), auto: env.auto ?? automated() })) return null;
  const asked = clock();
  let list;
  try { list = (await load()).JOKES; } catch { return null; } // offline before the service worker has it: no joke today
  if (clock() - asked > wait || !Array.isArray(list)) return null;
  return jokeOf(list, day);
}

/**
 * The sheet's body: מדי beside the question, then "מה התשובה?" until it is pressed, and in its place the punchline. The
 * place is a polite live region from the start, so a screen reader reads the punchline when it arrives.
 */
export function JokeCard({ joke, shown, onReveal }) {
  return (
    <>
      <div className="ob-ask ob-ask-madi sheet-ask">
        <Mascot mood={shown ? 'happy' : 'thinking'} size={64} className="ob-madi" />
        <p className="ob-bubble"><MathText text={joke.q} /></p>
      </div>
      <div className="joke-a" aria-live="polite">
        {shown
          ? <p className="joke-line"><MathText text={joke.a} /></p>
          : <Button variant="secondary" className="btn-block" onClick={onReveal}>{JOKE_REVEAL}</Button>}
      </div>
    </>
  );
}

/** The sheet's one action, at its foot: to the first exercise, whether the punchline was read or not. */
export function JokeStart({ onDone, ref }) {
  return <Button className="btn-block btn-lg" onClick={onDone} ref={ref}>{JOKE_START}</Button>;
}

/**
 * The joke before a lesson of this `kind`. `onOpenChange(open)` tells the lesson while it is up (the lesson's keys wait,
 * and its clock starts again when it closes).
 */
export default function JokeSheet({ kind, onOpenChange }) {
  const [joke, setJoke] = useState(null);
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const startRef = useRef(null);
  useEffect(() => {
    const day = today();
    let live = true;
    // marked as shown only when it shows: a lesson left before the jokes arrived keeps today's for the next one
    pickJoke({ kind, day }).then((j) => {
      if (!live || !j) return;
      markJoke(day);
      setJoke(j); setOpen(true); onOpenChange?.(true);
    }).catch(() => {});
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!joke) return null;
  const close = () => { setOpen(false); onOpenChange?.(false); };
  // the button goes, so the focus goes on to "מתחילים", while the live region reads the punchline
  const reveal = () => { setShown(true); startRef.current?.focus(); };
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) close(); }} title={JOKE_TITLE} footer={<JokeStart onDone={close} ref={startRef} />}>
      <JokeCard joke={joke} shown={shown} onReveal={reveal} />
    </Sheet>
  );
}
