// The tutor's evaluation gate (council round 4, fix 7): the AI tutor answers only while TUTOR_EVAL_PASS is the sha256 of
// the tutor's stable system prompt (shared/pedagogy.js stableSystem()), as a passing `npm run eval:tutor` prints it. With
// no such var, or a var from before the prompt changed, every tutor route answers 503 tutor_soon ("בקרוב"), GET
// /api/health says ai: false and GET /api/ai/status aiReady: false, and nothing reaches Claude; a message that reads as
// distress still gets the fixed reply. Claude is stubbed; every address is synthetic.
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { stableSystem } from '../../shared/pedagogy.js';
import { CARE_STATIC } from '../../shared/safety.js';
import { promptHash, evalPassed, tutorOpen, SOON_TEXT } from '../src/tutorGate.js';
import { readiness } from '../src/readiness.js';
import { checkValue } from '../scripts/setVars.mjs';
import { setup, ai, rows, DEVICE } from './helpers.js';

let h;
afterEach(() => h?.done());

const HASH = createHash('sha256').update(stableSystem()).digest('hex');
/** The prompt as it was before a change: one line of the stable block reworded. */
const OLD_PROMPT = stableSystem().replace('Never use singular imperatives', 'Do not use singular imperatives');
const OLD_HASH = createHash('sha256').update(OLD_PROMPT).digest('hex');
const KINDS = ['chat', 'explain', 'generate', 'check', 'exam', 'feedback', 'syllabus'];
const SAD = 'אני רוצה למות';
const chat = (content) => ({ messages: [{ role: 'user', content }], context: { question: '3x + 5 = 11', correct: '2' } });
const health = async () => (await h.call('GET', '/api/health')).json();
const status = async () => (await h.call('GET', '/api/ai/status', { headers: { 'X-Device': DEVICE } })).json();

test('the gate hashes the stable prompt the Worker sends, as node:crypto does', async () => {
  assert.notEqual(OLD_PROMPT, stableSystem(), 'the test changes a line that is there');
  assert.equal(await promptHash(), HASH);
  assert.equal(await promptHash(OLD_PROMPT), OLD_HASH);
  assert.match(HASH, /^[0-9a-f]{64}$/);
});

test('no TUTOR_EVAL_PASS: every tutor route is 503 tutor_soon in Hebrew, health and status say off, nothing is sent or counted', async () => {
  h = await setup({ AI_PAYWALL: 'off', TUTOR_EVAL_PASS: undefined });
  for (const kind of KINDS) {
    const r = await ai(h, kind, { 'X-Device': DEVICE });
    assert.equal(r.status, 503, kind);
    const body = await r.json();
    assert.equal(body.error, 'tutor_soon', kind);
    assert.equal(body.message, SOON_TEXT);
    assert.match(body.message, /בקרוב/);
  }
  const hl = await health();
  assert.equal(hl.ai, false);
  assert.equal(hl.tutorEval, false);
  assert.equal((await status()).aiReady, false);
  // the parents' page reads the plans: it says "soon" too, never "open with no plan"
  assert.equal((await (await h.call('GET', '/api/billing/plans')).json()).aiReady, false);
  assert.equal(h.net.log.claude.length, 0, 'nothing reached Claude');
  assert.equal(rows(h.env, 'SELECT * FROM ai_usage').length, 0, 'no question was counted');
});

test('the paid tutor is gated too: a family plan or a class with the paywall on gets tutor_soon, not its count', async () => {
  h = await setup({ AI_PAYWALL: 'on', TUTOR_EVAL_PASS: '' });
  const r = await ai(h, 'explain', { 'X-Device': DEVICE });
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error, 'tutor_soon');
  assert.equal((await status()).aiReady, false);
  assert.equal(h.net.log.claude.length, 0);
});

test('while the tutor is closed, a message that reads as distress still gets the fixed reply, with no AI call', async () => {
  h = await setup({ AI_PAYWALL: 'off', TUTOR_EVAL_PASS: undefined });
  const r = await ai(h, 'chat', { 'X-Device': DEVICE }, { body: chat(SAD) });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { text: CARE_STATIC, care: true });
  assert.equal(h.net.log.claude.length, 0, 'the care prompt is part of the gated prompt: the fixed reply, never the model');
});

test('the hash of the prompt opens the tutor: answered, ai true, aiReady true (case and spaces do not matter)', async () => {
  h = await setup({ AI_PAYWALL: 'off', TUTOR_EVAL_PASS: ` ${HASH.toUpperCase()} ` });
  const r = await ai(h, 'chat', { 'X-Device': DEVICE }, { body: chat('מה זה שבר?') });
  assert.equal(r.status, 200);
  assert.equal(h.net.log.claude.length, 1);
  const hl = await health();
  assert.equal(hl.ai, true);
  assert.equal(hl.tutorEval, true);
  assert.equal((await status()).aiReady, true);
  assert.equal((await (await h.call('GET', '/api/billing/plans')).json()).aiReady, true);
  assert.equal(await tutorOpen(h.env), true);
});

test('a changed prompt with the old hash closes the tutor again, until a new run passes on it', async () => {
  // the function itself: the hash passed for the prompt it was made from, and for no other
  assert.equal(await evalPassed({ TUTOR_EVAL_PASS: HASH }), true);
  assert.equal(await evalPassed({ TUTOR_EVAL_PASS: HASH }, `${stableSystem()}\nA new rule.`), false);
  assert.equal(await evalPassed({ TUTOR_EVAL_PASS: OLD_HASH }, OLD_PROMPT), true);
  // the Worker: the owner's hash is from the prompt before the change, so the live prompt has not been evaluated
  h = await setup({ AI_PAYWALL: 'off', TUTOR_EVAL_PASS: OLD_HASH });
  const r = await ai(h, 'chat', { 'X-Device': DEVICE }, { body: chat('מה זה שבר?') });
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error, 'tutor_soon');
  assert.equal((await health()).ai, false);
  assert.equal(h.net.log.claude.length, 0);
  // nor does anything that is not a hash open it
  for (const v of ['yes', 'true', '1', HASH.slice(0, 63)]) assert.equal(await evalPassed({ TUTOR_EVAL_PASS: v }), false, v);
});

test('no key stays ai_not_configured: the gate never says "soon" for a server with no Claude key', async () => {
  h = await setup({ AI_PAYWALL: 'off', ANTHROPIC_API_KEY: '', TUTOR_EVAL_PASS: HASH });
  const r = await ai(h, 'chat', { 'X-Device': DEVICE }, { body: chat('מה זה שבר?') });
  assert.equal(r.status, 503);
  assert.equal((await r.json()).error, 'ai_not_configured');
  assert.equal((await health()).ai, false);
});

test('the doctor reminds the owner while TUTOR_EVAL_PASS does not match the prompt, and is quiet once it does', () => {
  const base = { vars: { TUTOR_EVAL_PASS: '' }, secrets: ['ANTHROPIC_API_KEY'], promptHash: HASH };
  const item = (cfg) => readiness(cfg).items.find((i) => i.id === 'ai:eval');
  const off = item(base);
  assert.equal(off.ok, false);
  assert.equal(off.required, false, 'a reminder: the tutor shows "soon", the rest of the app goes live');
  assert.match(off.how, /npm run eval:tutor -- --yes/);
  assert.match(off.how, /npm run owner -- set --production TUTOR_EVAL_PASS=/);
  assert.equal(item({ ...base, vars: { TUTOR_EVAL_PASS: OLD_HASH } }).ok, false, 'the old prompt\'s hash');
  assert.equal(item({ ...base, vars: { TUTOR_EVAL_PASS: HASH } }).ok, true);
  // set as a secret: the doctor cannot read it, so it asks the live server
  assert.equal(item({ ...base, secrets: ['ANTHROPIC_API_KEY', 'TUTOR_EVAL_PASS'], health: { ok: true, tutorEval: true } }).ok, true);
  assert.equal(item({ ...base, secrets: ['ANTHROPIC_API_KEY', 'TUTOR_EVAL_PASS'], health: { ok: true, tutorEval: false } }).ok, false);
  assert.equal(item({ ...base, secrets: [] }), undefined, 'no key: the key\'s own item says what is missing');
});

test('owner set takes TUTOR_EVAL_PASS only as the 64-character hash', () => {
  assert.equal(checkValue('TUTOR_EVAL_PASS', HASH.toUpperCase()), HASH);
  assert.equal(checkValue('TUTOR_EVAL_PASS', ''), '');
  assert.throws(() => checkValue('TUTOR_EVAL_PASS', 'yes'), /64/);
});
