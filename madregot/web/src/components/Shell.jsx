import { useEffect, useRef } from 'react';
import { NavLink, useLocation, useNavigationType, useOutlet } from 'react-router-dom';
import { AnimatePresence, m, usePresence, useReducedMotion } from 'motion/react';
import { House, Target, ClipboardCheck, Sparkles, User } from 'lucide-react';
import { entrance } from '@/lib/motion.js';
import { useApp, today } from '@/lib/store.js';
import { chestWaits } from '@/lib/wardrobe.js';
import { hasNewWork } from '@/lib/classWork.js';
import { hasUnreadReply } from '@/lib/help.js';

import { localized, t, dirOf } from '@/lib/i18n.js';
let TABS = localized(() => ([
  { to: '/', label: t('shell.shell.1'), icon: House, end: true },
  { to: '/quests', label: t('shell.shell.2'), icon: Target },
  { to: '/exams', label: t('shell.shell.3'), icon: ClipboardCheck },
  { to: '/assistant', label: t('shell.shell.4'), icon: Sparkles },
  { to: '/me', label: t('shell.shell.5'), icon: User },
]), (v) => { TABS = v; });

/**
 * Student layout: content plus the tab bar (bottom on phones, top on wide screens). The missions tab carries a dot
 * when the teacher gave work since the student last opened it (TEACHER-5 §6), or replied to a help request and the
 * reply is not read yet (TEACHER-6 §4); only in a class. And for every student, while a piece for מדי waits in the
 * day's quest chest, not chosen yet (PRODUCT2-36: the end of a lesson or of a teaching stage says it waits there).
 */
/** iOS's push and pop: 340ms on its curve (tokens.css --ease-ios). */
const IOS = { duration: 0.34, ease: [0.32, 0.72, 0, 1] };

/**
 * One screen of the shell. While it is the current one it comes in (entrance); once the next one replaces it on a push
 * or a pop (v7) it stays where it was on the glass (fixed at the place it had, whatever the new screen does with the
 * scroll; over the page's own background, which would hide anything under it), drifts the other way and fades as the
 * new one slides in, as the screen underneath does on iOS: 200ms, quicker than the 340ms arrival, transform and opacity
 * only, never clickable or read out. A tab switch and a replace let it go at once, and so does every change under
 * reduced motion (Shell renders no AnimatePresence then, and usePresence is always present). useReducedMotion reads
 * the setting before the first render, so the screen is never mounted twice.
 */
function Frame({ nav, initial, children }) {
  const [present, done] = usePresence();
  const ref = useRef(null);
  const at = useRef(null);
  // where it is, read once as it starts to leave: in the render that replaces it, before the new screen is in the page
  // and ScrollRestoration moves the scroll
  if (!present && !at.current && ref.current) {
    const r = ref.current.getBoundingClientRect();
    at.current = { top: r.top, left: r.left, width: r.width, dx: nav.current.dx };
  }
  useEffect(() => {
    if (present) return undefined;
    const el = ref.current;
    if (!el || !at.current?.dx || typeof el.animate !== 'function') { done?.(); return undefined; }
    const a = el.animate([{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: `translateX(${Math.round(-at.current.dx * 2.2)}px)` }],
      { duration: 200, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' });
    a.finished.then(() => done?.(), () => done?.());
    return () => a.cancel();
  }, [present]); // eslint-disable-line react-hooks/exhaustive-deps
  const leaving = !present && at.current;
  return (
    <m.div ref={ref} className="screen" initial={initial} animate={{ opacity: 1, x: 0 }} transition={IOS} aria-hidden={leaving ? true : undefined} inert={leaving ? true : undefined}
      style={leaving ? { position: 'fixed', top: at.current.top, left: at.current.left, width: at.current.width, zIndex: 0, pointerEvents: 'none' } : undefined}>
      {children}
    </m.div>
  );
}

export default function Shell() {
  const { pathname } = useLocation();
  const nav = useNavigationType();
  // v7: a screen pushed on top (a stair, the topics, settings) slides in from the side the reading goes to, with a
  // short fade, as on iOS; back (a pop) slides in from the other side; a tab's own screen only fades in (a tab switch
  // does not move sideways). Under reduced motion only the fade stays (lib/motion.js entrance).
  const tab = TABS.some((x) => x.to === pathname);
  const dx = tab || nav === 'REPLACE' ? 0 : (nav === 'POP' ? -28 : 28) * (dirOf() === 'rtl' ? -1 : 1);
  // the screen that leaves reads the move that replaced it here (its own props are the ones it came in with)
  const move = useRef({ dx });
  move.current.dx = dx;
  const outlet = useOutlet();
  const still = useReducedMotion();
  // new work from the teacher, or a reply from the teacher not read yet (TEACHER-6 §4)
  const newWork = useApp((s) => !!s.profile?.token && (hasNewWork(s.classWork, s.workOutbox) || hasUnreadReply(s.classWork)));
  const chest = useApp((s) => chestWaits(s.days, s.look, today()));
  return (
    <div className="shell">
      <nav className="tabbar" aria-label={t('shell.shell.6')} data-region="nav">
        <span className="tabbar-brand" aria-hidden="true">{t('shell.shell.7')}</span>
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `tab${isActive ? ' active' : ''}`}>
            <Icon size={22} aria-hidden="true" />
            {to === '/quests' && (newWork || chest) && <i className="tab-dot" aria-hidden="true" />}
            <span>{label}{to === '/quests' && newWork && <span className="visually-hidden">{t('shell.shell.8')}</span>}{to === '/quests' && chest && <span className="visually-hidden">{t('shell.shell.9')}</span>}</span>
          </NavLink>
        ))}
      </nav>
      <main className="shell-main">
        {/* each screen comes in as it opens, from a visible start (the first screen, drawn before motion's features
            have loaded, at once: entrance). The slide is short and ends at no transform at all (motion writes none),
            so a position: fixed element inside the screen (the jump-back button) is fixed again once it has landed. */}
        {still ? <Frame key={pathname} nav={move} initial={entrance({ opacity: 0.4, x: dx })}>{outlet}</Frame> : (
          <AnimatePresence initial={false}>
            <Frame key={pathname} nav={move} initial={entrance({ opacity: 0.4, x: dx })}>{outlet}</Frame>
          </AnimatePresence>
        )}
      </main>
    </div>
  );
}
