import { forwardRef, useEffect, useState } from 'react';
import clsx from 'clsx';
import { m, useReducedMotion } from 'motion/react';
import { Star, Check, Lock, Crown, Trophy } from 'lucide-react';
import { EASE, SPRING, entrance } from '@/lib/motion.js';

// The padlock that lifts off a stop just reached (solid, drawn over the stop's mark).
const GLYPH = {
  lock: <path d="M10.5 13v-2.8a5.5 5.5 0 0 1 11 0V13h.8A2.7 2.7 0 0 1 25 15.7v8.6A2.7 2.7 0 0 1 22.3 27H9.7A2.7 2.7 0 0 1 7 24.3v-8.6A2.7 2.7 0 0 1 9.7 13h.8Zm3 0h5v-2.8a2.5 2.5 0 0 0-5 0V13Z" />,
};

/** The stop's mark as a line icon (v7). */
const LINE = { star: Star, check: Check, lock: Lock, crown: Crown, trophy: Trophy };

/** Under the current stair: one mark per lesson in it, filled as lessons are done. */
function LessonMarks({ parts, of, fillLast }) {
  // Coming back from a lesson, the mark it earned fills in front of the student.
  const [shown, setShown] = useState(fillLast ? Math.max(0, parts - 1) : parts);
  useEffect(() => {
    if (shown === parts) return undefined;
    const t = setTimeout(() => setShown(parts), 260);
    return () => clearTimeout(t);
  }, [parts, shown]);
  return (
    <span className="node-marks" aria-hidden="true">
      {Array.from({ length: of }, (_, k) => <i key={k} className={clsx(k < shown && 'on')} />)}
    </span>
  );
}

/** Gold flecks that fly out of a stop the moment it is completed. */
function Burst() {
  return (
    <span className="node-burst" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return <m.i key={i} initial={entrance({ x: 0, y: 0, scale: 0.4, opacity: 1 })} animate={{ x: Math.cos(a) * 58, y: Math.sin(a) * 58, scale: 1, opacity: 0 }} transition={{ duration: 0.7, delay: 0.25, ease: EASE.burst }} />;
      })}
    </span>
  );
}

/**
 * A stop on the path: a stair block with a solid riser that sinks when pressed (the app is named for stairs).
 * locked (grey stone), current (the unit's colour, with a ring of how far its five stages went), done (its mastery check
 * passed: a check), open (passed over by a test, its mastery check waiting: an outlined star), mastered (gold with a
 * crown once the unit's review is passed), preview (the first stop of the next unit: a calm star in its colour,
 * PRODUCT2-37), and the trophy that closes a unit. `unlocking`: the stop just reached opens in front of the student, once
 * (its padlock lifts off and the stop pops; under reduced motion it is simply open).
 */
const PathNode = forwardRef(function PathNode({ state, kind, parts, of, pct, fillLast, label, expanded, onClick, mastered, celebrate, unlocking, title, sub }, ref) {
  const reduce = useReducedMotion();
  const glyph = kind === 'review' ? 'trophy' : state === 'done' ? (mastered ? 'crown' : 'check') : state === 'locked' ? 'lock' : 'star';
  const opening = unlocking && !reduce;
  const Icon = LINE[glyph];
  return (
    <m.div
      className={clsx('node-slot', state === 'current' && 'has-ring', kind === 'review' && 'is-review', `slot-${state}`, mastered && state === 'done' && 'is-mastered')}
      initial={(celebrate || opening) && !reduce ? entrance({ scale: 0.7 }) : false} animate={{ scale: 1 }} transition={{ ...SPRING.bounce, delay: opening ? 1 : 0.2 }}
      style={state === 'current' && kind === 'node' ? { '--pct': `${Math.round((pct ?? (parts || 0) / (of || 1)) * 100)}%` } : undefined}
    >
      {state === 'current' && <span className="node-halo" aria-hidden="true" />}
      {state === 'current' && kind === 'node' && <LessonMarks parts={parts} of={of} fillLast={fillLast} />}
      {celebrate && !reduce && <Burst />}
      {opening && <span className="node-unlock" aria-hidden="true"><svg viewBox="0 0 32 32" fill="currentColor">{GLYPH.lock}</svg></span>}
      <button type="button" ref={ref} className={clsx('node', `node-${state}`, mastered && state === 'done' && 'node-mastered')} aria-expanded={expanded} aria-label={label} onClick={onClick}>
        {/* v7: the stop's mark is a thin line icon (Bevel's), in a circle of the unit's colour */}
        <span className="node-dot" aria-hidden="true"><Icon size={20} strokeWidth={glyph === 'check' ? 2.6 : 1.9} className="node-glyph" /></span>
        {/* v7: the stop is a card in the plan, its name and where it stands written beside its mark (the button's name
            stays its label, which says both) */}
        {title && <span className="node-text" aria-hidden="true"><span className="node-title">{title}</span>{sub && <span className="node-sub">{sub}</span>}</span>}
      </button>
    </m.div>
  );
});

export default PathNode;
