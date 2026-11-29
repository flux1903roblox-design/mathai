import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useApp } from './store.js';
import {
  aiAccess, autoAskAllowed, aiHeaders, useAIStatus, gate, useLimitSheet, closeLimitSheet, hasTool, noteLimit, refreshIfNewDay,
  useAIIntro, needIntro, acceptAIIntro, closeAIIntro, introSeen, refreshStatus, CLASS_OFF, PARENT_OK_NEEDED, LIMIT_ERRORS, leaveFamily, TEACHER_PREP,
} from './account.js';
import { TEACHER_PREP_KINDS } from '../../../shared/schoolRules.js';
import { BACKUP_DEFAULTS } from './durable/migrations.js';
import { runAI } from './ai.js';

const groups = (tutor, rest = null) => ({ tutor, check: rest, generate: rest, exam: rest });
const FREE = (left = 2, extra = {}) => ({ paywall: true, tier: 'free', kinds: ['explain', 'chat'], groups: groups({ left, limit: 2 }), economy: false, shared: null, ...extra });
const ALL = ['explain', 'chat', 'generate', 'check', 'exam'];
const PAID = (tier, extra = {}) => ({ paywall: true, tier, kinds: ALL, groups: { tutor: { left: 27, limit: 30 }, check: { left: 6, limit: 6 }, generate: { left: 5, limit: 5 }, exam: { left: 2, limit: 2, monthLeft: 9 } }, economy: false, shared: null, ...extra });
const OPEN = { paywall: false, tier: 'open', kinds: ALL, groups: { all: { left: 37, limit: 40 } }, aiReady: true };

beforeEach(() => {
  // the introduction was read on this device (its own tests below start without it)
  useApp.getState().setAI({ mode: 'server', apiUrl: 'https://api.example.test', key: '', familyDevice: null, pendingLink: null, introSeen: true });
  closeAIIntro();
  useApp.getState().setProfile({ role: 'student', name: 'נועה', grade: '7' });
  useAIStatus.setState({ status: null, ended: false });
  closeLimitSheet();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('aiAccess: what each tutor action can do now', () => {
  it('offline without a server or a personal key', () => {
    useApp.getState().setAI({ apiUrl: 'none' });
    expect(aiAccess('explain', FREE()).state).toBe('offline');
  });
  it('an unknown status never blocks: open', () => {
    expect(aiAccess('check', null)).toMatchObject({ state: 'open' });
    expect(aiAccess('explain', {})).toMatchObject({ state: 'open' });
  });
  it('the free taste: free with what is left, then used', () => {
    expect(aiAccess('explain', FREE(2))).toMatchObject({ state: 'free', left: 2, tier: 'free' });
    expect(aiAccess('chat', FREE(1))).toMatchObject({ state: 'free', left: 1 });
    expect(aiAccess('chat', FREE(0))).toMatchObject({ state: 'used', left: 0 });
  });
  it('the free taste does not include the photo check, new exercises or the exam check: locked', () => {
    for (const k of ['check', 'generate', 'exam']) expect(aiAccess(k, FREE(2)).state).toBe('locked');
  });
  it('paused when the free tutor rests today, resting when a shared ceiling is reached', () => {
    expect(aiAccess('explain', FREE(2, { shared: 'paused' })).state).toBe('paused');
    expect(aiAccess('explain', FREE(2, { shared: 'network' }))).toMatchObject({ state: 'resting', scope: 'network' });
    expect(aiAccess('chat', FREE(2, { shared: 'class' }))).toMatchObject({ state: 'resting', scope: 'class' });
  });
  it('paid tiers are open per group, used when that group is spent', () => {
    for (const tier of ['family', 'class', 'teacher', 'trial', 'legacy']) expect(aiAccess('check', PAID(tier)).state).toBe('open');
    const spent = PAID('family', { groups: { ...PAID('family').groups, check: { left: 0, limit: 6 } } });
    expect(aiAccess('check', spent).state).toBe('used');
    expect(aiAccess('explain', spent).state).toBe('open');
    const month = PAID('family', { groups: { ...PAID('family').groups, exam: { left: 2, limit: 2, monthLeft: 0 } } });
    expect(aiAccess('exam', month).state).toBe('used');
  });
  it('a trial has no new exercises or exam check: locked', () => {
    const trial = PAID('trial', { kinds: ['explain', 'chat', 'check'], groups: { tutor: { left: 10, limit: 10 }, check: { left: 2, limit: 2 }, generate: null, exam: null } });
    expect(aiAccess('generate', trial).state).toBe('locked');
    expect(aiAccess('check', trial).state).toBe('open');
  });
  it('economy: checks rest until the 1st, the chat goes on', () => {
    const eco = PAID('family', { kinds: ['explain', 'chat'], economy: true, groups: groups({ left: 20, limit: 30 }) });
    expect(aiAccess('check', eco).state).toBe('economy');
    expect(aiAccess('exam', eco).state).toBe('economy');
    expect(aiAccess('chat', eco).state).toBe('open');
  });
  it('the switch off: open, used at the old daily limit', () => {
    expect(aiAccess('exam', OPEN)).toMatchObject({ state: 'open', left: 37, tier: 'open' });
    expect(aiAccess('chat', { ...OPEN, groups: { all: { left: 0, limit: 40 } } }).state).toBe('used');
  });
  it('the switch off has a dollar day (COUNCIL2-19): spent, every tool rests until tomorrow; a class out of units rests for its students', () => {
    for (const k of ['explain', 'chat', 'check', 'generate', 'exam']) {
      expect(aiAccess(k, { ...OPEN, shared: 'paused' })).toMatchObject({ state: 'paused', left: 0, tier: 'open' });
      expect(aiAccess(k, { ...OPEN, shared: 'class' })).toMatchObject({ state: 'resting', scope: 'class', tier: 'open' });
    }
    expect(hasTool('exam', { ...OPEN, shared: 'paused' })).toBe(true);
    // a refused call says so at once: the next tap opens the calm sheet instead of asking again
    useAIStatus.setState({ status: OPEN });
    noteLimit({ error: 'free_paused', resetsAt: new Date(Date.now() + 864e5).toISOString() }, 'exam');
    expect(aiAccess('exam').state).toBe('paused');
    useAIStatus.setState({ status: OPEN });
    noteLimit({ error: 'shared_limit', scope: 'class' }, 'chat');
    expect(aiAccess('chat')).toMatchObject({ state: 'resting', scope: 'class' });
  });
  it('hasTool: a spent group is still the device\'s tool; locked and economy are not', () => {
    expect(hasTool('exam', FREE())).toBe(false);
    expect(hasTool('exam', PAID('family'))).toBe(true);
    expect(hasTool('exam', PAID('family', { groups: { ...PAID('family').groups, exam: { left: 0, limit: 2 } } }))).toBe(true);
  });
});

describe('autoAskAllowed: the tutor asks by itself only where the question is not one of the few free ones', () => {
  it('never on the free taste or with an unknown status', () => {
    useAIStatus.setState({ status: FREE() }); expect(autoAskAllowed()).toBe(false);
    useAIStatus.setState({ status: null }); expect(autoAskAllowed()).toBe(false);
  });
  it('on every paid tier and with the switch off', () => {
    for (const tier of ['family', 'class', 'teacher', 'trial', 'legacy']) { useAIStatus.setState({ status: PAID(tier) }); expect(autoAskAllowed()).toBe(true); }
    useAIStatus.setState({ status: OPEN }); expect(autoAskAllowed()).toBe(true);
  });
  it('with a personal key, in a build that has one', async () => {
    vi.stubEnv('VITE_ALLOW_PERSONAL_KEY', '1');
    vi.resetModules();
    const store = await import('./store.js');
    const acc = await import('./account.js');
    store.useApp.getState().setProfile({ role: 'student', name: 'נועה', grade: '7' });
    store.useApp.getState().setAI({ mode: 'personal', key: 'k-test' });
    expect(acc.aiMode()).toBe('personal');
    expect(acc.autoAskAllowed()).toBe(true);
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});

describe('gate: a tool says why before anything is sent', () => {
  it('returns locked or economy for the tool\'s own info state, and opens nothing', () => {
    useAIStatus.setState({ status: FREE() });
    expect(gate('check')).toBe('locked');
    expect(useLimitSheet.getState().open).toBe(false);
  });
  it('a spent tutor opens the calm sheet', () => {
    useAIStatus.setState({ status: FREE(0) });
    expect(gate('chat')).toBe('used');
    expect(useLimitSheet.getState()).toMatchObject({ open: true, reason: 'daily_limit', tier: 'free' });
  });
  it('lets an open tool through', () => {
    useAIStatus.setState({ status: PAID('class') });
    expect(gate('check')).toBeNull();
  });
});

describe('the introduction before the first AI action on a device (trust spec TRUST-4 §4.6)', () => {
  beforeEach(() => { useApp.getState().setAI({ introSeen: false }); });
  it('gate opens it instead of the tool, and the tool runs after "הבנתי"; it is never shown again here', () => {
    useAIStatus.setState({ status: PAID('class') });
    const then = vi.fn();
    expect(gate('check', { then })).toBe('intro');
    expect(useAIIntro.getState().open).toBe(true);
    expect(then).not.toHaveBeenCalled();
    acceptAIIntro();
    expect(then).toHaveBeenCalledTimes(1);
    expect(useAIIntro.getState().open).toBe(false);
    expect(useApp.getState().ai.introSeen).toBe(true);
    expect(introSeen()).toBe(true);
    expect(gate('check', { then })).toBeNull();
    expect(useAIIntro.getState().open).toBe(false);
  });
  it('closing it any other way runs nothing and asks again next time', () => {
    useAIStatus.setState({ status: PAID('class') });
    const then = vi.fn();
    expect(gate('exam', { then })).toBe('intro');
    closeAIIntro();
    expect(then).not.toHaveBeenCalled();
    expect(introSeen()).toBe(false);
    expect(gate('exam', { then })).toBe('intro');
  });
  it('a locked or spent tool says so first: the introduction is only for an action that will really go out', () => {
    useAIStatus.setState({ status: FREE() });
    expect(gate('check', { then: vi.fn() })).toBe('locked');
    useAIStatus.setState({ status: FREE(0) });
    expect(gate('chat', { then: vi.fn() })).toBe('used');
    expect(useAIIntro.getState().open).toBe(false);
  });
  it('never on a device with no tutor (nothing would be sent)', () => {
    useApp.getState().setAI({ apiUrl: 'none' });
    expect(needIntro(vi.fn())).toBe(false);
    expect(useAIIntro.getState().open).toBe(false);
  });
  it('never in the demo class (TEACHER-15): its sample answer stays on the device', () => {
    const before = useApp.getState().profile;
    useApp.getState().setProfile({ role: 'teacher', name: 'מורה לדוגמה', grade: '7', active: 'DEMO01', demo: true, classes: [{ code: 'DEMO01', key: null, className: 'ז׳3 (דוגמה)', grade: '7' }] });
    try {
      expect(needIntro(vi.fn())).toBe(false);
      expect(useAIIntro.getState().open).toBe(false);
    } finally { useApp.getState().setProfile(before); }
  });
});

describe('AI calls carry the device and its family link, never the parent session', () => {
  it('aiHeaders: X-Device and X-Family-Device only', () => {
    useApp.getState().setAI({ familyDevice: { token: `fd1.${'c'.repeat(64)}`, label: 'הטאבלט' } });
    const h = aiHeaders();
    expect(h['X-Device']).toMatch(/^[a-f0-9]{32}$/);
    expect(h['X-Family-Device']).toBe(`fd1.${'c'.repeat(64)}`);
    expect(Object.keys(h).sort()).toEqual(['X-Device', 'X-Family-Device']);
  });
  it('a real call sends no X-Account-Token, and a limit opens the calm sheet instead of failing loudly', async () => {
    useApp.getState().setAI({ familyDevice: { token: `fd1.${'d'.repeat(64)}`, label: '' } });
    useAIStatus.setState({ status: PAID('family') });
    const sent = [];
    vi.stubGlobal('fetch', vi.fn(async (url, init) => {
      sent.push({ url, headers: init.headers });
      return new Response(JSON.stringify({ error: 'daily_limit', tier: 'family', group: 'tutor', limit: 30, left: 0 }), { status: 429, headers: { 'Content-Type': 'application/json' } });
    }));
    const onMadi = vi.fn();
    await expect(runAI('explain', { question: '1+1' }, { onMadi })).rejects.toMatchObject({ code: 'daily_limit', limit: true });
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe('https://api.example.test/api/ai/explain');
    expect(Object.keys(sent[0].headers).map((k) => k.toLowerCase())).not.toContain('x-account-token');
    expect(sent[0].headers['X-Family-Device']).toBe(`fd1.${'d'.repeat(64)}`);
    expect(useLimitSheet.getState()).toMatchObject({ open: true, reason: 'daily_limit', tier: 'family', onMadi });
    expect(aiAccess('explain').state).toBe('used');
  });
  it('X-AI-Linked: 0 on a device whose code the family kept: the next backup sync moves to a new code', async () => {
    useApp.getState().setAI({ familyDevice: { token: `fd1.${'f'.repeat(64)}`, label: '' } });
    useApp.setState({ backup: { ...BACKUP_DEFAULTS, on: true, code: 'ABCDEFGHJKLMNPQR', lookup: 'x', escrow: 'family' } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ text: 'הסבר' }), { status: 200, headers: { 'Content-Type': 'application/json', 'X-AI-Tier': 'free', 'X-AI-Group': 'tutor', 'X-AI-Left': '1', 'X-AI-Linked': '0' } })));
    useAIStatus.setState({ status: FREE(2) });
    await runAI('explain', { question: '1+1' });
    expect(useApp.getState().ai.familyDevice).toBeNull();
    expect(useApp.getState().backup).toMatchObject({ moveCode: true, escrow: null });
    useApp.setState({ backup: { ...BACKUP_DEFAULTS } });
  });
  it('X-AI-Linked: 0 forgets a family link the server no longer knows', async () => {
    useApp.getState().setAI({ familyDevice: { token: `fd1.${'e'.repeat(64)}`, label: '' } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ text: 'הסבר' }), { status: 200, headers: { 'Content-Type': 'application/json', 'X-AI-Tier': 'free', 'X-AI-Group': 'tutor', 'X-AI-Left': '1', 'X-AI-Linked': '0' } })));
    useAIStatus.setState({ status: FREE(2) });
    const r = await runAI('explain', { question: '1+1' });
    expect(r.text).toBe('הסבר');
    expect(useApp.getState().ai.familyDevice).toBeNull();
    expect(aiAccess('explain')).toMatchObject({ state: 'free', left: 1 });
  });
});

describe('a tab that stays open across midnight', () => {
  it('a refused call keeps its resetsAt, so the status is asked again once the day changes (also with the switch off)', async () => {
    const past = new Date(Date.now() - 1000).toISOString();
    useAIStatus.setState({ status: { ...OPEN, groups: { all: { left: 1, limit: 40 } } } }); // no resetsAt yet
    noteLimit({ error: 'daily_limit', tier: 'open', group: 'all', limit: 40, left: 0, resetsAt: past }, 'explain');
    expect(aiAccess('explain').state).toBe('used');
    expect(useAIStatus.getState().status.resetsAt).toBe(past);
    const fetch = vi.fn(async () => new Response(JSON.stringify({ ...OPEN, resetsAt: new Date(Date.now() + 864e5).toISOString() }), { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    refreshIfNewDay();
    await vi.waitFor(() => expect(aiAccess('explain').state).toBe('open'));
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('a class whose tutor is off under the Ministry\'s rules (trust spec TRUST-11 §6)', () => {
  const classStudent = () => useApp.getState().setProfile({ role: 'student', name: 'נועה', grade: '7', classCode: 'K7Q2MD', token: 'stu_token_1' });
  const refused = () => new Response(JSON.stringify({ error: 'class_ai_off', message: 'class_ai_off' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
  it('the status call\'s 403 class_ai_off is a state, not an error: every action reads class_off, and no tool is offered', async () => {
    classStudent();
    vi.stubGlobal('fetch', vi.fn(async () => refused()));
    expect(await refreshStatus()).toBe(CLASS_OFF);
    expect(useAIStatus.getState()).toMatchObject({ status: CLASS_OFF, error: null, loading: false });
    for (const k of ['explain', 'chat', 'check', 'generate', 'exam']) {
      expect(aiAccess(k).state).toBe('class_off');
      expect(hasTool(k, CLASS_OFF)).toBe(false);
    }
    expect(autoAskAllowed()).toBe(false);
  });
  it('a tool opens the calm sheet with that reason, and nothing is asked', () => {
    useAIStatus.setState({ status: CLASS_OFF });
    const then = vi.fn();
    useApp.getState().setAI({ introSeen: false });
    expect(gate('check', { then })).toBe('class_off');
    expect(useLimitSheet.getState()).toMatchObject({ open: true, reason: 'class_ai_off' });
    expect(useAIIntro.getState().open).toBe(false);
    expect(then).not.toHaveBeenCalled();
  });
  it('an AI call refused with class_ai_off opens the calm sheet and remembers the state; a quiet (distress) call opens nothing', async () => {
    classStudent();
    expect(LIMIT_ERRORS).toContain('class_ai_off');
    useAIStatus.setState({ status: FREE(2) });
    vi.stubGlobal('fetch', vi.fn(async () => refused()));
    await expect(runAI('explain', { question: '1+1' })).rejects.toMatchObject({ code: 'class_ai_off', limit: true, message: 'בכיתה הזו העוזר החכם כבוי.' });
    expect(useLimitSheet.getState()).toMatchObject({ open: true, reason: 'class_ai_off' });
    expect(aiAccess('chat').state).toBe('class_off');
    closeLimitSheet();
    await expect(runAI('chat', { messages: [{ role: 'user', content: 'x' }] }, { quiet: true })).rejects.toMatchObject({ code: 'class_ai_off' });
    expect(useLimitSheet.getState().open).toBe(false);
  });
  it('an answer after the teacher turned the tutor on clears the state', async () => {
    useAIStatus.setState({ status: CLASS_OFF });
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ text: 'הסבר' }), { status: 200, headers: { 'Content-Type': 'application/json', 'X-AI-Tier': 'class', 'X-AI-Group': 'tutor', 'X-AI-Left': '19' } })));
    noteLimit({ error: 'class_ai_off' });
    expect(aiAccess('explain').state).toBe('class_off');
    // (a distress message still goes while the state is on; its answer carries no tier, so the state stays)
    await runAI('chat', { messages: [{ role: 'user', content: 'x' }] });
    expect(aiAccess('explain')).toMatchObject({ state: 'open', left: 19 });
  });
});

describe('a child alone, on a device no parent has approved (trust spec TRUST-9 §4)', () => {
  // what GET /api/ai/status says for such a device (worker/src/entitle.js aiStatus)
  const WAITING = { paywall: true, tier: null, state: 'parent_ok_needed', kinds: [], groups: {}, resetsAt: '2026-11-11T00:00:00+02:00', aiReady: true };
  const refused = () => new Response(JSON.stringify({ error: 'parent_ok_needed', message: 'parent_ok_needed' }), { status: 403, headers: { 'Content-Type': 'application/json' } });
  it('the status says so: every action reads parent_ok_needed, no tool is offered, nothing is asked by itself', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(WAITING), { status: 200, headers: { 'Content-Type': 'application/json' } })));
    expect(await refreshStatus()).toMatchObject({ state: 'parent_ok_needed' });
    for (const k of ALL) {
      expect(aiAccess(k)).toMatchObject({ state: 'parent_ok_needed', left: null, tier: null });
      expect(hasTool(k, WAITING)).toBe(false);
    }
    expect(autoAskAllowed()).toBe(false);
    // with the paywall off too: the parent's OK comes before the open limits
    expect(aiAccess('explain', { ...WAITING, paywall: false }).state).toBe('parent_ok_needed');
  });
  it('a tool opens the calm sheet with that reason, before the introduction, and nothing is asked', () => {
    useAIStatus.setState({ status: WAITING });
    useApp.getState().setAI({ introSeen: false });
    const then = vi.fn();
    expect(gate('check', { then })).toBe('parent_ok_needed');
    expect(useLimitSheet.getState()).toMatchObject({ open: true, reason: 'parent_ok_needed' });
    expect(useAIIntro.getState().open).toBe(false);
    expect(then).not.toHaveBeenCalled();
  });
  it('an AI call refused with parent_ok_needed opens the sheet and remembers the state; a quiet (distress) call opens nothing', async () => {
    expect(LIMIT_ERRORS).toContain('parent_ok_needed');
    useAIStatus.setState({ status: FREE(2) });
    vi.stubGlobal('fetch', vi.fn(async () => refused()));
    await expect(runAI('explain', { question: '1+1' })).rejects.toMatchObject({ code: 'parent_ok_needed', limit: true, message: 'כדי לשאול את העוזר החכם צריך אישור של הורה, פעם אחת.' });
    expect(useLimitSheet.getState()).toMatchObject({ open: true, reason: 'parent_ok_needed' });
    expect(useAIStatus.getState().status).toBe(PARENT_OK_NEEDED);
    expect(aiAccess('chat').state).toBe('parent_ok_needed');
    closeLimitSheet();
    await expect(runAI('chat', { messages: [{ role: 'user', content: 'x' }] }, { quiet: true })).rejects.toMatchObject({ code: 'parent_ok_needed' });
    expect(useLimitSheet.getState().open).toBe(false);
  });
  it('a status call answered 403 parent_ok_needed (an older server) is the same state, not an error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => refused()));
    expect(await refreshStatus()).toBe(PARENT_OK_NEEDED);
    expect(useAIStatus.getState()).toMatchObject({ status: PARENT_OK_NEEDED, error: null, loading: false });
  });
  it('an answer after a parent approved the device clears the state and asks for the whole status', async () => {
    useAIStatus.setState({ status: PARENT_OK_NEEDED });
    const fetch = vi.fn(async (url) => (String(url).endsWith('/api/ai/status')
      ? new Response(JSON.stringify(FREE(1)), { status: 200, headers: { 'Content-Type': 'application/json' } })
      : new Response(JSON.stringify({ text: 'הסבר' }), { status: 200, headers: { 'Content-Type': 'application/json', 'X-AI-Tier': 'free', 'X-AI-Group': 'tutor', 'X-AI-Left': '1' } })));
    vi.stubGlobal('fetch', fetch);
    await runAI('explain', { question: '1+1' });
    await vi.waitFor(() => expect(aiAccess('chat')).toMatchObject({ state: 'free', left: 1 }));
    expect(fetch.mock.calls.some(([u]) => String(u).endsWith('/api/ai/status'))).toBe(true);
  });
});

describe('the tutor before its evaluation passed (worker/src/tutorGate.js): "בקרוב", calmly, everywhere', () => {
  // what the server says while TUTOR_EVAL_PASS does not name its prompt: the status's aiReady false, and 503 tutor_soon
  const SOON_STATUS = { ...OPEN, aiReady: false };
  const soon = () => new Response(JSON.stringify({ error: 'tutor_soon', message: 'העוזר החכם יגיע בקרוב.' }), { status: 503, headers: { 'Content-Type': 'application/json' } });
  it('aiReady false is a state of its own on every tier: no tool, nothing asked by itself', () => {
    for (const st of [SOON_STATUS, FREE(2, { aiReady: false }), PAID('family', { aiReady: false }), { ...SOON_STATUS, state: 'parent_ok_needed' }]) {
      for (const k of ALL) {
        expect(aiAccess(k, st)).toMatchObject({ state: 'soon', left: null, tier: null });
        expect(hasTool(k, st)).toBe(false);
      }
    }
    useAIStatus.setState({ status: SOON_STATUS });
    expect(autoAskAllowed()).toBe(false);
    // the server still answers with a tier when the tutor is open: aiReady true (or an older server with none) is as before
    expect(aiAccess('chat', OPEN).state).toBe('open');
  });
  it('a tool opens the calm sheet with the reason tutor_soon, before the introduction, and nothing is asked', () => {
    useAIStatus.setState({ status: SOON_STATUS });
    useApp.getState().setAI({ introSeen: false });
    const then = vi.fn();
    expect(gate('check', { then })).toBe('soon');
    expect(useLimitSheet.getState()).toMatchObject({ open: true, reason: 'tutor_soon' });
    expect(useAIIntro.getState().open).toBe(false);
    expect(then).not.toHaveBeenCalled();
  });
  it('a call refused with 503 tutor_soon opens the calm sheet, says "בקרוב" and remembers it; a quiet (distress) call opens nothing', async () => {
    expect(LIMIT_ERRORS).toContain('tutor_soon');
    useAIStatus.setState({ status: OPEN });
    vi.stubGlobal('fetch', vi.fn(async () => soon()));
    const e = await runAI('explain', { question: '1+1' }).catch((x) => x);
    expect(e).toMatchObject({ code: 'tutor_soon', limit: true });
    expect(e.message).toMatch(/בקרוב/);
    expect(useLimitSheet.getState()).toMatchObject({ open: true, reason: 'tutor_soon' });
    expect(aiAccess('chat').state).toBe('soon');
    closeLimitSheet();
    await expect(runAI('chat', { messages: [{ role: 'user', content: 'x' }] }, { quiet: true })).rejects.toMatchObject({ code: 'tutor_soon' });
    expect(useLimitSheet.getState().open).toBe(false);
  });
  it('an answer once the owner opened it clears the state and asks for the whole status', async () => {
    useAIStatus.setState({ status: SOON_STATUS });
    const fetch = vi.fn(async (url) => (String(url).endsWith('/api/ai/status')
      ? new Response(JSON.stringify(OPEN), { status: 200, headers: { 'Content-Type': 'application/json' } })
      : new Response(JSON.stringify({ text: 'הסבר' }), { status: 200, headers: { 'Content-Type': 'application/json', 'X-AI-Tier': 'open', 'X-AI-Left': '36' } })));
    vi.stubGlobal('fetch', fetch);
    await runAI('explain', { question: '1+1' });
    await vi.waitFor(() => expect(aiAccess('chat').state).toBe('open'));
    expect(fetch.mock.calls.some(([u]) => String(u).endsWith('/api/ai/status'))).toBe(true);
  });
});

describe('leaveFamily: the device leaves only when the server heard it', () => {
  const TOKEN = `fd1.${'a'.repeat(64)}`;
  const answer = (status, body = {}) => vi.fn(async (url) => (String(url).endsWith('/api/ai/status')
    ? new Response(JSON.stringify(FREE(2)), { status: 200, headers: { 'Content-Type': 'application/json' } })
    : new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })));
  beforeEach(() => {
    useApp.getState().setAI({ familyDevice: { token: TOKEN, label: 'הטאבלט', sharingSeen: 'x', lastSent: null } });
    useApp.setState({ backup: { ...BACKUP_DEFAULTS, on: true, code: 'ABCDEFGHJKLMNPQR', lookup: 'x', escrow: 'both' } });
  });
  afterEach(() => { useApp.setState({ backup: { ...BACKUP_DEFAULTS } }); });
  it('503 or no network: it rejects, and the token stays so the summaries are never left behind on the server', async () => {
    vi.stubGlobal('fetch', answer(503, { error: 'server_error' }));
    await expect(leaveFamily()).rejects.toBeTruthy();
    expect(useApp.getState().ai.familyDevice?.token).toBe(TOKEN);
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(leaveFamily()).rejects.toMatchObject({ code: 'network' });
    expect(useApp.getState().ai.familyDevice?.token).toBe(TOKEN);
    expect(useApp.getState().backup.escrow).toBe('both');
  });
  it('200: the token is forgotten, and the family no longer keeps the code (the class still does)', async () => {
    const f = answer(200, { ok: true });
    vi.stubGlobal('fetch', f);
    await leaveFamily();
    expect(f.mock.calls[0][0]).toBe('https://api.example.test/api/family/devices/leave');
    expect(useApp.getState().ai.familyDevice).toBeNull();
    expect(useApp.getState().backup.escrow).toBe('class');
  });
  it('a 4xx (the server no longer knows the token): forgotten here too', async () => {
    vi.stubGlobal('fetch', answer(400, { error: 'need_device' }));
    await leaveFamily();
    expect(useApp.getState().ai.familyDevice).toBeNull();
  });
});

describe('a school class\'s teacher prepares materials only (teacherAi \'prep\', the status\'s prepOnly)', () => {
  it('the kinds that prepare stay as the tier says; checking students\' work is prep_only, on every tier', () => {
    expect(TEACHER_PREP).toEqual(TEACHER_PREP_KINDS);
    for (const status of [
      { paywall: false, tier: 'open', kinds: ['explain', 'chat', 'generate'], groups: { all: { left: 100, limit: 200 } }, prepOnly: true },
      { paywall: true, tier: 'free', kinds: ['explain', 'chat'], groups: groups({ left: 5, limit: 5 }), prepOnly: true },
      { paywall: true, tier: 'teacher', kinds: ['explain', 'chat', 'generate'], groups: { tutor: { left: 90, limit: 100 }, generate: { left: 30, limit: 30 }, check: null, exam: null }, prepOnly: true },
    ]) {
      for (const kind of ['check', 'exam', 'feedback']) expect(aiAccess(kind, status).state, `${status.tier} ${kind}`).toBe('prep_only');
      expect(aiAccess('chat', status).state, status.tier).not.toBe('prep_only');
    }
    // without prepOnly nothing changes
    expect(aiAccess('check', { paywall: false, tier: 'open', kinds: ALL, groups: { all: { left: 100, limit: 200 } } }).state).toBe('open');
  });
});
