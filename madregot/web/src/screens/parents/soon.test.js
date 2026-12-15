// The parents' page while the tutor's evaluation has not passed (worker/src/tutorGate.js; GET /api/billing/plans says
// aiReady: false): it says "soon" and why, never "open with no plan", and the free OK says "soon" too.
import { describe, it, expect } from 'vitest';
import { tutorLine, consentLead } from './Parents.jsx';

describe('the tutor on the parents\' page', () => {
  it('"soon" while it is closed, whatever the paywall says; "open with no plan" only when it is open', () => {
    const soon = 'העוזר החכם ייפתח בקרוב, אחרי שנבדוק שההסברים שלו נכונים. השיעורים והתרגול פתוחים בחינם.';
    expect(tutorLine({ paywall: false, aiReady: false })).toBe(soon);
    expect(tutorLine({ paywall: true, aiReady: false })).toBe(soon);
    expect(tutorLine({ paywall: false, aiReady: true })).toBe('כרגע העוזר החכם פתוח בלי מנוי.');
    expect(tutorLine({ paywall: false })).toBe('כרגע העוזר החכם פתוח בלי מנוי.', 'an older server: as before');
    expect(tutorLine({ paywall: true, aiReady: true })).toBe(null, 'the plans say the rest');
  });
  it('the free OK says the tutor is coming, not that it is open', () => {
    expect(consentLead({ paywall: false, aiReady: false })).toBe('העוזר החכם יגיע בקרוב.');
    expect(consentLead({ paywall: false, aiReady: true })).toBe('כרגע העוזר החכם פתוח בחינם.');
    expect(consentLead({ paywall: true, limits: { free: { tutor: 2 } } })).toBe('בחינם, העוזר עונה על 2 שאלות קצרות ביום.');
    expect(consentLead({ paywall: true, limits: { free: { tutor: 1 } } })).toBe('בחינם, העוזר עונה על שאלה קצרה אחת ביום.');
  });
});
