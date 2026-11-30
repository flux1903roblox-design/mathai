import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { Check, BookOpen, ChevronDown, ChevronLeft, ArrowUp, ArrowDown, ArrowLeft, School, Sparkles, Flame } from 'lucide-react';
import { useApp, useStreak, today } from '@/lib/store.js';
import { questProgress, goalProgress } from '@/lib/quests.js';
import { topicsFor, pathColours } from '@/content/topics.js';
import { schoolMonth } from '@/learn/programme.ts';
import { unitNodes, chestAfter, chestOpen, stairProgress, unitProgress, unitCountText, addedStairNote, journey } from '@/lib/path.js';
import { PARTS, JUMP_LEN, REVIEW_LEN } from '@/lib/lessonRules.js';
import { MASTERY_N, checkWaits, PRACTICE_AGAIN } from '@/learn/mastery.ts';
import { savedPlace } from '@/learn/stairStatus.ts';
import PathNode from '@/components/PathNode.jsx';
import StorageBanner from '@/components/durable/StorageBanner.jsx';
import OfflineChip from '@/components/durable/OfflineChip.jsx';
import InstallSheet, { InstallCard } from '@/components/durable/InstallSheet.jsx';
import { showLearnCard } from '@/lib/durable/install.js';
import { showBackupLine } from '@/lib/durable/vault.js';
import Chest from '@/components/map/Chest.jsx';
import { Emblem } from '@/components/map/emblems.jsx';
import { Button } from '@/components/ui.jsx';
import Ring, { Count } from '@/components/Ring.jsx';
import Mascot from '@/components/Mascot.jsx';
import { useAIStatus, aiAccess } from '@/lib/account.js';
import RepairCard, { useRepairOn } from '@/components/learn/RepairCard.jsx';
import { homeCard } from '@/lib/homeCards.js';
import { routeOf, stairStage, STAGE_NAME, STAGE_N } from '@/learn/recommend.ts';
import { todayRoute, missionFor } from '@/learn/mission.ts';
import { skillId } from '@/learn/skills.ts';
import { mapTopics, mapFocus, onMap, nodeRoute } from '@/learn/next.ts';
import { useNext } from '@/lib/useLearn.js';
import { ensureTopics } from '@/learn/content/index.ts';
import NextBanner from '@/components/learn/NextBanner.jsx';
import { MathText } from '@/components/MathText.jsx';
import { urgentWork, urgentText } from '@/lib/classWork.js';
import { chestItem } from '@/lib/wardrobe.js';
import ClassGoalCard, { ClassGoalMoment } from '@/components/learn/ClassGoalCard.jsx';

import { t as tr, fmtDate } from '@/lib/i18n.js';
// the Sunday recap's card (STUDENT-6) loads only from Sunday to Tuesday, and not back from a lesson; the card itself
// applies the whole rule (lib/recap.js), so the home screen's first download carries none of it
const RecapCard = lazy(() => import('@/components/learn/RecapCard.jsx'));
// the picture of what a unit's chest holds loads with the first chest card opened (Madi's accessories are not in the boot bundle)
const ItemArt = lazy(() => import('@/components/mascot/Accessories.jsx').then((m) => ({ default: m.ItemArt })));
// מדי at the stop the student is on, who walks there after a stair is done (PRODUCT2-37); loaded after the map is drawn
const Walker = lazy(() => import('@/components/map/Walker.jsx'));
// The locations whose arrival was already played: the walk and the unlock come once, not again on a re-render or Back.
const arrived = new Set();
// the one-time line about the backup that is on by default (COUNCIL2-24): loaded only while it is due
const BackupLine = lazy(() => import('@/components/durable/BackupLine.jsx'));

// v7 (Bevel): the plan is a column of rounded white cards, one per stop, the current one with a black pill; a stop's
// details open in a sheet that rises from the bottom (components/learn/StairSheet.jsx, the lesson's start), laid out like
// a workout's plan. The sheet's file and its stylesheet load with the first stop opened, or when the home screen is idle.
const loadStairSheet = () => import('@/components/learn/StairSheet.jsx');
const StairSheetLazy = lazy(loadStairSheet);

/** A stop's sheet: mounted from the first time it opens (so it closes with its animation), and loaded then. */
function StairSheet({ open, ...rest }) {
  const [ever, setEver] = useState(!!open);
  if (open && !ever) setEver(true);
  if (!ever) return null;
  return <Suspense fallback={null}><StairSheetLazy open={open} {...rest} /></Suspense>;
}

/** How long a card winds up before its lesson opens (ux-motion 2: 60 to 200ms). */
export const WIND_UP_MS = 120;

function NodeCard({ n, t, onStart, next }) {
  const top = t.levels.length;
  if (n.kind === 'review') {
    return (
      <div className="node-card" role="group" aria-label={n.title}>
        <p className="node-card-title">{tr('shell.learn.1')}</p>
        <p className="node-card-sub">{n.state === 'locked' ? tr('shell.learn.2') : tr('shell.learn.3', { REVIEW_LEN })}</p>
        {n.state !== 'locked' && <Button className="btn-block" onClick={(e) => onStart(`/lesson/${t.id}/${top}?kind=review`, e)}>{n.state === 'done' ? tr('shell.learn.4') : tr('shell.learn.5')}</Button>}
      </div>
    );
  }
  return <StairCard n={n} t={t} onStart={onStart} next={next} />;
}

/**
 * A stair's card on the path (Duolingo's node popover): its name, the stage that comes next, and one START that opens
 * it. A stair is done only after its mastery check; one passed over (placement, a jump test) or kept from before
 * mastery checks existed offers its check. Its main button is learn/next.ts nodeRoute, the same route the plan gives
 * this stair; when the plan's next step is this stair but a different activity (`next`), that step leads the card
 * and the card's own buttons step back.
 */
function StairCard({ n, t, onStart, next }) {
  const skill = skillId(t.id, n.level);
  const rec = useApp((s) => s.learn.skills[skill]);
  const st = stairStage(skill, rec);
  const own = nodeRoute(n, rec);
  const lead = next && next.to !== own ? next : null;
  const main = lead ? 'secondary' : 'primary';
  const check = routeOf.check(skill, 'mastery');
  const mastered = n.state === 'done' && !!rec?.mastered;
  // after a failed mastery check: practice first, and the card says so in the result screen's words
  const waits = checkWaits(rec);
  const path = useApp((s) => s.path);
  const added = addedStairNote(n, path);
  return (
    <div className="node-card" role="group" aria-label={n.title}>
      <p className="node-card-title">{n.title}</p>
      {added && <p className="node-card-sub node-card-added">{added}</p>}
      {lead && <p className="node-card-sub node-card-next">{tr('shell.learn.6')}<MathText text={lead.title} /></p>}
      {lead && <Button className="btn-block node-next-btn" onClick={(e) => onStart(lead.to, e)}>{tr('shell.learn.7')}</Button>}
      {n.state === 'current' && <p className="node-card-sub">{tr('shell.learn.8')}{STAGE_N[st]}{tr('shell.learn.9')}{STAGE_NAME[st]}{waits ? `. ${PRACTICE_AGAIN}` : ''}</p>}
      {/* a lesson left in the middle (its place is kept, learn/stairStatus.ts) goes on, as a finished stage does */}
      {n.state === 'current' && <Button variant={main} className="btn-block node-start-btn" onClick={(e) => onStart(own, e)}>{rec?.taught?.A || n.parts || savedPlace(rec) ? tr('shell.learn.10') : tr('shell.learn.5')}</Button>}
      {n.state === 'current' && <Button variant="ghost" className="btn-block btn-sm" onClick={() => onStart(`/learn/${t.id}/${n.level}`)}>{tr('shell.learn.11')}</Button>}
      {mastered && <p className="node-card-sub">{tr('shell.learn.12')}</p>}
      {n.state === 'done' && !mastered && <p className="node-card-sub">{waits ? PRACTICE_AGAIN : `${tr('shell.learn.13')}${MASTERY_N}${tr('shell.learn.14')}`}</p>}
      {n.state === 'open' && <p className="node-card-sub">{waits ? PRACTICE_AGAIN : `${tr('shell.learn.15')}${MASTERY_N}${tr('shell.learn.16')}`}</p>}
      {n.state === 'locked' && <p className="node-card-sub">{tr('shell.learn.17')}{JUMP_LEN}{tr('shell.learn.18')}</p>}
      {(n.state === 'open' || (n.state === 'done' && !mastered)) && <Button variant={main} className="btn-block" onClick={(e) => onStart(waits ? own : check, e)}>{waits ? tr('shell.learn.toPractice') : tr('shell.learn.19')}</Button>}
      {n.state === 'open' && <Button variant="ghost" className="btn-block btn-sm" onClick={() => onStart(`/learn/${t.id}/${n.level}`)}>{tr('shell.learn.20')}</Button>}
      {mastered && <Button variant="secondary" className="btn-block" onClick={() => onStart(`/learn/${t.id}/${n.level}`)}>{tr('shell.learn.20')}</Button>}
      {n.state === 'done' && <Button variant="ghost" className="btn-block btn-sm" onClick={() => onStart(`/lesson/${t.id}/${n.level}?part=${PARTS}`)}>{tr('shell.learn.21')}</Button>}
      {n.state === 'locked' && <Button variant="secondary" className="btn-block" onClick={() => onStart(`/lesson/${t.id}/${n.level}?kind=jump`)}>{tr('shell.learn.22')}</Button>}
    </div>
  );
}

/**
 * The chest's card: what it holds for Madi before it opens (no surprises, STUDENT-3), and after, a way to try it on.
 */
function ChestCard({ topic, open, half, onTry }) {
  const item = chestItem(topic);
  return (
    <div className="node-card" role="group" aria-label={tr('shell.learn.23')}>
      <p className="node-card-title">{open ? tr('shell.learn.24') : tr('shell.learn.23')}</p>
      <div className="chest-card-item">
        <Suspense fallback={<span className="chest-card-art" />}>{item ? <ItemArt id={item.id} className="chest-card-art" /> : <span className="chest-card-art" />}</Suspense>
        <p className="node-card-sub">{open ? tr('shell.learn.25', { name: item?.name }) : half === 1 ? tr('shell.learn.chestFirst', { name: item?.name }) : tr('shell.learn.26', { name: item?.name, half })}</p>
      </div>
      {open && item && <Button variant="secondary" className="btn-block" onClick={() => onTry(`/me/madi?try=${item.id}`)}>{tr('shell.learn.27')}</Button>}
    </div>
  );
}

/** The key of the last finished stop in a unit: the one a lesson just completed. */
function lastDoneKey(topic) {
  const { path } = useApp.getState();
  const done = unitNodes(topic, path).filter((x) => x.state === 'done');
  const last = done[done.length - 1];
  return last ? `${topic}:${last.kind}:${last.level}` : null;
}

/**
 * A unit folded into one row, one tap away (PRODUCT2-37): its emblem, name and count; the row opens it in place. The
 * unit's name is a heading, so a screen reader's list of headings still names every unit.
 */
function UnitRow({ t, colour, n, mastered, onOpen }) {
  const skills = useApp((s) => s.learn.skills);
  const path = useApp((s) => s.path);
  const prog = unitProgress(t.id, path, skills);
  return (
    <section className={clsx('unit-row', `ch-${colour || t.color}`, mastered && 'is-mastered')}>
      <h2 className="unit-row-h">
        <button type="button" className="unit-row-btn" aria-expanded="false" onClick={() => onOpen(t.id)}>
          <Emblem topic={t.id} />
          <span className="unit-row-text">
            <span className="unit-title">{t.title}</span>
            <span className="unit-label">{t.bridge ? tr('shell.learn.28') : tr('shell.learn.29', { n })}{'\u00a0· '}<span className="unit-count">{unitCountText(prog)}</span></span>
          </span>
          <ChevronDown size={22} aria-hidden="true" className="unit-row-go" />
        </button>
      </h2>
    </section>
  );
}

function Unit({ t, colour, n, nodes, open, setOpen, onStart, currentRef, focusKey, focusNext, fresh, mastered, celebrate, preview, onUnfold, arrive, unfolded }) {
  const skills = useApp((s) => s.learn.skills);
  const path = useApp((s) => s.path);
  // the unit's counters move from the first stage: stairs done (mastered) once there is one, before that stages done,
  // and a thin bar of all its stages under the name
  const prog = unitProgress(t.id, path, skills);
  const half = chestAfter(t.id);
  // the chest opens as the store awards it: once every stair up to it is done (not a stair done out of order)
  const chest = chestOpen(t.id, path);
  return (
    <section className={clsx('unit', `ch-${colour || t.color}`, `world-${t.id}`, mastered && 'is-mastered', preview && 'is-preview')} aria-labelledby={`unit-${t.id}`}>
      {/* the unit's banner, as on Duolingo's path: which unit, its name, and the guidebook; it stays on top while its path
          scrolls. The fractions floor is not one of the grade's units: it is named יסודות and has no number. The heading's
          name is the unit's name, then its label (number and count), as a folded unit's row says them: a screen reader's
          list of headings numbers every unit, open or folded, and the label stays where the eye reads it */}
      <header className="unit-head" data-region="banner">
        <Emblem topic={t.id} />
        <div className="unit-head-text">
          <h2 id={`unit-${t.id}`} className="unit-title" tabIndex={-1} aria-labelledby={`unit-${t.id} unit-${t.id}-label`}>{t.title}</h2>
          <p id={`unit-${t.id}-label`} className="unit-label">{t.bridge ? tr('shell.learn.28') : tr('shell.learn.29', { n })}{'\u00a0· '}<span className="unit-count">{unitCountText(prog)}</span></p>
          <div className="unit-bar" role="progressbar" aria-label={tr('shell.learn.30', { title: t.title })} aria-valuemin={0} aria-valuemax={prog.of} aria-valuenow={prog.stages} aria-valuetext={tr('shell.learn.31', { stages: prog.stages, of: prog.of })}><i style={{ width: `${(prog.stages / prog.of) * 100}%` }} /></div>
        </div>
        <Link to={`/topic/${t.id}`} className="unit-guide" aria-label={tr('shell.learn.32', { title: t.title })}><BookOpen size={22} aria-hidden="true" /><span>{tr('shell.learn.33')}</span></Link>
      </header>
      <div className="unit-world">
        {/* a unit the student unfolds on this visit lays its stops out one after another (ux-motion 3); the path on
            screen when the map opens is drawn at once */}
        <ol className={clsx('path', unfolded && 'cascade')} data-region="path">
          {nodes.map((node) => {
            const key = `${t.id}:${node.kind}:${node.level}`;
            const isOpen = open === key;
            // the plan's next step is this stair (and not the path's current one): it is marked as the next step
            const isNext = key === focusKey && !!focusNext && node.state !== 'current';
            const rec = node.kind === 'node' ? skills[skillId(t.id, node.level)] : null;
            const pct = node.kind === 'node' ? stairProgress(rec, node.parts) : 0;
            const status = node.preview && node.state === 'current' ? tr('shell.learn.previewStop') : node.state === 'done' ? (mastered ? tr('shell.learn.36') : tr('shell.learn.37')) : node.state === 'open' ? tr('shell.learn.38') : node.state === 'current' ? (node.kind === 'node' ? tr('shell.learn.39', { p0: Math.round(pct * 5) }) : tr('shell.learn.40')) : tr('shell.learn.41');
            const label = `${node.kind === 'review' ? tr('shell.learn.34') : tr('shell.learn.35', { level: node.level, title: node.title })}. ${status}`;
            // what the card says under the stop's name: the stage it is on, in the stair page's words
            const st = node.kind === 'node' && node.state === 'current' && !node.preview ? stairStage(skillId(t.id, node.level), rec) : null;
            const sub = st ? `${tr('shell.learn.8')}${STAGE_N[st]}${tr('shell.learn.9')}${STAGE_NAME[st]}` : status;
            // the stop the student is on: מדי stands on its card, and walks in once
            const here = node.state === 'current' && !node.preview && key === focusKey;
            return [
              <li key={key} className={clsx('path-step', here && 'is-here')}>
                <div className={clsx('node-anchor', node.state === 'current' && !node.preview && 'is-current')} data-stop={key}>
                  <PathNode
                    ref={key === focusKey ? currentRef : undefined}
                    state={node.preview && node.state === 'current' ? 'preview' : node.state} kind={node.kind} parts={node.parts} of={PARTS} pct={pct} mastered={mastered}
                    fillLast={key === focusKey && fresh === t.id && node.parts > 0}
                    celebrate={celebrate === key} unlocking={here && !!arrive?.from && arrive.opened}
                    title={node.kind === 'review' ? tr('shell.learn.34') : node.title} sub={sub}
                    label={isNext ? tr('shell.learn.43', { label }) : label} expanded={isOpen} onClick={() => setOpen(isOpen ? null : key)}
                  />
                  {/* the current stop's black pill: the card's own call to act (a tap on it opens the stop, as the card does) */}
                  {node.state === 'current' && !node.preview && <span className="node-start" aria-hidden="true">{pct > 0 || savedPlace(rec) ? tr('shell.learn.10') : tr('shell.learn.5')}</span>}
                  {isNext && <span className="node-start node-next" aria-hidden="true">{tr('shell.learn.42')}</span>}
                  {here && <Suspense fallback={null}><Walker side="left" from={arrive?.from} hop={!!arrive && !arrive.from} /></Suspense>}
                </div>
                <StairSheet open={isOpen} onClose={() => setOpen(null)} n={node} t={t} colour={colour}>
                  <NodeCard n={node} t={t} onStart={onStart} next={key === focusKey ? focusNext : null} />
                </StairSheet>
              </li>,
              // halfway along the unit, a treasure chest (not on a unit only previewed)
              !preview && node.kind === 'node' && node.level === half && (
                <li key={`${t.id}:chest`} className="path-step path-chest">
                  <Chest open={chest} celebrate={chest && celebrate === key} expanded={open === `${t.id}:chest`}
                    label={tr('shell.learn.46', { p0: chest ? tr('shell.learn.44') : tr('shell.learn.45', { half }) })} onClick={() => setOpen(open === `${t.id}:chest` ? null : `${t.id}:chest`)} />
                  <StairSheet open={open === `${t.id}:chest`} onClose={() => setOpen(null)} n={{ kind: 'chest' }} t={t} colour={colour}>
                    <ChestCard topic={t.id} open={chest} half={half} onTry={onStart} />
                  </StairSheet>
                </li>
              ),
            ];
          })}
        </ol>
        {preview && (
          <button type="button" className="btn btn-ghost btn-sm unit-more" onClick={() => onUnfold(t.id)}>
            {tr('shell.learn.allStairsOf', { title: t.title })}<ChevronDown size={18} aria-hidden="true" />
          </button>
        )}
      </div>
    </section>
  );
}

/** "עוד שני שיעורים היום שומרים עליו": what keeps a streak at risk (the repair card's own count, RepairCard repairText). */
const keepsIt = (repair) => (Math.max(1, repair?.left || 0) === 1 ? tr('shell.learn.keepsOne') : tr('shell.learn.keepsTwo'));

/**
 * The header's flame (PRODUCT2-40): the streak, and while a missed school day can still be repaired, the kept streak
 * with a calm mark, "מחכה", the number the repair card names. Never 0 beside "הרצף של 4 ימים נשמר"; no red, no countdown.
 */
// v7 (Bevel): the day in three rings under the greeting. The ring of the day is today's XP against the daily goal (the
// header's XP before), the middle one how far the unit the student is on has come, and the third the week: the streak's
// number inside, the ring the days of the last seven with learning. Each is a link, as the header's stats were. The rings
// fill one after another as the screen appears (Ring.jsx), 100ms apart.
const RING = 92;
const RING_STROKE = 10;

/** The days with learning among the last seven (today included), for the week's ring. */
function weekDays(days) {
  const d = new Date(`${today()}T12:00:00Z`);
  let n = 0;
  for (let i = 0; i < 7; i += 1) {
    const k = d.toISOString().slice(0, 10);
    if ((days[k]?.lessons || 0) + (days[k]?.stages || 0) > 0 || (days[k]?.xp || 0) > 0) n += 1;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return n;
}

/**
 * The streak's ring (the header's flame before, PRODUCT2-40): the streak, and while a missed school day can still be
 * repaired, the kept streak with a calm mark, "מחכה", the number the repair card names. Never 0 beside "הרצף של 4 ימים
 * נשמר"; no red, no countdown.
 */
function StreakStat({ streak, days }) {
  const { n, atRisk, repair } = streak;
  const label = atRisk ? tr('shell.learn.streakWaits', { streak: n, keeps: keepsIt(repair) }) : tr('shell.learn.61', { streak: n });
  return (
    <Link to="/quests" className={clsx('top-stat streak day-ring', n > 0 && !atRisk && 'on', atRisk && 'at-risk')} aria-label={label}>
      <Ring value={weekDays(days)} max={7} size={RING} stroke={RING_STROKE} tone="week" delay={200} disc>
        <Count value={n} delay={200} className="ring-num" />
        {atRisk ? <span className="top-stat-risk" aria-hidden="true">{tr('shell.learn.waits')}</span> : <span className="ring-unit">{tr('shell.home.days')}</span>}
      </Ring>
      <span className="day-ring-label" aria-hidden="true"><Flame size={14} strokeWidth={2} />{tr('shell.home.ringWeek')}</span>
    </Link>
  );
}

/**
 * The day's ring: today's XP against the daily goal, by the one rule the quests tab's goal card uses (lib/quests.js
 * goalProgress). It stops at the goal ("20/20", never "35/20"), and a reached goal wears a check.
 */
function XpStat({ todayXp, goalXp, xp }) {
  const goal = goalProgress(todayXp, goalXp);
  const label = goal.reached ? tr('shell.learn.goalDone', { goalXp: goal.of, xp }) : tr('shell.learn.62', { todayXp: goal.have, goalXp: goal.of, xp });
  return (
    <Link to="/quests" className={clsx('top-stat xp day-ring', goal.reached && 'is-done')} aria-label={label}>
      <Ring value={goal.have} max={goal.of} size={RING} stroke={RING_STROKE} tone="day" disc>
        <bdi dir="ltr" className="ring-val"><Count value={goal.have} className="ring-num" /><span className="top-stat-of">/{goal.of}</span></bdi>
        <span className="ring-unit">XP</span>
      </Ring>
      <span className="day-ring-label" aria-hidden="true">{goal.reached && <span className="top-stat-check"><Check size={12} strokeWidth={3} /></span>}{tr('shell.home.ringDay')}</span>
    </Link>
  );
}

/** The unit's ring: the stages done of the unit the student is on, as a share; it opens that unit's guide. */
function UnitStat({ t, prog }) {
  if (!t) return null;
  const pct = prog.of ? Math.round((prog.stages / prog.of) * 100) : 0;
  return (
    <Link to={`/topic/${t.id}`} className="top-stat mastery day-ring" aria-label={tr('shell.home.masteryOf', { title: t.title, stages: prog.stages, of: prog.of })}>
      <Ring value={prog.stages} max={prog.of || 1} size={RING} stroke={RING_STROKE} tone="good" delay={100} disc>
        <bdi dir="ltr" className="ring-val"><Count value={pct} delay={100} className="ring-num" /><span className="top-stat-of">%</span></bdi>
      </Ring>
      <span className="day-ring-label" aria-hidden="true">{tr('shell.home.ringMastery')}</span>
    </Link>
  );
}

/** The greeting by the hour: morning, midday, evening or night. */
function greeting(name) {
  const h = new Date().getHours();
  const key = h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'noon' : h >= 17 && h < 22 ? 'evening' : 'night';
  return tr(`shell.home.${key}`, { name });
}

/**
 * מדי's insight (Bevel's coach card): what comes next on the stair the student is on, in one or two lines, and a
 * round arrow that opens that stair's sheet. Shown when no more important card stands above the plan.
 */
function Insight({ t, node, rec, onOpen }) {
  if (!t || !node || node.kind !== 'node') return null;
  const st = stairStage(skillId(t.id, node.level), rec);
  return (
    <section className="insight" aria-labelledby="insight-title">
      <h2 className="insight-title" id="insight-title"><Mascot size={26} mood="happy" still className="insight-madi" />{tr('shell.home.insightNext')}</h2>
      <p className="insight-text">{tr('shell.home.insightText', { unit: t.title, level: node.level, stair: node.title, n: STAGE_N[st], stage: STAGE_NAME[st] })}</p>
      <div className="insight-foot">
        <span className="insight-from">{tr('shell.home.insightFrom')}</span>
        <button type="button" className="round-btn insight-go" onClick={onOpen} aria-label={tr('shell.home.insightOpen')}><ArrowLeft size={20} strokeWidth={1.9} aria-hidden="true" /></button>
      </div>
    </section>
  );
}

/**
 * "שאלו את מדי כל דבר": the helper's way in, floating over the bottom of the home screen like Bevel's ask bar. It opens
 * the helper's tab; while the tutor is not open yet (its evaluation, lib/account.js 'soon') it says so.
 */
function AskBar() {
  const soon = useAIStatus((s) => aiAccess('chat', s.status).state === 'soon');
  return (
    <Link to="/assistant" className="ask-bar">
      <Mascot size={30} mood="idle" still className="ask-madi" />
      <span className="ask-text">{tr('shell.home.ask')}</span>
      {soon ? <span className="ask-soon">{tr('shell.home.soon')}</span> : <Sparkles size={18} strokeWidth={1.9} aria-hidden="true" className="ask-spark" />}
    </Link>
  );
}

/** Wide screens: the streak, the goal and today's quests sit beside the path. */
function SidePanel({ streak, todayXp, goalXp, freezes, days }) {
  const quests = questProgress(today(), days[today()] || {});
  const goal = goalProgress(todayXp, goalXp);
  const { n, atRisk, repair } = streak;
  return (
    <aside className="learn-side" aria-label={tr('shell.learn.47')}>
      <Link to="/quests" className="side-card side-streak">
        <Flame size={34} aria-hidden="true" className={clsx(n > 0 && !atRisk && 'on', atRisk && 'at-risk')} />
        <span><b>{n === 1 ? tr('shell.learn.48') : tr('shell.learn.49', { streak: n })}</b><span className="muted">{atRisk ? keepsIt(repair) : freezes > 0 ? `${freezes === 1 ? tr('shell.learn.50') : tr('shell.learn.51', { freezes })}` : tr('shell.learn.52')}</span></span>
      </Link>
      <div className="side-card">
        <div className="card-row"><b>{tr('shell.learn.53')}</b><span className="card-num">{goal.have}/{goal.of} XP</span></div>
        <div className="bar" role="progressbar" aria-label={tr('shell.learn.54')} aria-valuemin={0} aria-valuemax={goal.of} aria-valuenow={goal.have}><i style={{ width: `${goal.share * 100}%` }} /></div>
      </div>
      <Link to="/quests" className="side-card">
        <div className="card-row"><b>{tr('shell.learn.55')}</b><span className="card-num">{quests.filter((q) => q.done).length}/3</span></div>
        <ul className="side-quests">{quests.map((q) => <li key={q.id} className={clsx(q.done && 'done')}><span>{q.done && <Check size={16} strokeWidth={3} aria-hidden="true" />}{q.title}</span><span className="card-num">{q.have}/{q.target}</span></li>)}</ul>
      </Link>
      {/* the class goal of the week, small (STUDENT-4); nothing for a student with no class */}
      <ClassGoalCard compact />
    </aside>
  );
}

/**
 * The installed app's shortcut "השיעור של היום" (./#/?go=today, STUDENT-10) opens what TodayCard's button opens: the
 * teacher's work while it is the plan's top, else the mission's next part, or the missions tab when the day's mission
 * is done. The mission is fixed for the day once
 * shown, as TodayCard fixes it. The address is replaced, so Back does not come here again.
 */
function GoToday() {
  const navigate = useNavigate();
  // today's mission from the one plan (learn/next.ts planNext), as TodayCard makes it
  const learn = useApp((s) => s.learn);
  const plan = useNext();
  const { items, fresh } = missionFor(learn, today(), plan.items);
  const went = useRef(false);
  useEffect(() => {
    if (went.current) return;
    went.current = true;
    const { saveMission, learnEvent } = useApp.getState();
    if (fresh && items.length) { saveMission(today(), items); learnEvent({ e: 'mission-start' }); }
    navigate(plan.top?.kind === 'teacher' ? plan.top.to : todayRoute(items), { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/**
 * Load these topics (or skills) when the browser is idle: their teaching and their exercise generators, which are not in
 * the first download (the boot split). A topic already loaded costs nothing.
 */
function usePrefetchTopics(list) {
  const key = [...new Set(list.filter(Boolean).map((x) => String(x).split(':')[0]))].sort().join(',');
  useEffect(() => {
    if (!key) return undefined;
    const run = () => { ensureTopics(key.split(',')).catch(() => {}); };
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(run, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = setTimeout(run, 1500);
    return () => clearTimeout(id);
  }, [key]);
}

export default function Learn() {
  const { search } = useLocation();
  if (new URLSearchParams(search).get('go') === 'today') return <GoToday />;
  return <LearnMap />;
}

function LearnMap() {
  const navigate = useNavigate();
  const { state, key: locKey } = useLocation();
  const { profile, path, days, xp, goalXp, freezes, settleStreak, lastTopic } = useApp();
  // the grade on show: the student's own, or the one a link to a unit asks for (the wardrobe's "ליחידת …")
  const [view, setView] = useState(state?.grade || profile.grade || '7');
  const floorOn = useApp((s) => !!(s.learn.floor ?? null)?.on);
  const [open, setOpen] = useState(null);
  // the units the student unfolded on this visit (the unit they are on is always open: lib/path.js journey)
  const [unfolded, setUnfolded] = useState([]);
  const [away, setAway] = useState(null); // 'up' | 'down' when the current node is off screen
  const [install, setInstall] = useState(false);
  const installHintAt = useApp((s) => s.durable?.installHintAt);
  const currentRef = useRef(null);
  const firstView = useRef(true);
  // the grade's own units, and above them the fractions floor while it is on (the floor check or the student put it there)
  const own = topicsFor(view);
  // the path of the month: a unit of the other grade joins it once the programme teaches it here (PRODUCT2-20)
  const topics = mapTopics(view, floorOn, schoolMonth(today()));
  const topicIds = topics.map((t) => t.id);
  // a unit's number on this path: the grade's own units, then any unit of the other grade that has joined it
  const unitNumber = (t) => topics.filter((x) => !x.bridge).indexOf(t) + 1;
  // each banner's colour on this path: a joined unit never sits beside its own colour
  const colours = pathColours(topics);
  // the streak as the repair card says it (store.js useStreak): kept and at risk while a missed day can be repaired
  const streak = useStreak();
  const todayXp = days[today()]?.xp || 0;
  // "Where I am" follows the one plan (learn/next.ts): back from a lesson, the unit just practised; on a fresh open, the
  // plan's next step when it is a stair of this map (that stair is the focused node); else the unit practised last, else
  // the grade's first unit (the floor above it is never where the map opens by default). A next step that is not a
  // stair of this map (an exam step, a repair, a review, points lost in an exam, the floor check) is the banner above.
  const { top } = useNext();
  const focus = mapFocus({ from: state?.from, top, lastTopic, topicIds, firstId: own[0]?.id, path });
  const focusKey = focus.key;
  const banner = top && !onMap(top, topicIds) ? top : null;
  // the next step's topic and the focused unit's (the stair a tap most likely opens) load while the map is open, when the
  // browser is idle, so the step opens without a wait (the boot split); a card opened on another unit fetches that one
  usePrefetchTopics([top?.skill, focus.topic, open?.split(':')[0]]);
  // only the unit the student is on opens; the next is previewed, the others fold (PRODUCT2-35/37)
  const units = journey(topicIds, path, focus.topic, unfolded);
  const unfold = (id) => {
    setUnfolded((u) => (u.includes(id) ? u : [...u, id]));
    requestAnimationFrame(() => { const h = document.getElementById(`unit-${id}`); h?.scrollIntoView({ block: 'start' }); h?.focus({ preventScroll: true }); });
  };
  // back from a stage or a stair: מדי arrives at the stop the student is on, once (not again on Back to this entry, or a
  // re-render). After a stair is done he walks there from the stop just finished (the stair a mastery check named, else
  // the unit's last done stop), and the stop opens, unless it was open already (a kept stair mastered: opened false);
  // after a stage he hops where he is. The stop just done pops and its ring fills on that same arrival only.
  const [arrive] = useState(() => (state?.from && !arrived.has(locKey) ? { topic: state.from, from: state.nodeDone ? state.stop || lastDoneKey(state.from) : null, opened: state.opened !== false } : null));
  useEffect(() => { if (arrive) arrived.add(locKey); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const repairOn = useRepairOn();
  // the teacher's most urgent work, due within 3 days (only in a class): a chip to the missions tab, unless the banner
  // already names it (the plan's top is the teacher's work: band 1 of learn/next.ts, the same selection)
  const classWork = useApp((s) => s.classWork);
  const workOutbox = useApp((s) => s.workOutbox);
  const urgent = profile.token && banner?.kind !== 'teacher' ? urgentWork(classWork, workOutbox) : null;
  // the Sunday recap (STUDENT-6), decided once as the screen opens, so the card (and the share sheet it opens) stays
  // mounted after it is closed
  const [recapHere] = useState(() => !state?.from && new Date(`${today()}T12:00:00Z`).getUTCDay() < 3);
  // at most one card above the path, the most important (lib/homeCards.js); the install guide that loses waits under the
  // path, and the rest live in the missions tab too
  const installOn = showLearnCard({ profile, days, xp, durable: { installHintAt } });
  const card = homeCard({ repair: repairOn, work: !!urgent, next: !!banner, install: installOn });

  useEffect(() => { settleStreak(); }, [settleStreak]);
  // the stop's sheet loads ahead while the home screen is idle, so a tap on a stop opens it at once
  useEffect(() => { const id = setTimeout(() => { loadStairSheet().catch(() => {}); }, 1200); return () => clearTimeout(id); }, []);
  // The screen opens at the top of the path; back from a lesson, or on another grade, it opens on the place to continue from.
  // On a fresh open the screen opens at the top, unless the plan's next stair is out of view: then it opens on it. With a
  // card above the path it stays at the top: the card is the most important thing today (and the repair card's button goes
  // to that same next step), so it is never scrolled half away; the button back to the current stop points down. While
  // the backup's one-time line is due (COUNCIL2-24) it opens at the top too, so a small phone shows the line.
  useLayoutEffect(() => {
    const first = firstView.current; firstView.current = false;
    if (first && !state?.from) {
      const r = focus.next && !card && !showBackupLine(useApp.getState().backup) ? currentRef.current?.getBoundingClientRect() : null;
      if (r && (r.top < 0 || r.bottom > window.innerHeight * 0.8)) currentRef.current.scrollIntoView({ block: 'center' });
      else window.scrollTo(0, 0);
      return;
    }
    currentRef.current?.scrollIntoView({ block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);
  useEffect(() => {
    const el = currentRef.current; if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    // the bottom 150px are the tab bar and the ask bar (v7): a stop behind them is out of view
    const io = new IntersectionObserver(([e]) => setAway(e.isIntersecting ? null : e.boundingClientRect.top < 0 ? 'up' : 'down'), { threshold: 0.4, rootMargin: '0px 0px -150px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [view, path]);


  // A stair's card launches its lesson (ux-motion 2): a short wind-up, the card dipping 4px, before the screen goes; a
  // second tap meanwhile is the same launch. Under reduced motion, and from anywhere but a card, it goes at once.
  const onStart = (to, e) => {
    const card = e?.currentTarget?.closest?.('.node-card');
    const still = !card || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (still) { navigate(to); return; }
    if (card.classList.contains('is-launching')) return;
    card.classList.add('is-launching');
    setTimeout(() => navigate(to), WIND_UP_MS);
  };
  const otherGrade = view === '7' ? '8' : '7';
  const backupLine = useApp((s) => showBackupLine(s.backup));
  // the unit and the stop the student is on: the middle ring and מדי's insight
  const focusT = topics.find((x) => x.id === focus.topic) || null;
  const skillsNow = useApp((s) => s.learn.skills);
  const focusProg = focusT ? unitProgress(focusT.id, path, skillsNow) : null;
  const focusNode = units.find((u) => u.id === focus.topic)?.nodes?.find((x) => `${focus.topic}:${x.kind}:${x.level}` === focusKey) || null;
  const focusRec = useApp((s) => (focusNode?.kind === 'node' ? s.learn.skills[skillId(focus.topic, focusNode.level)] : null));
  const now = new Date();

  return (
    <div className="learn">
      <header className="learn-top" data-region="header">
        {/* the page's heading for a screen reader's list of headings (COUNCIL2-8); the look stays the bar's */}
        <h1 className="visually-hidden">{tr('shell.learn.56')}{view === '7' ? tr('shell.learn.57') : tr('shell.learn.58')}</h1>
        <p className="learn-date"><span>{fmtDate(now, { weekday: 'long' })}</span><b>{fmtDate(now, { day: 'numeric', month: 'long' })}</b></p>
        <button type="button" className="grade-switch" onClick={() => { setView(otherGrade); setOpen(null); setUnfolded([]); }} aria-label={tr('shell.learn.59', { p0: view === '7' ? tr('shell.learn.57') : tr('shell.learn.58'), p1: otherGrade === '7' ? tr('shell.learn.57') : tr('shell.learn.58') })}>{tr('shell.learn.60')}{view === '7' ? tr('shell.learn.57') : tr('shell.learn.58')}<ChevronDown size={18} aria-hidden="true" />
        </button>
      </header>
      <OfflineChip />
      {card === 'work' && (
        <Link to="/quests" className="learn-work-chip">
          <School size={18} aria-hidden="true" /><span className="learn-work-text">{urgentText(urgent)}</span><ChevronLeft size={18} aria-hidden="true" />
        </Link>
      )}
      <StorageBanner />
      {/* a solo student's backup was turned on by default after the first questions: said once, here (COUNCIL2-24) */}
      {backupLine && <Suspense fallback={null}><BackupLine /></Suspense>}
      {/* on an iPhone in the browser, from the 3rd day: the Home Screen guide, offered once (lib/durable/install.js) */}
      {card === 'install' && <InstallCard onOpen={() => setInstall(true)} />}
      <InstallSheet open={install} onOpenChange={setInstall} />
      {/* the class reached a week's goal this student added to: a short shared moment, once (STUDENT-4) */}
      <ClassGoalMoment />
      {/* the day at a glance (Bevel's home): the greeting, then three rings */}
      <section className="learn-hero">
        <p className="learn-hello">{greeting(profile.name)}</p>
        <div className="day-rings">
          <XpStat todayXp={todayXp} goalXp={goalXp} xp={xp} />
          {focusProg && <UnitStat t={focusT} prog={focusProg} />}
          <StreakStat streak={streak} days={days} />
        </div>
      </section>

      <div className="learn-layout">
      <div className="learn-body cascade">
        {/* a missed school day: two items today keep the streak (STUDENT-5); closed for the day with its X */}
        {card === 'repair' && <RepairCard />}
        {/* the Sunday recap (STUDENT-6): Sunday to Tuesday after a week with learning, once, never right after a lesson */}
        {recapHere && <Suspense fallback={null}><RecapCard afterLesson={!!state?.from} /></Suspense>}
        {/* the next step when it is not a stop of the map (the missions tab leads with it too); while the repair card is
            up, its button already goes to this same next step */}
        {card === 'next' && <NextBanner item={banner} onGo={() => onStart(banner.to)} />}
        {/* with no card more important, מדי's insight: what comes next on the stair the student is on */}
        {!card && !recapHere && <Insight t={focusT} node={focusNode} rec={focusRec} onOpen={() => setOpen(focusKey)} />}
        {/* the plan: units, each a heading over its stops as rounded cards, the current stop with a black pill */}
        <h2 className="plan-title">{tr('shell.home.plan')}</h2>
        {units.map(({ id, mode, nodes }) => {
          const t = topics.find((x) => x.id === id);
          const mastered = (path[id]?.reviews || 0) > 0;
          if (mode === 'folded') return <UnitRow key={id} t={t} colour={colours[id]} n={unitNumber(t)} mastered={mastered} onOpen={unfold} />;
          return (
            <Unit key={id} t={t} colour={colours[id]} n={unitNumber(t)} nodes={nodes} open={open} setOpen={setOpen} onStart={onStart} currentRef={currentRef} focusKey={focusKey} focusNext={focus.next} fresh={arrive?.topic}
              mastered={mastered} celebrate={arrive?.topic === id ? arrive.from : null} preview={mode === 'preview'} onUnfold={unfold} arrive={id === focus.topic && arrive?.topic === id ? arrive : null} unfolded={unfolded.includes(id)} />
          );
        })}
        {/* the Home Screen guide when a more important card stood above the path: it waits here, under the path */}
        {installOn && card !== 'install' && <InstallCard onOpen={() => setInstall(true)} />}
        {/* the end of the path: every topic and how far each one is. What the app has of the Ministry's programme is for
            the adults (the topics tab, the parents' and the teacher's screens), not the child's path (PRODUCT2-41) */}
        <div className="path-end">
          <Link to="/topics" className="btn btn-ghost btn-sm">{tr('shell.learn.64')}</Link>
        </div>
      </div>
      <SidePanel streak={streak} todayXp={todayXp} goalXp={goalXp} freezes={freezes} days={days} />
      </div>

      {/* the bottom row over the tab bar (v7): the ask bar, and beside it, while the current stop is out of view, the round
          way back to it, so it never floats over the plan's cards (PRODUCT2-40's "never covers a unit's emblem") */}
      <div className="ask-row">
        <AskBar />
        {away && (
          <button type="button" className="jump-current" onClick={() => currentRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })} aria-label={tr('shell.learn.65')}>
            {away === 'up' ? <ArrowUp size={24} strokeWidth={1.9} aria-hidden="true" /> : <ArrowDown size={24} strokeWidth={1.9} aria-hidden="true" />}
          </button>
        )}
      </div>
    </div>
  );
}
