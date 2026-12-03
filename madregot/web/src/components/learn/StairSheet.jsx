// A stop's sheet on the home screen (v7, Bevel's workout plan): the lesson's start. It rises from the bottom over the
// plan: a round close button, a dashed ring with the unit's emblem, the unit as a coloured kicker, the stop's name and a
// grey meta line, the stair's five stages as rows in one white card (an icon, the stage, what it is, done or now), then
// the stop's own card with its buttons (Learn.jsx NodeCard: the same buttons and routes as before; its first is the
// black pill). Loaded with the first stop opened (Learn.jsx), with its stylesheet, out of the first load.
import clsx from 'clsx';
import { Check, Lightbulb, BookOpen, Users, PencilLine, Award } from 'lucide-react';
import { useApp } from '@/lib/store.js';
import { Sheet } from '@/components/ui.jsx';
import { Emblem } from '@/components/map/emblems.jsx';
import { stairStage, STAGE_NAME } from '@/learn/recommend.ts';
import { skillId } from '@/learn/skills.ts';
import { t as tr } from '@/lib/i18n.js';
import '@/styles/lazy/stairSheet.css';

/** The five stages, each with its icon and the colour of its icon. */
const STAGE_ROWS = [
  { id: 'A', icon: Lightbulb, tone: 'day' },
  { id: 'B', icon: BookOpen, tone: 'ai' },
  { id: 'C', icon: Users, tone: 'week' },
  { id: 'D', icon: PencilLine, tone: 'good' },
  { id: 'E', icon: Award, tone: 'unit' },
];

/** The stages as rows: done ones checked, the stage the stair is on marked "עכשיו"; a locked stair shows them plainly. */
export function StageRows({ n, rec, skill }) {
  const st = stairStage(skill, rec);
  const at = n.state === 'done' ? STAGE_ROWS.length : n.state === 'locked' ? -1 : STAGE_ROWS.findIndex((x) => x.id === st);
  return (
    <ol className="stp-stages" aria-label={tr('shell.home.stages')}>
      {STAGE_ROWS.map(({ id, icon: Icon, tone }, i) => {
        const state = at < 0 ? '' : i < at ? 'done' : i === at ? 'now' : '';
        return (
          <li key={id} className={clsx('stp-stage', `tone-${tone}`, state && `is-${state}`)}>
            <span className="stp-stage-icon" aria-hidden="true">{state === 'done' ? <Check size={20} strokeWidth={2.4} /> : <Icon size={20} strokeWidth={1.9} />}</span>
            <span className="stp-stage-text"><b>{STAGE_NAME[id]}</b><span>{tr(`shell.home.stage${id}`)}</span></span>
            {state && <span className="stp-stage-end">{state === 'done' ? tr('shell.home.stageDone') : tr('shell.home.stageNow')}</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** n: the stop ({ kind: 'node' | 'review' | 'chest', level, title, state }); t: its unit; children: its card. */
export default function StairSheet({ open, onClose, n, t, colour, children }) {
  const rec = useApp((s) => (n.kind === 'node' ? s.learn.skills[skillId(t.id, n.level)] : null));
  const title = n.kind === 'review' ? tr('shell.learn.34') : n.kind === 'chest' ? tr('shell.learn.23') : n.title;
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) onClose(); }} title={title} className={clsx('stop-sheet', `ch-${colour || t.color}`)}>
      <div className="stp-head">
        <span className="stp-icon" aria-hidden="true"><Emblem topic={t.id} /></span>
        <p className="stp-kicker">{t.title}</p>
        <p className="stp-title" aria-hidden="true">{title}</p>
        {n.kind === 'node' && <p className="stp-meta">{tr('shell.home.stairMeta', { level: n.level })}</p>}
      </div>
      {n.kind === 'node' && <StageRows n={n} rec={rec} skill={skillId(t.id, n.level)} />}
      {children}
    </Sheet>
  );
}
