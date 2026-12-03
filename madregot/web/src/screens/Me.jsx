// The profile, laid out like Duolingo's profile screen: a wide header with the student's own מדי (their colour and
// what they wear, STUDENT-3) and the settings gear, the name and the class with the way to Madi's wardrobe, a
// "סטטיסטיקה" grid of four tiles and the weekly summary's card, then what to do next, the stairs that need work, the
// medals, and the learning numbers. Settings (details, class, assistant, sound, deleting data) live on /settings. At
// the bottom, small and quiet, the legal pages and the AI safety statement (trust spec TRUST-2 §7), and the cancel link
// when the app has a server: a second way there for a returning family (the front page carries the one the law asks for).
// On a device whose parents' summary is on, a "משותף עם ההורים" chip under the class line is the child's permanent sign
// (ICO Children's Code, standard 11) and opens what is shared (PARENTS-4).
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Settings as Gear, Flame, Footprints, Award, CalendarCheck, ChevronLeft, Shirt, Users } from 'lucide-react';
import { useApp, useStreak, today } from '@/lib/store.js';
import { learnDaysTotal } from '@/lib/streak.js';
import { hasServer } from '@/lib/api.js';
import { TOPICS } from '@/content/topics.js';
import { doneCount } from '@/lib/path.js';
import { gradeCounts } from '@/learn/stairStatus.ts';
import { Stat } from '@/components/ds.jsx';
import Achievements from '@/components/Achievements.jsx';
import ProgressSummary from '@/components/learn/ProgressSummary.jsx';
import MyNumbers from '@/components/learn/MyNumbers.jsx';
import { qaThrow } from '@/lib/qaFixtures.js';
import { useReportWeek } from '@/components/report/useReportWeek.js';
import { he } from '@/learn/report.ts';
import { useAIStatus } from '@/lib/account.js';
import SharingSheet from '@/components/SharingSheet.jsx';

/** The sign that the parents see a summary of this device's practice, and the way to see exactly what (PARENTS-4). */
function ShareChip() {
  const linked = useApp((s) => !!s.ai.familyDevice?.token);
  const on = useAIStatus((x) => x.status?.linked?.summary === 'on');
  const [open, setOpen] = useState(false);
  // the sheet stays while it is open: stopping the sharing from it takes the chip away, not the sheet
  if (!linked || (!on && !open)) return null;
  return (
    <>
      {on && <button type="button" className="chip share-chip" onClick={() => setOpen(true)}><Users size={18} aria-hidden="true" />משותף עם ההורים</button>}
      <SharingSheet open={open} onOpenChange={setOpen} />
    </>
  );
}

/** "הסיכום השבועי": one line about this week, and the way to the summary the child can send a parent (PARENTS-2). */
function ReportCard() {
  const { week } = useReportWeek();
  return (
    <ul className="hub-rows">
      <li>
        <Link to="/report" className="hub-row">
          <span className="hub-row-icon" aria-hidden="true"><CalendarCheck size={22} /></span>
          <span className="hub-row-text"><span className="hub-row-title">הסיכום השבועי</span><span className="hub-row-desc">{he.practiceWeek(week.activeDays)}</span></span>
          <ChevronLeft className="chev" size={20} aria-hidden="true" />
        </Link>
      </li>
    </ul>
  );
}

import Mascot from '@/components/Mascot.jsx';
import Ring, { Count } from '@/components/Ring.jsx';
import '@/styles/lazy/shared.css'; // the rules this screen shares with other screens loaded on demand, out of the first load (COUNCIL2-20)
import '@/styles/lazy/me.css'; // this screen's own rules, loaded with it (STUDENT-15)

export default function Me() {
  if (qaThrow() === 'render') throw new Error('QA: a test error while the profile renders');
  const { profile, days, path } = useApp();
  const skills = useApp((s) => s.learn.skills);
  const streak = useStreak().n; // the streak the header shows (kept while a missed day can be repaired)
  const stairs = TOPICS.reduce((a, t) => a + doneCount(t.id, path), 0);
  const now = new Date().toISOString();
  // "שולטים לבד" keeps a mastered stair when its memory check comes due: the calendar does not undo learning. How many
  // wait for a memory check, and how many are worth strengthening (a memory check missed, or most answers lately not
  // right), is said under the tiles, only when there is some (learn/stairStatus.ts; the review policy is mastery.ts's)
  const counts = gradeCounts(profile.grade || '7', skills, path, now);
  const keep = [
    counts.due && (counts.due === 1 ? 'מדרגה אחת מחכה לבדיקת זיכרון' : `${counts.due} מדרגות מחכות לבדיקת זיכרון`),
    counts.strengthen && (counts.strengthen === 1 ? 'מדרגה אחת שכדאי לחזק' : `${counts.strengthen} מדרגות שכדאי לחזק`),
  ].filter(Boolean).join(' · ');
  // the week's ring (v7, Bevel): the days with learning among the last seven, the streak's number inside
  const week = (() => {
    const d = new Date(`${today()}T12:00:00Z`);
    let n = 0;
    for (let i = 0; i < 7; i += 1) {
      const k = d.toISOString().slice(0, 10);
      if ((days[k]?.lessons || 0) + (days[k]?.stages || 0) > 0 || (days[k]?.xp || 0) > 0) n += 1;
      d.setUTCDate(d.getUTCDate() - 1);
    }
    return n;
  })();
  return (
    <div className="page profile">
      <header className="profile-top" data-region="header">
        <Link to="/settings" className="icon-btn profile-gear" aria-label="הגדרות"><Gear size={24} aria-hidden="true" /></Link>
        {/* a picture only: the name is the page's heading */}
        <div className="profile-avatar" aria-hidden="true"><Mascot size={96} mood="idle" /></div>
      </header>
      <section className="profile-id" aria-labelledby="profile-name">
        <h1 id="profile-name" className="profile-name">{profile.name || 'אני'}</h1>
        <p className="profile-sub">{profile.className ? `כיתה ${profile.className}` : profile.grade === '8' ? 'כיתה ח׳' : 'כיתה ז׳'}</p>
        <ShareChip />
        <Link to="/me/madi" className="btn btn-secondary btn-sm profile-madi-btn"><Shirt size={18} aria-hidden="true" />עיצוב מדי</Link>
      </section>
      <Link to="/quests" className="profile-streak" aria-label={`${streak} ימים ברצף. השבוע: ${week} מתוך 7 ימים עם לימוד`}>
        <Ring value={week} max={7} size={112} stroke={11} tone="week" disc>
          <Count value={streak} className="ring-num" /><span className="ring-unit">ימים</span>
        </Ring>
        <span className="profile-streak-text" aria-hidden="true">
          <b><Flame size={18} strokeWidth={2} />{streak === 1 ? 'יום אחד ברצף' : `${streak} ימים ברצף`}</b>
          <span>השבוע: {week} מתוך 7 ימים עם לימוד</span>
        </span>
        <ChevronLeft className="chev" size={20} aria-hidden="true" />
      </Link>
      <section className="section" aria-labelledby="stats-title" data-region="content">
        <h2 id="stats-title" className="h-section">סטטיסטיקה</h2>
        <div className="profile-stats cascade">
          <Stat tone="gold" icon={Flame} value={streak} label="ימים ברצף" />
          {/* a number that only grows (STUDENT-5); XP stays on Quests and in the header */}
          <Stat tone="brand" icon={CalendarCheck} value={learnDaysTotal(days)} label="ימי לימוד" />
          <Stat tone="brand" icon={Footprints} value={stairs} label="מדרגות שעליתם" />
          <Stat tone="good" icon={Award} value={counts.learned} label="שולטים לבד" />
        </div>
        {keep && <p className="profile-keep">{keep}</p>}
        <ReportCard />
      </section>
      <ProgressSummary tiles={false} />
      <Achievements stats={false} />
      <MyNumbers />
      <footer className="me-foot">
        <nav className="me-foot-links" aria-label="מידע משפטי">
          <Link to="/privacy">פרטיות</Link>
          <Link to="/terms">תקנון</Link>
          <Link to="/accessibility">נגישות</Link>
          <Link to="/safety">בטיחות</Link>
          {hasServer() && <Link to="/cancel">ביטול מנוי</Link>}
        </nav>
      </footer>
    </div>
  );
}
