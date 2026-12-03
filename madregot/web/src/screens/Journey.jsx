// A stair's journey: understand, see an example, solve together, practise alone, prove it alone.
// Laid out like a Brilliant course page: the stair's header with the next step and its button, then the five stages
// as an outline, each a node on one line, done ones checked and the current one filled.
// The student sees where they are, what each stage is, what "mastered" means, and can go to any stage.
// A stair that has a challenge task shows a sixth card under the five stages, "אתגר · לבחירה" (CURRICULUM-6.3): locked
// until the mastery check is passed, then one tap opens the task. It is optional, so it is not one of the stages.
import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { Check, Lightbulb, BookOpen, Users, PencilLine, Award, HelpCircle, School, Puzzle, Lock, Target, CircleCheck, CalendarCheck } from 'lucide-react';
import { useApp } from '@/lib/store.js';
import { TOPIC } from '@/content/topics.js';
import { useStairContent } from '@/learn/useStairContent.js';
import { skillId } from '@/learn/skills.ts';
import { nextStage, MASTERY_RULES, MASTERY_N, daysBetween, practiceDone, checkWaits, practiceSinceFail, PRACTICE_AGAIN, RETRY_PRACTICE, PRACTICE_NEED } from '@/learn/mastery.ts';
import { stairStatus, STATUS_LABEL, STATUS_TONE } from '@/learn/stairStatus.ts';
import { openMisconceptions } from '@/learn/misconceptions.ts';
import { routeOf } from '@/learn/recommend.ts';
import { challengesAfter, isSolved } from '@/learn/challenges/index.ts';
import { LESSON_LEN, PARTS } from '@/lib/lessonRules.js';
import { unitNodes, isPlaced, isDone } from '@/lib/path.js';
import { MathText } from '@/components/MathText.jsx';
import { inDays } from '@/content/util.js';
import { Button } from '@/components/ui.jsx';
import Ring, { Count } from '@/components/Ring.jsx';
import Metric, { Metrics } from '@/components/Metric.jsx';
import Mascot from '@/components/Mascot.jsx';
import TutorSheet from '@/components/learn/TutorSheet.jsx';
import { ScreenBar, ScreenFoot, EmptyState } from '@/components/Screen.jsx';
import { workBanner, mineOf } from '@/lib/classWork.js';
import { workFromLearn, mergeWork, recheckDue } from '@/learn/assignments.ts';
import { Emblem } from '@/components/map/emblems.jsx';
import { useTilt } from '@/lib/tilt.js';
import '@/styles/lazy/shared.css'; // the rules this screen shares with other screens loaded on demand, out of the first load (COUNCIL2-20)
import '@/styles/lazy/journey.css'; // this screen's own rules, loaded with it (STUDENT-15)

export const CHALLENGE_CARD = 'אתגר · לבחירה';
export const CHALLENGE_LOCKED = 'נפתח אחרי בדיקת השליטה';

/** The stair's challenge tasks: one locked card until the mastery check is passed, then a card per task. */
function ChallengeCards({ skill, mastered }) {
  const navigate = useNavigate();
  const recs = useApp((s) => s.learn.challenges);
  const tasks = challengesAfter(skill);
  if (!tasks.length) return null;
  return (
    <ul className="journey-challenges" aria-label="אתגר לבחירה">
      {!mastered ? (
        <li className="jchallenge locked">
          <span className="jchallenge-icon" aria-hidden="true"><Lock size={20} /></span>
          <div className="jchallenge-text">
            <p className="jchallenge-title">{CHALLENGE_CARD}</p>
            <p className="jchallenge-sub">{CHALLENGE_LOCKED}</p>
          </div>
        </li>
      ) : tasks.map((task) => {
        const solved = isSolved(task, recs);
        const go = solved ? 'שוב' : 'לאתגר';
        return (
          <li key={task.id} className={clsx('jchallenge', solved && 'solved')}>
            <span className="jchallenge-icon" aria-hidden="true">{solved ? <Check size={20} strokeWidth={3} /> : <Puzzle size={20} />}</span>
            <div className="jchallenge-text">
              <p className="jchallenge-title">{CHALLENGE_CARD}</p>
              <p className="jchallenge-sub"><MathText text={task.title} /> · {solved ? 'פתרתם' : `${task.minutes} דק׳`}</p>
            </div>
            <Button variant={solved ? 'ghost' : 'secondary'} className="btn-sm" onClick={() => navigate(`/challenge/${task.id}`)} aria-label={`${go}: ${task.title.replace(/\$/g, '')}`}>{go}</Button>
          </li>
        );
      })}
    </ul>
  );
}

const STAGES = [
  { id: 'A', title: 'מבינים את הרעיון', icon: Lightbulb },
  { id: 'B', title: 'דוגמה פתורה', icon: BookOpen },
  { id: 'C', title: 'פותרים יחד', icon: Users },
  { id: 'D', title: 'מתרגלים לבד', icon: PencilLine },
  { id: 'E', title: 'בדיקת שליטה', icon: Award },
];

export default function Journey() {
  const { topic, level: L } = useParams();
  const navigate = useNavigate();
  const level = Number(L);
  const t = TOPIC[topic];
  const skill = skillId(topic, level);
  const rec = useApp((s) => s.learn.skills[skill]);
  // the stair's card leans toward a hovering mouse (ux-motion 10)
  const headRef = useRef(null);
  useTilt(headRef);
  const miscon = useApp((s) => s.learn.miscon);
  const path = useApp((s) => s.path);
  const [tutor, setTutor] = useState(false);
  // opened from the teacher's work (?assignment=): one line says so, with the due day (TEACHER-5 §5)
  const [params] = useSearchParams();
  const work = useApp((s) => (s.profile?.token ? s.classWork.assignments.find((a) => a.id === params.get('assignment') && a.skill === skill) : null));
  const learn = useApp((s) => s.learn);
  const box = useApp((s) => s.workOutbox);
  // the stair's teaching (its topic's file): the loading screen shows until it is here
  const c = useStairContent(skill);
  if (!t || !t.levels[level - 1]) return <div className="page pushed"><ScreenBar title="מדרגה" back="/" backLabel="למפה" /><EmptyState mood="encouraging" title="המדרגה לא נמצאה"><p>אולי הקישור ישן. המסלול שלכם מחכה במפה.</p></EmptyState><ScreenFoot><Link to="/" className="btn btn-primary btn-block btn-lg">חזרה למסלול</Link></ScreenFoot></div>;
  const now = new Date().toISOString();
  // what the stair's label says (learn/stairStatus.ts): a lesson left in the middle is started, a memory check that came
  // due is told apart from one that was missed
  const status = stairStatus(rec, now, isDone(path, topic, level));
  // a stair passed in placement or a jump test goes to its mastery check (PRODUCT2-19), as the plan and the map send it
  const placed = isPlaced(path, topic, level);
  // the teacher gave a stair passed before it was given, and it is not done since (SK-BUYERS-1): its mastery check again
  // is the next step, the only one that finishes the work (learn/assignments.ts recheckDue)
  const recheck = !!work && recheckDue(work, mergeWork(mineOf(work, box), workFromLearn(work, learn)));
  const stage = recheck ? 'E' : c ? nextStage(rec, placed) : (placed ? (checkWaits(rec) ? 'D' : 'E') : practiceDone(rec, 1) ? 'E' : 'D');
  const practiced = (rec?.attempts || []).filter((a) => a.purpose === 'practice' && a.ok).length;
  // after a failed mastery check: practice again, and the check returns after fresh right answers (mastery.ts)
  const waits = checkWaits(rec);
  const node = unitNodes(topic, path).find((n) => n.kind === 'node' && n.level === level);
  const part = node?.state === 'done' ? PARTS : Math.min(PARTS, (node?.parts || 0) + 1);
  const practiceTo = `/lesson/${topic}/${level}?part=${part}&from=journey`;
  const open = openMisconceptions(miscon).filter((m) => m.skill === skill);
  const due = rec?.mastered ? Math.max(0, Math.ceil(daysBetween(now, rec.mastered.due))) : null;

  const toStage = (id) => {
    if (id === 'D') navigate(practiceTo);
    else if (id === 'E') navigate(`${routeOf.check(skill, 'mastery')}${work ? `&assignment=${work.id}` : ''}`);
    else navigate(`/learn/${topic}/${level}/${id}`);
  };
  // the place kept inside a teaching stage (Teach.jsx): the lesson goes on from there, so the stage is going
  const placeIn = (id) => (rec?.taught?.[id] ? 0 : rec?.pos?.[id] || 0);
  const stageState = (id) => {
    if (id === 'D') return practiceDone(rec) ? 'done' : practiced ? 'going' : '';
    if (id === 'E') return rec?.mastered ? 'done' : '';
    return rec?.taught?.[id] ? 'done' : placeIn(id) > 0 ? 'going' : '';
  };
  const goOn = (id, n, of) => (c && placeIn(id) > 0 ? ` · ממשיכים מ${n} ${placeIn(id) + 1} מתוך ${of}` : '');
  const sub = {
    A: c ? `${c.discover.length} צעדים קצרים, עם דברים שאפשר להזיז${goOn('A', 'צעד', c.discover.length)}` : 'השיעור המלא למדרגה הזאת עוד בהכנה',
    B: c ? `${c.examples.length} דוגמאות, צעד אחר צעד, עם הסיבה לכל צעד${goOn('B', 'דוגמה', c.examples.length)}` : 'בהכנה',
    C: c ? `אתם בוחרים את הצעד הבא, ומדי עוזר כשצריך${goOn('C', 'תרגיל', c.together.length)}` : 'בהכנה',
    D: waits ? `${PRACTICE_AGAIN} ${Math.min(practiceSinceFail(rec), RETRY_PRACTICE)} מתוך ${RETRY_PRACTICE} נכונות מאז הבדיקה.`
      : `${LESSON_LEN} תרגילים, עם רמז כשצריך${practiced ? ` · ${Math.min(practiced, PRACTICE_NEED)} מתוך ${PRACTICE_NEED} נכונות` : ''}`,
    E: `${MASTERY_N} שאלות בלי רמזים. כך יודעים שזה שלכם.`,
  };
  const cta = { A: placeIn('A') > 0 ? 'ממשיכים ללמוד' : 'מתחילים ללמוד', B: 'לדוגמה הפתורה', C: 'פותרים יחד', D: 'לתרגול', E: 'לבדיקת השליטה' }[stage];
  // v7 (Bevel's detail screen): one big ring, the stages done of five; two metric cards, the stair's numbers
  // a stair whose mastery check is passed is whole, whatever stages were recorded before it (placement, a jump test)
  const doneN = rec?.mastered ? STAGES.length : STAGES.filter((x) => stageState(x.id) === 'done').length;
  const tries = (rec?.attempts || []).filter((a) => a.purpose !== 'guided');
  const accuracy = tries.length ? Math.round((tries.filter((a) => a.ok).length / tries.length) * 100) : null;
  const checkedAt = rec?.mastered?.at ? new Intl.DateTimeFormat('he-IL', { day: 'numeric', month: 'short' }).format(new Date(rec.mastered.at)) : null;

  return (
    <div className={clsx('page', 'pushed', 'journey', 'journey-page', `ch-${t.color}`)}>
      <ScreenBar title={t.title} back="/" backLabel="למפה" />
      {work && (
        <p className="journey-work"><School size={18} aria-hidden="true" />{workBanner(work.dueOn)}</p>
      )}
      <header ref={headRef} className={clsx('journey-head', `ch-${t.color}`)}>
        <Emblem topic={t.id} />
        <p className="journey-topic">{t.title} · מדרגה {level}</p>
        <h1 className="journey-title">{t.levels[level - 1].title}</h1>
        <Ring value={doneN} max={5} size={184} stroke={16} tone="good" disc className="journey-ring">
          <bdi dir="ltr" className="ring-val"><Count value={doneN * 20} className="ring-num" /><span className="ring-unit">%</span></bdi>
          <span className={clsx('mastery-chip', `ms-${STATUS_TONE[status]}`)}>{STATUS_LABEL[status]}{status === 'mastered' && due != null ? ` · בדיקה חוזרת ${inDays(due || 1)}` : ''}</span>
        </Ring>
      </header>

      <Metrics label="המספרים של המדרגה">
        <Metric icon={Target} label="דיוק" value={accuracy ?? '—'} unit={accuracy != null ? '%' : null} tone={accuracy != null && accuracy >= 80 ? 'good' : 'day'} />
        <Metric icon={CircleCheck} label="נכונות בתרגול" value={Math.min(practiced, PRACTICE_NEED)} unit={`מתוך ${PRACTICE_NEED}`} tone="week" delay={100} />
      </Metrics>

      <section className="jclimb insight" aria-labelledby="climb-title" data-region="card">
        <p className="jclimb-label insight-title" id="climb-title"><Mascot size={26} mood="happy" still className="insight-madi" />{recheck ? 'הצעד הבא: בדיקת שליטה חוזרת, למשימה מהמורה' : status === 'mastered' ? 'המדרגה בידיים שלכם. אפשר לחזור לכל שלב' : `הצעד הבא: שלב ${STAGES.findIndex((x) => x.id === stage) + 1} מתוך 5`}</p>
        <p className="insight-text"><MathText text={sub[stage]} /></p>
        <div className="jclimb-next">
          <Button className="btn-block btn-lg" onClick={() => toStage(stage)}>{cta}</Button>
          <Button variant="ghost" className="btn-block btn-sm" onClick={() => setTutor(true)}><HelpCircle size={18} aria-hidden="true" />שאלה למדי</Button>
        </div>
      </section>

      <p className="journey-check"><CalendarCheck size={20} strokeWidth={1.9} aria-hidden="true" /><span>בדיקת שליטה</span><b>{checkedAt ? `עברתם ב־${checkedAt}` : 'עוד לא'}</b></p>

      <h2 className="h-section journey-list-title">חמשת השלבים של המדרגה</h2>
      <ol className="journey-stages cascade" aria-label="שלבי המדרגה" data-region="path">
        {STAGES.map((st) => {
          const s = stageState(st.id); const Icon = st.icon;
          const disabled = !c && ['A', 'B', 'C'].includes(st.id);
          return (
            <li key={st.id} className={clsx('jstage', s, stage === st.id && 'current', disabled && 'disabled')}>
              <span className="jstage-icon" aria-hidden="true">{s === 'done' ? <Check size={20} strokeWidth={3} /> : <Icon size={20} />}</span>
              <div className="jstage-text">
                <p className="jstage-title">{st.title}{stage === st.id && <span className="level-badge">הצעד הבא</span>}</p>
                <p className="jstage-sub"><MathText text={sub[st.id]} /></p>
              </div>
              {!disabled && <Button variant={stage === st.id ? 'secondary' : 'ghost'} className="btn-sm" onClick={() => toStage(st.id)} aria-label={`${st.title}: ${s === 'done' ? 'שוב' : 'פתיחה'}`}>{s === 'done' ? 'שוב' : 'פתיחה'}</Button>}
            </li>
          );
        })}
      </ol>
      <ChallengeCards skill={skill} mastered={!!rec?.mastered} />

      {c && (
        <section className="journey-goals" aria-labelledby="goals-title">
          <h2 id="goals-title" className="h-section">מה נלמד</h2>
          <ul className="plain-list">{c.objectives.map((o) => <li key={o}><MathText text={o} /></li>)}</ul>
          {c.words?.length > 0 && <p className="journey-words"><span className="journey-words-tag">מילים חדשות:</span> {c.words.join(' · ')}</p>}
        </section>
      )}

      {open.length > 0 && c && (
        <section className="journey-miscon box box-attention" aria-labelledby="mc-title">
          <h2 id="mc-title" className="box-tab">מה עוד מבלבל כאן</h2>
          <div className="box-body">
            {open.map((m) => {
              const def = c.misconceptions.find((x) => x.id === m.id);
              return def ? (
                <div key={m.id} className="mc-row">
                  <p><MathText text={def.title} /></p>
                  <Button variant="secondary" className="btn-sm" onClick={() => navigate(routeOf.repair(skill, m.id))}>לתקן</Button>
                </div>
              ) : null;
            })}
          </div>
        </section>
      )}

      <details className="journey-rules">
        <summary>איך יודעים ששולטים במדרגה?</summary>
        <ul className="plain-list">{MASTERY_RULES.map((r) => <li key={r}>{r}</li>)}</ul>
      </details>

      {!c && (
        <div className="journey-wip">
          <p>השיעור עם ההסבר והדוגמאות למדרגה הזאת עוד נכתב. בינתיים אפשר לתרגל עם רמזים ולעבור בדיקת שליטה.</p>
        </div>
      )}
      <TutorSheet open={tutor} onOpenChange={setTutor} content={c} />
    </div>
  );
}
