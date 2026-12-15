// Madregot API: Claude proxy (the key never reaches browsers), class data in D1, and the paid AI tutor
// (entitlement, sign-in by email code, family devices, class licences, checkout and payments, cancellation).
// The owner works through scripts/owner.mjs; there is no HTTP admin.
import Anthropic from '@anthropic-ai/sdk';
import { AI_KINDS, AI_BODY_MAX, STREAMED, TOPIC_IDS, LITE_MODEL, readResult, splitCare, answerGuard, generateVerified, careStatic } from '../../shared/ai.js';
import { STAIR_NAMES } from '../../shared/stairs.js';
import { streamGuard, guardResult, MASK_NOTE } from '../../shared/guard.js';
import { tutorLocale } from '../../shared/arabic.js';
import { CARE_MARK, scanPersonal, maskPersonal, screenOutput, blockHit, BLOCKED_TEXT, scrubTitle } from '../../shared/safety.js';
import { detectDistress, distressDetail } from '../../shared/distress.js';
import {
  dayOf, nowIso, daysAgo, json, HttpError, body, sha256, randomToken, randomFrom, CODE_ALPHABET, netKey, devKey, take, key, giveBack,
  limitOrThrow, hmacHex, cleanName, resetsAt, release, safeEqual,
} from './util.js';
import { withBlankVars } from './blankVars.js';
import { evalPassed, tutorOpen, tutorSoon } from './tutorGate.js';
import { meterDbSize } from './dbsize.js';
import { takeWrites, WRITE_BUDGET } from './writes.js';
import { CLASS_MAX_STUDENTS, NEW_NAMES_PER_NET, MAX_LEVEL, HELP_IMAGE_MAX } from './caps.js';
import { startLogin, verifyLogin, signOut, requireAccount } from './account.js';
import {
  resolve, precheck, counted, resolveCare, aiStatus, requireStudent, requireTeacher, paywallOn, identify, teacherIsAdult, parentOkRequired, studentAiOn,
  familyDeviceFrom,
} from './entitle.js';
import { recordSafety, eventNet } from './safety.js';
import { moderate, moderationOn, MODERATED_KINDS, moderatedInput, replyText } from './moderation.js';
import { safetyAlert, alertWorthy, ALERT_TOPIC } from './alerts.js';
import { recordSpend } from './spend.js';
import { bumpQuality } from './quality.js';
import { DROP_REASONS } from '../../shared/verify.js';
import { emailReady } from './email.js';
import {
  plansView, checkout, orderStatus, webhook, cancel, resume, portal, invoice, testPayPage, testPaySubmit, accountOverview, accountExport, deleteAccount,
  onlineCheckout,
} from './billing.js';
import { currentProvider } from './providers/index.js';
import { linkStart, linkFinish, linkClaim, linkThisDevice, unlinkDevice, leaveFamily, familyVaults, deleteFamilyVault } from './family.js';
import {
  saveSummary, childSharing, familySummary, parentSharing, deleteHistory, feedback as reportFeedback, setReportEmail, unsubscribeGet, unsubscribePost,
} from './report.js';
import {
  licenceStatus, licenceRequest, licenceClaim, lockClass, removeStudent, joinLocked, pinKeysWhere, renameClass, deleteClass, classSeenStmt,
  PIN_NET_DAY, PIN_ALL_DAY, PIN_FLAG,
} from './licence.js';
import { myClasses, bindClass, rekeyClass, ownedClassStmts, checkOwnedCap, bindingView } from './teacherAccount.js';
import {
  listAssignments, createAssignment, getAssignment, updateAssignment, deleteAssignment, classWork, workExam, postWork, classAssignments,
  publicAssignment,
} from './assignments.js';
import { reportPreview } from './preview.js';
import { classReport, studentDetail } from './classReport.js';
import { teacherReply, studentReply, readHelp, setDigest, helpThreads, markReadStmt } from './help.js';
import { RETENTION } from '../../shared/retention.js';
import { examWeak } from '../../shared/examWeak.js';
import { run as runCron } from './cron.js';
import { forgetMe } from './forget.js';
import { newClassSetting, newClassStmts, classSettings, aiPolicyView, setClassAi, setStudentAi } from './classai.js';
import { postErrors, recordServerError } from './errors.js';
import { getVault, putVault, deleteVault, vaultOn, vaultFull, putEscrow, deleteEscrow, studentEscrowCode } from './vault.js';
import { stepStatements, classGoal, setClassGoal, teacherGoal } from './goal.js';
import { postMetric } from './metrics.js';
import { edgeGuard } from './edge.js';
import { pushKey, pushSubscribe, pushSeen, pushOff, pushDue, PUSH_CRON } from './push.js';
import { assetLinksResponse } from './assetlinks.js';
import { joinWaitlist, leaveGet, leavePost } from './waitlist.js';

// ---------- http helpers ----------
function corsHeaders(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : allowed[0] || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Class-Code, X-Teacher-Key, X-Account-Token, X-Device, X-Family-Device, X-Class-AI, X-Vault, Idempotency-Key',
    'Access-Control-Expose-Headers': 'X-AI-Tier, X-AI-Group, X-AI-Left, X-AI-Economy, X-AI-Linked',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

// Body limits, checked before JSON.parse (413 too_large above them). The AI kinds' caps are shared/ai.js AI_BODY_MAX
// (COUNCIL2-17: exam 12 MiB, check 4 MiB, sized to what the app sends).
const KB = 1024;
const LIMIT = { small: 4 * KB, help: 700 * KB, progress: 256 * KB, exams: 64 * KB };
/**
 * The photo kinds: their bodies are megabytes, so who is asking and whether they may is decided before the body is read
 * (precheck), and a caller who would be refused never makes the Worker read it (COUNCIL2-11).
 */
const PHOTO_KINDS = new Set(['check', 'exam', 'syllabus']);

// ---------- secrets ----------
/** A salted hash of a short secret (a 4-digit PIN, or a teacher's one-time claim code): "<salt>:<sha256(salt:secret)>". */
async function hashPin(pin) {
  const salt = randomToken(8);
  return `${salt}:${await sha256(`${salt}:${pin}`)}`;
}
async function verifyPin(pin, stored) {
  const [salt, h] = String(stored || '').split(':');
  if (!salt || !h) return false;
  return safeEqual(await sha256(`${salt}:${pin}`), h);
}
const classCode = () => randomFrom(CODE_ALPHABET, 6);

// Personal-code tries (trust spec TRUST-12 §1, COUNCIL2-25). Each try is taken before the code is compared and given back
// when it is right, so parallel guesses cannot pass a cap and a student who types the right code never uses one up.
//   per network   pin:<id>:<net> 5 an hour and pin:<id>:<net>:day 15 a day. The network is the wide key (netKey wide: an
//                 IPv6 address counts by its /48), so one IPv6 allocation is one network, not 65,536 of them.
//   per student   pin:<id>, every wrong PIN of the day from anywhere. Once it reaches PIN_ALL_DAY, a join from a network
//                 the student has not signed in from gets 403 claim_code_needed (reason: many_wrong) with no comparison:
//                 the teacher's one-time code is the way in that day. A device that still holds one of the student's
//                 tokens (Authorization: Bearer), and a network the student signed in from in the last 35 days
//                 (joined:s:<id>:<net>, written by every join that succeeded), are never refused by it: they are
//                 compared under the per-network keys alone. So a stranger's wrong codes cannot lock the student out
//                 at home or at school, and 10,000 PINs cannot be tried from many networks either: 30 a day is over
//                 300 days on average for one student.
// On a school network a classmate can still cause a lock there (an hour, or the rest of the day after PIN_NET_DAY wrong
// codes); the teacher's reset (which clears these counters) is the remedy, and the teacher's board marks a student with
// PIN_FLAG wrong codes today. The network-wide join cap (join:n:<net>, 300 a day) stays. The teacher's one-time claim
// code after a reset (31^6 codes, 7 days) is guarded by the per-network keys only: it cannot be guessed at 15 a day
// from a /48, and a count across networks there would let a stranger delay the claim.
const PIN_NET_HOUR = 5;
/** The one-time claim code a teacher's PIN reset gives the student (COUNCIL2-25): 6 characters of CODE_ALPHABET. */
const claimCode = () => randomFrom(CODE_ALPHABET, 6);
/** A claim code as typed: upper case, spaces and dashes dropped; anything else (or more than 12 characters) is ''. */
const cleanClaim = (v) => { const c = String(v ?? '').toUpperCase().replace(/[\s-]/g, ''); return c.length <= 12 && /^[A-Z0-9]*$/.test(c) ? c : ''; };
/**
 * The tries one join takes on a student's secret. `net` is the wide network key. `across`: 'count' adds a wrong PIN to
 * the student's day without a limit (a known device or network), 'limit' refuses at PIN_ALL_DAY with claim_code_needed
 * (anyone else), and null leaves the day's count alone (a claim code).
 */
const pinTries = (id, net, across = null) => {
  const err = new HttpError(429, 'too_many_pin');
  return [
    key(`pin:${id}:${net}`, PIN_NET_HOUR, { period: 'hour', refundable: true, err }),
    key(`pin:${id}:${net}:day`, PIN_NET_DAY, { refundable: true, err }),
    across && key(`pin:${id}`, across === 'limit' ? PIN_ALL_DAY : 1e9, { refundable: true, err: new HttpError(403, 'claim_code_needed', undefined, { reason: 'many_wrong' }) }),
  ];
};
/** The mark a join that succeeded leaves for its network (35 days, purged with the counters): joined:s:<id>:<net>. */
const joinedKey = (id, net) => `joined:s:${id}:${net}`;
/**
 * Does this join come from a device or a network the student already signed in from? A Bearer that is one of the
 * student's device tokens, or a network with a joined mark. Such a join is never refused for the wrong PINs of others.
 */
async function knownJoiner(req, env, studentId, net) {
  const auth = req.headers.get('Authorization') || '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (bearer && bearer.length <= 128
    && await env.DB.prepare('SELECT 1 AS x FROM student_tokens WHERE token_hash = ? AND student_id = ?').bind(await sha256(bearer), studentId).first()) return true;
  return !!(await env.DB.prepare('SELECT 1 AS x FROM ai_usage WHERE who = ? LIMIT 1').bind(joinedKey(studentId, net)).first());
}
/** A class student stays signed in on this many devices at once (DURABLE-6); a further join signs out the oldest. */
const STUDENT_DEVICES = 3;

// ---------- AI ----------
/**
 * Follows what a streamed answer has cost so far (message_start, then message_delta), so a stream that is abandoned or
 * breaks part-way is still priced: the input and the output already made are billed all the same. Output tokens are
 * never counted below what was streamed (a rough count of 2 characters a token).
 */
function usageTracker() {
  let seen = null; let chars = 0;
  return {
    event(ev) {
      if (ev?.type === 'message_start') {
        seen = { model: ev.message?.model, usage: { ...(ev.message?.usage || {}) } };
      } else if (ev?.type === 'message_delta') {
        if (seen && ev.usage) for (const [k, v] of Object.entries(ev.usage)) if (v !== null && v !== undefined) seen.usage[k] = v;
      } else if (ev?.type === 'content_block_delta') {
        chars += String(ev.delta?.text || ev.delta?.partial_json || ev.delta?.thinking || '').length;
      }
    },
    /** What was spent so far, as a message priceOf reads; null when Claude was never reached. */
    message() {
      if (!seen) return null;
      return { model: seen.model, usage: { ...seen.usage, output_tokens: Math.max(Number(seen.usage.output_tokens) || 0, Math.ceil(chars / 2)) } };
    },
  };
}

function aiHeaders(r) {
  return {
    'X-AI-Tier': r.tier, 'X-AI-Group': r.group, 'X-AI-Left': String(Math.max(0, r.left)),
    ...(r.economy ? { 'X-AI-Economy': '1' } : {}),
    ...(r.linkedBad ? { 'X-AI-Linked': '0' } : {}),
  };
}

/** The last thing the student typed in a chat (photos rely on the model's flag). */
function lastUser(messages) {
  const list = Array.isArray(messages) ? messages : [];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i];
    if (m && m.role === 'user' && typeof m.content === 'string') return m.content.slice(0, 4000);
  }
  return '';
}

/**
 * The free text a child writes to the AI in this request, read for distress (trust spec TRUST-3 §3.4): the newest chat
 * message, a challenge explanation sent for feedback (ai spec AI-10 Design 2), and the question typed beside the photo
 * of a check (read after the photo, COUNCIL2-17). An exam carries no typed text.
 */
function freeText(kind, input) {
  if (kind === 'chat') return lastUser(input.messages);
  if (kind === 'feedback') return typeof input.text === 'string' ? input.text.slice(0, 4000) : '';
  if (kind === 'check') return typeof input.question === 'string' ? input.question.slice(0, 4000) : '';
  return '';
}

/**
 * A care reply as the kind's screen reads it: { text, care: true }, and for a photo kind also the shape of an unreadable
 * check (readable: false, the text as its summary), so the check screens show the words beside the support card.
 */
const careBody = (kind, text) => (PHOTO_KINDS.has(kind) ? { text, care: true, readable: false, summary: text } : { text, care: true });

/** The fixed care reply, with no AI call: JSON, or for a streamed chat the same text followed by the care marker. */
function careStaticReply(kind, input, cors, headers) {
  // in the student's language (COUNCIL2-34): Arabic for an Arabic request, else the Hebrew text
  const text = careStatic(tutorLocale(input));
  if (kind === 'chat' && input.stream) {
    return new Response(`${text}\n${CARE_MARK}`, { headers: { ...cors, ...headers, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  return json(careBody(kind, text), 200, cors, headers);
}

/** What a child typed that this request sends to the AI for the first time: the newest chat message, or a typed answer. */
function childText(kind, input) {
  // the answers the student typed, as the app's context carries them (ai spec AI-1), or as an older app sent them
  const typed = Array.isArray(input?.ctx?.tries?.answers) ? input.ctx.tries.answers.map((a) => a?.value) : [];
  if (kind === 'chat') return [lastUser(input.messages), input.context?.studentAnswer, ...typed];
  if (kind === 'explain') return [input.studentAnswer, ...typed];
  // the question typed next to a photo of the student's own work
  if (kind === 'check') return [input.question, ...typed];
  // a challenge explanation sent for feedback (ai spec AI-10)
  if (kind === 'feedback') return [input.text];
  return [];
}

const hostOf = (url) => { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } };

// Photos (trust spec TRUST-5). Every page passes the step that crops and blacks out on the device, and a PDF cannot pass
// it, so the server takes none: an older app cannot skip the step. "%PDF" is "JVBERi" in base64, the start of every PDF.
const isPdf = (mediaType, data) => {
  const d = String(data || '');
  return String(mediaType || '').toLowerCase() === 'application/pdf' || /^data:application\/pdf/i.test(d) || d.replace(/^data:[^,]*,/, '').startsWith('JVBERi');
};
function sendsPdf(kind, input) {
  if (kind === 'exam' || kind === 'syllabus') return (Array.isArray(input.pages) ? input.pages : []).some((p) => isPdf(p?.mediaType, p?.data));
  if (kind === 'check') return isPdf(input.mediaType, input.image);
  return false;
}
/**
 * How the photos of this request were prepared on the device: input.prep = { crop, boxes }. One safety event per thing
 * done ('crop' for a cut top band, 'black' for blacked-out boxes) or 'none', with nothing of the pages.
 */
function photoPrepRows(kind, input, tier) {
  const p = input.prep;
  if (!PHOTO_KINDS.has(kind) || !p || typeof p !== 'object') return [];
  const row = (category) => ({ kind: 'photo_redacted', category, surface: kind, source: 'client', tier });
  const crop = p.crop === true;
  const black = Number.isInteger(p.boxes) && p.boxes > 0;
  if (!crop && !black) return [row('none')];
  return [...(crop ? [row('crop')] : []), ...(black ? [row('black')] : [])];
}

/**
 * Screen every string of a JSON reply (trust spec TRUST-4 §4.2). → { data, blocked, linksRemoved }. `care`: a care
 * result is never checked against the blocklist; its links still are.
 */
function screenJson(data, opts) {
  let blocked = false; let linksRemoved = 0;
  const walk = (v) => {
    if (typeof v === 'string') {
      const s = screenOutput(v, opts);
      if (s.blocked) blocked = true;
      linksRemoved += s.linksRemoved;
      return s.text;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  const out = walk(data);
  return { data: out, blocked, linksRemoved };
}

// The streamed reply is screened as it goes: the last, unfinished word is held back (a word is judged whole), and only
// the new text is checked, from the start of the word where the last check stopped.
const WORD_CHAR = /[\p{L}\p{N}_'"]/u;
const HOLD_MAX = 60; // a "word" longer than this is not held back any longer
const OVERLAP = 40; // longer than any blocklist term, so a term across two checks is still seen whole
function stableEnd(text) {
  let i = text.length;
  while (i > 0 && WORD_CHAR.test(text[i - 1]) && text.length - i < HOLD_MAX) i -= 1;
  return i;
}
/** Where a care marker that is still arriving starts at the end of the text ("…[[ca"), else the text's length. */
function markStart(text) {
  for (let k = Math.min(CARE_MARK.length - 1, text.length); k > 0; k -= 1) {
    if (CARE_MARK.startsWith(text.slice(text.length - k))) return text.length - k;
  }
  return text.length;
}
function wordStart(text, i) {
  let j = Math.max(0, i);
  while (j > 0 && WORD_CHAR.test(text[j - 1])) j -= 1;
  return j;
}

/**
 * POST /api/ai/:kind. A request of the open tier or the free taste holds its worst-case cost in usd:<pool> while it
 * runs (entitle.js holdKey, COUNCIL2-19; an open request also in its class's and its email's part of the pool); the
 * holds are given back here, after every reply of the request has been priced
 * (recordSpend), however it ended: so the breaker always sees either the hold or the real cost, never neither.
 */
async function handleAI(kind, req, env, ctx, cors) {
  const track = { hold: null, pending: [], streaming: null };
  try {
    return await answerAI(kind, req, env, ctx, cors, track);
  } finally {
    if (track.hold) ctx.waitUntil(releaseHold(env, track));
  }
}

/** Give a request's dollar hold back once its stream (if any) has ended and every reply it got is priced. */
async function releaseHold(env, track) {
  try { await track.streaming; } catch { /* the stream's own errors are handled where it runs */ }
  await Promise.allSettled(track.pending);
  try { await release(env, track.hold); } catch (e) { console.error('hold', e?.message); }
}

async function answerAI(kind, req, env, ctx, cors, track) {
  if (!AI_KINDS.includes(kind)) throw new HttpError(404, 'not_found');
  const max = AI_BODY_MAX[kind];
  // a declared length over the kind's cap is refused before anything else (COUNCIL2-17); rawBody also stops reading
  // the moment a body without one passes the cap
  const declared = req.headers.has('Content-Length') ? Number(req.headers.get('Content-Length')) : NaN;
  if (Number.isFinite(declared) && declared > max) throw new HttpError(413, 'too_large');
  let input; let hit; let r;
  if (PHOTO_KINDS.has(kind)) {
    // A photo kind (check, exam, syllabus): the caller is checked before the body is read (COUNCIL2-11): no AI key, an invalid
    // credential, the class's rule, the parent's OK, paid_only or solo off are each refused with the photos unread, and
    // nothing is counted. The counters are taken only after the read. The question typed beside a check's photo is
    // still read for distress, and a hit gets the care answer (never counted), as in the text kinds.
    if (!env.ANTHROPIC_API_KEY) throw new HttpError(503, 'ai_not_configured');
    // the tutor's evaluation gate (src/tutorGate.js): closed until TUTOR_EVAL_PASS names this prompt
    if (!(await evalPassed(env))) throw tutorSoon();
    const pre = await precheck(req, env, kind);
    input = await body(req, max);
    // a PDF never reaches Claude, and nothing is counted for it
    if (sendsPdf(kind, input)) throw new HttpError(400, 'pdf_not_allowed');
    hit = detectDistress(freeText(kind, input));
    r = hit.flag ? await resolveCare(req, env, kind, input) : await counted(pre, env, kind, input);
  } else {
    // A text kind (chat, explain, generate, feedback; at most 32 KB): distress first (trust spec TRUST-3 §3.4). The body
    // is read and checked before anything can refuse, so a child who writes that they are in distress gets an answer
    // even when the server has no AI key, the day's questions are used up, or the plan does not cover the AI. That
    // answer is never counted against a question.
    input = await body(req, max);
    hit = detectDistress(freeText(kind, input));
    if (!hit.flag && !env.ANTHROPIC_API_KEY) throw new HttpError(503, 'ai_not_configured');
    // the evaluation gate (src/tutorGate.js): a prompt no passing run named is not sent; distress still gets its reply
    if (!hit.flag && !(await evalPassed(env))) throw tutorSoon();
    r = hit.flag ? await resolveCare(req, env, kind, input) : await resolve(req, env, kind, input);
    // The optional second reader (COUNCIL2-9, MODERATION = "on", src/moderation.js): a message the word list let
    // through is classified once the request is allowed, so it costs nothing to a caller who could not ask. A flag
    // takes the care path: the question and the dollar hold the request took are given back first. It fails open.
    if (!hit.flag && moderationOn(env) && MODERATED_KINDS.includes(kind)) {
      const m = await moderate(env, { role: 'input', text: moderatedInput(kind, input), pool: r.pool, ctx, track });
      if (m.flag) {
        await giveBack(env, r.refund);
        if (r.hold) { try { await release(env, r.hold); } catch (e) { console.error('hold', e?.message); } }
        hit = { flag: true, category: m.category, source: 'model' };
        r = await resolveCare(req, env, kind, input);
      }
    }
  }
  track.hold = r.hold || null;
  const careTier = r.tier === 'care';
  // every safety row of this request is capped per network and kind (src/safety.js EVENTS_PER_NET)
  const logged = { net: eventNet(req, env) };
  if (hit.flag) recordSafety(env, { kind: 'distress', category: hit.category, surface: kind, source: hit.source || 'regex', tier: r.static ? 'static' : 'care' }, ctx, logged);
  // the adult's alert (COUNCIL2-9, SAFETY_ALERTS = "on", src/alerts.js): on a plain statement of self-harm, a linked
  // parent or the class teacher hears that something came up today, never what was written; once a day for each
  // child. A word that is also maths never alerts, and a message that is also about home never goes to a parent.
  if (hit.flag) {
    const detail = distressDetail(freeText(kind, input));
    if (alertWorthy(hit, detail)) ctx.waitUntil(safetyAlert(env, req, { home: detail.home }));
  }
  // a care answer says nothing about the person's questions (no X-AI-Tier or X-AI-Left), so the screen's count stays
  const headers = careTier ? (r.linkedBad ? { 'X-AI-Linked': '0' } : {}) : aiHeaders(r);
  if (r.static) return careStaticReply(kind, input, cors, headers);
  // Personal details were masked in the request itself (shared/ai.js); here they are only counted, one event per kind
  // of detail, with nothing of the text (trust spec TRUST-4 §4.1).
  const pii = scanPersonal(childText(kind, input));
  if (pii.length) recordSafety(env, pii.map((category) => ({ kind: 'pii_masked', category, surface: kind, source: 'regex', tier: r.tier })), ctx, logged);
  const prepped = photoPrepRows(kind, input, r.tier);
  if (prepped.length) recordSafety(env, prepped, ctx, logged);
  const screen = { hosts: [hostOf(env.PUBLIC_URL)].filter(Boolean) };
  const event = (k) => recordSafety(env, { kind: k, surface: kind, source: 'server', tier: r.tier }, ctx, logged);
  let returned = false;
  // a call where Claude did no work gives the person's question back (never the shared or tries counters)
  const giveBackOnce = async () => { if (!returned) { returned = true; await giveBack(env, r.refund); } };
  // the question was given back: the count the screen shows says so
  const leftBack = () => {
    if (headers['X-AI-Left'] !== undefined) headers['X-AI-Left'] = String(Math.min(r.limit ?? Infinity, Math.max(0, r.left) + 1));
  };
  // only the model noticed: the reply is a care reply, and the question it took is given back
  const modelCare = async () => {
    if (careTier) return;
    await giveBackOnce();
    recordSafety(env, { kind: 'distress', surface: kind, source: 'model', tier: r.tier }, ctx, logged);
  };
  const record = (message) => {
    const priced = recordSpend(env, { pool: r.pool, kind, message, subs: r.subs || [] }).catch((e) => console.error('spend', e?.message));
    track.pending.push(priced);
    return priced;
  };
  // The final-answer guard (ai spec AI-3 Design 3): on for chat, explain and check while the app's context says WITHHOLD
  // and carries the answer. A care reply is never guarded.
  let guard = { on: false, forms: null };
  if (!careTier) { try { guard = answerGuard(kind, input); } catch { /* a context that cannot be read guards nothing */ } }
  const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}) });

  if (kind === 'chat' && input.stream) {
    const enc = new TextEncoder();
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    let aborted = false;
    let wrote = false;
    // With the second reader on (COUNCIL2-9), a reply that is not a care reply is held whole and read before any of it
    // goes out (flushed at the end); a flagged one leaves only [[blocked]], which the app shows as the calm sentence.
    let holdAll = !careTier && moderationOn(env);
    let heldOut = '';
    const rawWrite = (text) => writer.write(enc.encode(text)).catch(() => { aborted = true; });
    const write = (text) => { if (!text) return undefined; wrote = true; if (holdAll) { heldOut += text; return undefined; } return rawWrite(text); };
    const flush = async () => { if (!holdAll) return; holdAll = false; const t = heldOut; heldOut = ''; if (t) await rawWrite(t); };
    // The start of the reply is held back until it has 9 characters or a line, so a care line the model puts first
    // ([[care]]) is taken out before anything reaches the screen, and sent as a marker at the end instead. Then, in
    // this order (trust spec TRUST-4 §4.2): a care reply goes out as it comes; any other reply is checked against the
    // blocklist before each piece is sent, and on a hit the stream stops and ends with [[blocked]]. Then the final-answer
    // guard (ai spec AI-3): what passed the blocklist goes out a sentence at a time with a leaked answer masked, and the
    // reply ends with MASK_NOTE when anything was. A care reply skips both.
    let care = careTier; let held = ''; let decided = false;
    let acc = ''; let sent = 0; let checked = 0; let blocked = false;
    const g = guard.on && guard.forms ? streamGuard(guard.forms) : null;
    const guarded = (piece) => (care || !g ? piece : g.push(piece));
    const guardEnd = async () => {
      if (care || !g) return;
      await write(g.end());
      if (g.masked) { await write(`\n\n${MASK_NOTE}`); bumpQuality(env, ctx, kind, 'answer_masked'); }
    };
    const send = async (end) => {
      if (blocked || end <= sent) return;
      if (!care) {
        const from = wordStart(acc, checked - OVERLAP);
        if (blockHit(acc.slice(from, end))) { blocked = true; return; }
        checked = end;
      }
      const piece = acc.slice(sent, end); sent = end;
      await write(guarded(piece));
    };
    const pass = async (final) => {
      if (blocked) return;
      // A care line the model wrote after the start (the trust review: it reached the screen as "[[care]]"): it is
      // taken out, what came before it goes out as any reply does, and from there the reply is a care reply. In a care
      // reply a stray marker is only taken out.
      for (let at = acc.indexOf(CARE_MARK, sent); at >= 0; at = acc.indexOf(CARE_MARK, sent)) {
        const before = acc.slice(0, at).replace(/[ \t]+$/, '');
        const after = acc.slice(at + CARE_MARK.length);
        // a line of its own goes with its line end; inside a line, the words around it keep one space
        acc = before + (before === '' || before.endsWith('\n') ? after.replace(/^[ \t]*\r?\n?/, '') : after);
        if (care) continue;
        await send(Math.max(sent, before.length));
        if (blocked) return;
        if (g) { await write(g.end()); }
        care = true;
      }
      // a marker still arriving ("[[ca") is held back, never sent in part
      await send(final ? acc.length : Math.min(care ? acc.length : stableEnd(acc), markStart(acc)));
    };
    const settle = async () => {
      if (decided) return;
      decided = true;
      const lead = splitCare(held); held = '';
      if (lead.care) care = true;
      acc += lead.text;
      await pass(false);
    };
    const out = async (text) => {
      if (decided) { acc += text; return pass(false); }
      held += text;
      const lead = held.replace(/^\s+/, '');
      if (lead.length > CARE_MARK.length || lead.includes('\n')) await settle();
    };
    // a care request that failed or was declined still answers the child: the fixed reply, never an error
    const careFallback = async () => { if (!wrote) await write(careStatic(tutorLocale(input))); await write(`\n${CARE_MARK}`); };
    // a reply that was not fit to show: nothing more of it goes out, the question is given back, and the app shows a
    // calm sentence in its place
    let endedBlocked = false;
    const endBlocked = async () => {
      if (endedBlocked) return;
      endedBlocked = true;
      await giveBackOnce(); event('output_blocked'); await write('\n[[blocked]]');
    };
    const pump = (async () => {
      let stream;
      let recorded = false;
      const usage = usageTracker();
      try {
        stream = client.beta.messages.stream(r.params);
        for await (const ev of stream) {
          usage.event(ev);
          if (aborted || blocked) { stream.abort(); break; }
          if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') await out(ev.delta.text);
          if (blocked) { stream.abort(); break; }
        }
        if (blocked) await endBlocked();
        else if (!aborted) {
          await settle();
          await pass(true);
          if (blocked) {
            await endBlocked();
          } else {
            const final = await stream.finalMessage();
            recorded = true;
            await record(final);
            // the links were sent as written; the app shows any it may not open as plain text (SafeLink)
            if (screenOutput(acc, { ...screen, care: true }).linksRemoved) event('link_removed');
            // nothing visible came back (a reply that stopped on max_tokens after only thinking): not a reply
            const empty = !acc.trim() && final.stop_reason !== 'refusal';
            if (careTier) {
              if (final.stop_reason === 'refusal') { event('refusal'); await careFallback(); }
              else if (empty) await careFallback();
              else await write(`\n${CARE_MARK}`);
            } else if (empty && !care) {
              // the question is given back, and the app says the tutor could not answer (ai spec AI-3 Design 3)
              await giveBackOnce();
              bumpQuality(env, ctx, kind, 'empty_stream');
              await write('\n[[error:bad_output]]');
            } else {
              const m = holdAll && !care && final.stop_reason !== 'refusal'
                ? await moderate(env, { role: 'output', text: acc, pool: r.pool, client, ctx, track }) : null;
              if (m?.flag) {
                // nothing of the reply goes out: the app shows the calm sentence, and the question is given back
                heldOut = '';
                await giveBackOnce();
                recordSafety(env, { kind: 'output_blocked', category: m.category, surface: kind, source: 'model', tier: r.tier }, ctx, logged);
                await write('\n[[blocked]]');
              } else {
                await guardEnd();
                if (care) { await modelCare(); await write(`\n${CARE_MARK}`); }
                // the model's own boundary (trust spec TRUST-4 §4.3): counted, with no text
                if (final.stop_reason === 'refusal') { event('refusal'); await giveBackOnce(); await write('\n[[refusal]]'); }
              }
            }
          }
        }
      } catch (e) {
        // stopping a blocked stream can end it with an error of its own: the reply still ends as blocked
        if (blocked && !aborted) await endBlocked();
        else if (!aborted) {
          console.error('chat stream', e?.status, e?.message);
          await settle();
          await pass(true);
          if (blocked) await endBlocked();
          else if (careTier) await careFallback();
          else {
            await guardEnd();
            await giveBackOnce();
            await write(`\n[[error:${aiErrorCode(e)}]]`);
          }
        }
      } finally {
        // the reader left, or the stream broke or was stopped: what Claude already did is still priced
        const partial = recorded ? null : usage.message();
        if (partial) await record(partial);
        try { await flush(); } catch { /* the client went away */ }
        try { await writer.close(); } catch { /* the client went away */ }
      }
    })();
    track.streaming = pump;
    ctx.waitUntil(pump);
    return new Response(readable, { headers: { ...cors, ...headers, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  }

  if (kind === 'generate') return generateReply({ env, ctx, cors, headers, r, input, client, record, event, giveBackOnce, leftBack, screen });

  let message;
  const usage = usageTracker();
  try {
    // Long outputs (a whole exam) stream so the request never times out; we wait for the final message.
    if (STREAMED(kind)) {
      const stream = client.beta.messages.stream(r.params);
      stream.on('streamEvent', (ev) => usage.event(ev));
      message = await stream.finalMessage();
    } else {
      message = await client.beta.messages.create(r.params);
    }
  } catch (e) {
    const reason = aiErrorCode(e);
    // a stream that broke part-way was billed for what it did
    const partial = usage.message();
    if (partial) ctx.waitUntil(record(partial));
    console.error('ai', kind, reason, e?.status, e?.message);
    if (careTier) return careStaticReply(kind, input, cors, headers);
    await giveBackOnce();
    throw new HttpError(reason === 'busy' ? 429 : 502, reason, undefined, undefined, headers);
  }
  ctx.waitUntil(record(message));
  let result;
  try {
    // a care reply is text whatever the kind (buildCare); feedback checks its reply against what was sent (AI-10)
    result = readResult(careTier ? 'chat' : kind, message, r.input ?? input);
  } catch (e) {
    if (e?.code === 'refusal') event('refusal'); // the model's own boundary (trust spec TRUST-4 §4.3): counted, with no text
    if (careTier) return careStaticReply(kind, input, cors, headers);
    const code = e?.code === 'refusal' || e?.code === 'bad_output' ? e.code : 'bad_output';
    await giveBackOnce();
    throw new HttpError(code === 'refusal' ? 422 : 502, code, undefined, undefined, headers);
  }
  // Every reply is screened before the child sees it (trust spec TRUST-4 §4.2). A care reply (the care path, or one the
  // model marked) is never checked against the blocklist; its links are.
  const isCare = careTier || result?.care === true;
  const checkedOut = screenJson(result, { ...screen, care: isCare });
  if (checkedOut.blocked) {
    await giveBackOnce();
    event('output_blocked');
    // a text reply becomes a calm sentence; a structured result (a check, an exam, exercises) cannot be shown in part
    if (kind === 'explain' || kind === 'chat') { leftBack(); return json({ text: BLOCKED_TEXT, blocked: true }, 200, cors, headers); }
    leftBack();
    throw new HttpError(502, 'bad_output', undefined, undefined, headers);
  }
  if (checkedOut.linksRemoved) event('link_removed');
  result = checkedOut.data;
  if (careTier) return json(PHOTO_KINDS.has(kind) ? careBody(kind, result?.text) : { ...result, care: true }, 200, cors, headers);
  // the optional second reader on the reply (COUNCIL2-9): a flag replaces it as the blocklist does, category only logged
  if (!isCare && moderationOn(env) && MODERATED_KINDS.includes(kind)) {
    const m = await moderate(env, { role: 'output', text: replyText(result), pool: r.pool, client, ctx, track });
    if (m.flag) {
      await giveBackOnce();
      recordSafety(env, { kind: 'output_blocked', category: m.category, surface: kind, source: 'model', tier: r.tier }, ctx, logged);
      leftBack();
      if (kind === 'explain' || kind === 'chat') return json({ text: BLOCKED_TEXT, blocked: true }, 200, cors, headers);
      throw new HttpError(502, 'bad_output', undefined, undefined, headers);
    }
  }
  // The final-answer guard on a whole reply (ai spec AI-3 Design 3): a leaked answer masked in explain and chat (with
  // MASK_NOTE), and a check withheld (comments and summary masked, no mark on the line with the final value). It runs
  // after the blocklist, on what the child would see; a care reply is never touched.
  if (guard.on) {
    const out = guardResult(kind, result, guard);
    result = out.result;
    if (out.masked) bumpQuality(env, ctx, kind, 'answer_masked');
  }
  if (result?.care === true) {
    await modelCare();
    leftBack();
  }
  return json(result, 200, cors, headers);
}
/**
 * New exercises (ai spec AI-4 Design 6): the app's seeds are rewritten by the main model, the new stories are solved
 * blind by the low-cost model (BLIND_MODEL, else FREE_MODEL), and code decides what may be shown (generateVerified,
 * shared/ai.js; the same path the personal key and the evaluation run). Every message is priced as it comes, both on the
 * caller's pool under 'generate'. Each drop reason is counted in ai_quality with how many stories it dropped, and a blind
 * solve that failed twice as blind_skipped (with the stories it left out: none of them is shown). When no story passed, the question is given back and the reply says so
 * ({ items: [], dropped, fallback: true }): the app then shows its own exercises.
 */
async function generateReply({ env, ctx, cors, headers, r, input, client, record, event, giveBackOnce, leftBack, screen }) {
  const call = async (params) => {
    const message = await client.beta.messages.create(params);
    ctx.waitUntil(record(message));
    return message;
  };
  let out;
  try {
    out = await generateVerified(call, r.input ?? input, { model: r.params.model, blindModel: env.BLIND_MODEL || env.FREE_MODEL || LITE_MODEL });
  } catch (e) {
    const reason = aiErrorCode(e);
    if (reason === 'refusal') event('refusal'); // the model's own boundary (trust spec TRUST-4 §4.3): counted, with no text
    console.error('ai', 'generate', reason, e?.status, e?.message);
    await giveBackOnce();
    throw new HttpError(reason === 'refusal' ? 422 : reason === 'busy' ? 429 : 502, reason, undefined, undefined, headers);
  }
  for (const reason of DROP_REASONS) bumpQuality(env, ctx, 'generate', `gen_${reason}`, out.dropped[reason] || 0);
  // a blind solve that failed twice: its stories were left out (shared/ai.js generateVerified), counted here
  if (out.blind === 'skipped') bumpQuality(env, ctx, 'generate', 'blind_skipped', Math.max(1, out.dropped.blind_skipped || 0));
  const result = { items: out.items, dropped: out.dropped, fallback: out.fallback };
  if (out.fallback) {
    bumpQuality(env, ctx, 'generate', 'gen_all_failed');
    await giveBackOnce();
    leftBack();
    return json(result, 200, cors, headers);
  }
  // screened like every reply (trust spec TRUST-4 §4.2): exercises cannot be shown in part
  const checkedOut = screenJson(result, { ...screen, care: false });
  if (checkedOut.blocked) {
    await giveBackOnce();
    event('output_blocked');
    leftBack();
    throw new HttpError(502, 'bad_output', undefined, undefined, headers);
  }
  if (checkedOut.linksRemoved) event('link_removed');
  return json(checkedOut.data, 200, cors, headers);
}

// ---------- a child reports an AI answer (trust spec TRUST-4 §4.5) ----------
const REPORT_REASONS = Object.freeze(['wrong_math', 'not_nice', 'not_for_kids', 'other']);
const REPORT_KINDS = Object.freeze(['chat', 'explain', 'check', 'exam', 'generate', 'feedback']);
const REPORT_TIERS = ['free', 'family', 'class', 'teacher', 'trial', 'legacy', 'open', 'care', 'personal'];
const REPORT_MAX = 4000;
// 10 a day from one child or device, and a ceiling for a whole network (a school shares one), so the table cannot be
// filled by inventing device ids
const REPORTS_PER_DAY = 10;
const REPORTS_PER_NET = 100;

/**
 * POST /api/ai/report { reason, kind, reply, tier? }: the tutor's answer a child marked as wrong or not fit for them.
 * Only the reply is kept: masked here (maskPersonal) and clipped to 4,000 characters. Nothing else in the body is read,
 * so a child's own message is never stored even if a client sent it, and the row says nothing about who reported it.
 * A user_report safety event counts it (no text). The owner reads them with npm run owner -- reports.
 */
async function reportAnswer(req, env, ctx, cors) {
  const b = await body(req, 16 * KB);
  const reason = String(b.reason || ''); const kind = String(b.kind || '');
  const raw = typeof b.reply === 'string' ? b.reply : '';
  if (!REPORT_REASONS.includes(reason) || !REPORT_KINDS.includes(kind) || !raw.trim()) throw new HttpError(400, 'bad_request');
  const tier = REPORT_TIERS.includes(b.tier) ? b.tier : '';
  // masked before it is clipped, so a phone number cut at the edge is never kept in part
  const reply = maskPersonal(raw.slice(0, 2 * REPORT_MAX)).text.slice(0, REPORT_MAX);
  const id = await identify(req, env);
  const net = await netKey(req, env);
  const who = id.student ? `s:${id.student.id}`
    : id.fam ? `fd:${id.fam.device_id}`
      : id.teacher ? `t:${id.teacher.code}`
        : id.device ? `d:${await devKey(env, id.device)}`
          : `x:${net}`;
  const err = new HttpError(429, 'too_many_reports');
  const r = await take(env, [key(`report:${who}`, REPORTS_PER_DAY, { err }), key(`report:n:${net}`, REPORTS_PER_NET, { err })]);
  if (!r.ok) throw r.error;
  await env.DB.prepare('INSERT INTO answer_reports (created_at, reason, kind, reply, tier) VALUES (?, ?, ?, ?, ?)')
    .bind(nowIso(), reason, kind, reply, tier).run();
  recordSafety(env, { kind: 'user_report', category: reason, surface: kind, source: 'client', tier }, ctx, { net });
  return json({ ok: true }, 200, cors);
}

function aiErrorCode(e) {
  if (e?.code === 'refusal' || e?.code === 'bad_output') return e.code;
  if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return 'server_key';
  if (e instanceof Anthropic.RateLimitError) return 'busy';
  if (e instanceof Anthropic.BadRequestError) return 'bad_request';
  if (e instanceof Anthropic.APIError && e.status >= 500) return 'upstream';
  return 'upstream';
}

// ---------- devices (only with FREE_DEVICE_MINT = "turnstile") ----------
async function mintDevice(req, env, cors) {
  if (String(env.FREE_DEVICE_MINT || 'off') !== 'turnstile' || !env.TURNSTILE_SECRET || !env.DEVICE_SECRET) throw new HttpError(404, 'not_found');
  const b = await body(req, LIMIT.small);
  const net = await netKey(req, env);
  await limitOrThrow(env, `mint:n:${net}`, 300, 429, 'too_many_devices');
  const form = new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: String(b.turnstile || '').slice(0, 2048) });
  const ip = req.headers.get('CF-Connecting-IP');
  if (ip) form.set('remoteip', ip);
  let ok = false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form });
    const v = await res.json();
    const host = (() => { try { return new URL(env.PUBLIC_URL).hostname; } catch { return ''; } })();
    ok = v.success === true && v.action === 'device' && (!host || v.hostname === host);
  } catch { ok = false; }
  if (!ok) throw new HttpError(403, 'bot_check');
  const id = randomToken(16);
  return json({ device: `dv1.${id}.${(await hmacHex(env.DEVICE_SECRET, `device:${id}`)).slice(0, 32)}` }, 201, cors);
}

// ---------- classes ----------
/**
 * POST /api/classes {className, teacherName, grade, setting?, privateAttest?}: a new class and its teacher key (shown
 * once). With a session (X-Account-Token) the class is bound to that account in the same batch and the answer says
 * owned: true; a session that is sent but not valid is 401 not_account, never a class left unbound by mistake.
 * setting (TRUST-11): missing is 'school' (student AI off by the Ministry's rules); 'private' needs privateAttest: true
 * (400 private_attest_required), and stores the attestation with an audit row. A private group still starts with student
 * AI off: only an adult turns it on (classai.js setClassAi, COUNCIL2-2). adultTeacher: true with a session is the
 * teacher's "I am over 18, a teacher or a tutor" (COUNCIL2-5), stored on the account as at sign-in, for a teacher who
 * signed in before the declaration was asked; the answer then says adult: true.
 */
async function createClass(req, env, cors) {
  const b = await body(req, LIMIT.small);
  const name = cleanName(b.className); const teacherName = cleanName(b.teacherName);
  const grade = b.grade === '8' ? '8' : '7';
  if (!name || !teacherName) throw new HttpError(400, 'missing_fields');
  // where the class learns (trust spec TRUST-11 §3): a school (the default) or a private group its teacher attests to
  const setting = newClassSetting(b);
  // with a session (X-Account-Token) the class is bound to that email at once: the adult behind it (TRUST-9), so its
  // teacher may use the tutor; without one it opens as before, and the tutor waits until it is bound
  const account = String(req.headers.get('X-Account-Token') || '').trim() ? await requireAccount(req, env) : null;
  if (account) await checkOwnedCap(env, account.id);
  if (b.adultTeacher !== undefined && b.adultTeacher !== true && b.adultTeacher !== false) throw new HttpError(400, 'bad_request');
  const declared = !!account && b.adultTeacher === true;
  // per wide network (an IPv6 /48): classes are free to open, and each brings its own day of writes (writes.js)
  await limitOrThrow(env, `create:n:${await netKey(req, env, { wide: true })}`, 10, 429, 'too_many_classes');
  const teacherKey = randomToken(12);
  const keyHash = await sha256(teacherKey);
  for (let i = 0; i < 5; i++) {
    const code = classCode();
    const now = nowIso();
    try {
      if (account) {
        // the class row, its owner and its setting in one batch; the setting rows are written only if the class row was
        // (the cap may stop it when another request makes a class at the same moment): nothing is left of a class never made
        const res = await env.DB.batch([
          ...ownedClassStmts(env, { code, name, grade, teacherName, keyHash, now }, account.id),
          ...newClassStmts(env, code, setting, { now, via: 'account' }),
          ...(declared ? [env.DB.prepare('UPDATE accounts SET adult_confirmed_at = ? WHERE id = ?').bind(now, account.id)] : []),
        ]);
        if (Number(res[0].meta?.changes) !== 1) throw new HttpError(409, 'too_many_classes_owned');
      } else {
        await env.DB.batch([
          env.DB.prepare('INSERT INTO classes (code, name, grade, teacher_name, teacher_key_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)')
            .bind(code, name, grade, teacherName, keyHash, now),
          ...newClassStmts(env, code, setting, { now }),
        ]);
      }
      return json({ code, teacherKey, className: name, grade, teacherName, setting, ...(account ? { owned: true, adult: declared || !!account.adultConfirmedAt } : {}) }, 200, cors);
    } catch (e) { if (!String(e?.message).includes('UNIQUE')) throw e; }
  }
  throw new HttpError(500, 'code_collision');
}

async function classInfo(code, req, env, cors) {
  // a whole school shares one network, so this is generous; it stops guessing class codes
  await limitOrThrow(env, `classinfo:n:${await netKey(req, env)}`, 500, 429, 'too_many_lookups');
  const cls = await env.DB.prepare('SELECT name, grade, teacher_name FROM classes WHERE code = ?').bind(code.toUpperCase()).first();
  if (!cls) throw new HttpError(404, 'no_class');
  return json({ className: cls.name, grade: cls.grade, teacherName: cls.teacher_name }, 200, cors);
}


async function joinClass(code, req, env, ctx, cors) {
  const b = await body(req, LIMIT.small);
  const name = cleanName(b.name); const pin = String(b.pin || '');
  if (!name) throw new HttpError(400, 'missing_name');
  if (!/^\d{4}$/.test(pin)) throw new HttpError(400, 'bad_pin');
  // A whole school can share one network, so this cap is generous; PIN guessing is capped per student below.
  const net = await netKey(req, env);
  // the wide key (an IPv6 /48): the secret's tries, new names and the joined mark are counted per allocation
  const wide = await netKey(req, env, { wide: true });
  await limitOrThrow(env, `join:n:${net}`, 300, 429, 'too_many_joins');
  const cls = await env.DB.prepare('SELECT * FROM classes WHERE code = ?').bind(code.toUpperCase()).first();
  if (!cls) throw new HttpError(404, 'no_class');
  const token = randomToken();
  const existing = await env.DB.prepare('SELECT * FROM students WHERE class_code = ? AND name = ?').bind(cls.code, name).first();
  // a class its teacher closed to new names still lets its students back in with their PIN
  if (!existing && (await joinLocked(env, cls.code))) throw new HttpError(403, 'class_locked');
  let id;
  // A reset student (empty pin_hash) is claimed only with the teacher's one-time code (COUNCIL2-25); this join sets the
  // new PIN. Without the code anyone who knew the name could take the account and the restore code the class kept.
  const claiming = !!existing && !existing.pin_hash;
  let newName = null;
  if (existing) {
    const claim = claiming ? cleanClaim(b.claim) : '';
    if (claiming && !claim) throw new HttpError(403, 'claim_code_needed');
    // Each try is taken before the secret is compared (DURABLE-8), so parallel guesses cannot all be compared against
    // one stale count. A wrong one keeps its tries; the right one gives them back. The PIN and the claim code are
    // counted per wide network; a PIN also against the student's day, which refuses only a device and a network the
    // student never signed in from (pinTries above).
    const tries = pinTries(existing.id, wide, claiming ? null : (await knownJoiner(req, env, existing.id, wide)) ? 'count' : 'limit');
    const r = await take(env, tries);
    if (!r.ok) throw r.error;
    if (claiming) {
      // a code that is wrong, past its 7 days, already used (cleared) or replaced by a newer reset: the same answer
      const live = existing.claim_hash && String(existing.claim_expires || '') > nowIso();
      if (!live || !(await verifyPin(claim, existing.claim_hash))) throw new HttpError(403, 'claim_code_bad');
    } else if (!(await verifyPin(pin, existing.pin_hash))) throw new HttpError(403, 'wrong_pin');
    await giveBack(env, tries); // the right code costs no try
    id = existing.id;
  } else {
    // A new name (COUNCIL2-18): names are free, so a class holds CLASS_MAX_STUDENTS of them and one network makes
    // NEW_NAMES_PER_NET a day. The count is taken first and given back when the class turns out to be full.
    newName = key(`newname:n:${wide}`, NEW_NAMES_PER_NET, { refundable: true, err: new HttpError(429, 'too_many_joins') });
    const r = await take(env, [newName]);
    if (!r.ok) throw r.error;
    id = randomToken(8);
  }
  // DURABLE-6: each device keeps its own token (up to 3 per student: a 4th join signs out the oldest). students.token_hash
  // is still written, only so that an older Worker in a rollback lets the newest device in.
  const tokenHash = await sha256(token);
  const now = nowIso();
  const res = await env.DB.batch([
    !existing
      // the class's size is checked in the insert itself, so names sent all at once cannot pass it
      ? env.DB.prepare(`INSERT INTO students (id, class_code, name, pin_hash, token_hash, created_at, last_seen)
          SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?6 WHERE (SELECT COUNT(*) FROM students WHERE class_code = ?2) < ?7`)
        .bind(id, cls.code, name, await hashPin(pin), tokenHash, now, CLASS_MAX_STUDENTS)
      // the claim is used once: only the join that still finds this code stored sets the PIN (and clears the code); a
      // second join with the same code at the same moment changes nothing and is refused below
      : claiming
        ? env.DB.prepare('UPDATE students SET token_hash = ?, pin_hash = ?, claim_hash = NULL, claim_expires = NULL, last_seen = ? WHERE id = ? AND pin_hash = \'\' AND claim_hash = ?')
          .bind(tokenHash, await hashPin(pin), now, id, existing.claim_hash)
        // the PIN that was checked: a reset at the same moment wins, and this join is not signed in
        : env.DB.prepare('UPDATE students SET token_hash = ?, last_seen = ? WHERE id = ? AND pin_hash = ?').bind(tokenHash, now, id, existing.pin_hash),
    // the device token only when the row above is this join's (its token_hash is this one)
    env.DB.prepare(`INSERT INTO student_tokens (token_hash, student_id, created_at, last_seen)
      SELECT ?1, ?2, ?3, ?3 WHERE EXISTS (SELECT 1 FROM students WHERE id = ?2 AND token_hash = ?1)`).bind(tokenHash, id, now),
    env.DB.prepare(`DELETE FROM student_tokens WHERE student_id = ?1 AND token_hash NOT IN (
      SELECT token_hash FROM student_tokens WHERE student_id = ?1 ORDER BY created_at DESC, rowid DESC LIMIT ?2)`).bind(id, STUDENT_DEVICES),
    // this network is one the student signed in from: a later join from it is never refused for others' wrong PINs
    env.DB.prepare(`INSERT INTO ai_usage (who, day, count) SELECT ?1, ?2, 1 WHERE EXISTS (SELECT 1 FROM students WHERE id = ?3 AND token_hash = ?4)
      ON CONFLICT (who, day) DO NOTHING`).bind(joinedKey(id, wide), dayOf(), id, tokenHash),
  ]);
  ctx?.waitUntil?.(meterDbSize(env, res));
  if (!existing && Number(res[0].meta?.changes) !== 1) {
    await giveBack(env, [newName]);
    throw new HttpError(403, 'class_full');
  }
  if (existing && Number(res[0].meta?.changes) !== 1) throw new HttpError(403, claiming ? 'claim_code_bad' : 'claim_code_needed');
  // a returning student whose PIN was right, or who claimed the account with the teacher's code, gets the kept restore
  // code back, when the class kept one and its vault is still there (DURABLE-6); without VAULT_SECRET there is none
  const kept = existing ? await studentEscrowCode(env, id) : null;
  return json({
    studentId: id, token, name, className: cls.name, grade: cls.grade, classCode: cls.code, returning: !!existing, ...(kept ? { vault: { code: kept } } : {}),
  }, 200, cors);
}

// ---------- student data ----------
const PROGRESS_EVENTS = 500; // one request; the app sends batches of 300
const EVENT_ID = /^[a-f0-9]{12}$/; // the app's id for one answer (12 hex), so a retried batch is stored once
const LEVELS_PER_SYNC = 40; // the units of every stage and the guest stairs, with room to spare
/** A level as the server keeps it: a whole number from 1 to MAX_LEVEL; anything else is 1. */
const levelOf = (v) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, MAX_LEVEL) : 1;
};
/** A levels row's key: a unit the app teaches (TOPIC_IDS), or one of its stairs, a guest stair kept under its own id. */
const levelKey = (k) => TOPIC_IDS.includes(k) || Object.hasOwn(STAIR_NAMES, k);
/**
 * A class student's answers and levels (DURABLE-7). Every event the app sent is acknowledged ({ saved } = how many it
 * sent, at most 500): an answer already stored (same id, from a retry) is ignored, an answer older than 400 days is
 * dropped (RETENTION.attemptsDays, shared/retention.js: an old outbox cannot bring back what the night purge removed),
 * and both count as saved, because there is nothing more to send. An answer from an older app has no id and is
 * stored as it comes. One statement writes them all (json_each), so a full batch stays one query. Any student activity
 * marks the class as used today (class_settings.last_seen, TRUST-7 §2).
 * COUNCIL2-12: an answer whose topic is not one the app teaches (TOPIC_IDS) is dropped and still acknowledged, so an old
 * outbox drains; a level row is written only for such a topic or one of its stairs (a guest stair's own row, "eq:6");
 * every level is a whole number from 1 to 12. What is
 * stored is counted against the day's write budgets first (writes.js: the student's, the class's and the network's), and
 * the batch's size reading goes to the size meter (dbsize.js).
 */
async function saveProgress(req, env, ctx, cors) {
  const s = await requireStudent(req, env);
  const b = await body(req, LIMIT.progress);
  const events = (Array.isArray(b.events) ? b.events : []).slice(0, PROGRESS_EVENTS);
  if (events.some((e) => e && typeof e === 'object' && e.id != null && !EVENT_ID.test(String(e.id)))) throw new HttpError(400, 'bad_input');
  const now = Date.now();
  const oldest = now - RETENTION.attemptsDays * 864e5;
  const rows = [];
  for (const e of events) {
    if (!e || typeof e !== 'object' || !TOPIC_IDS.includes(e.topic)) continue;
    const at = Math.min(Number(new Date(e.at)) || now, now);
    if (at < oldest) continue;
    rows.push([e.topic, levelOf(e.level), e.ok ? 1 : 0, e.first ? 1 : 0, e.hint ? 1 : 0,
      e.cat ? String(e.cat).slice(0, 30) : null, Math.min(Math.max(Number(e.secs) || 0, 0), 600), dayOf(new Date(at)), new Date(at).toISOString(),
      e.id == null ? null : String(e.id)]);
  }
  const levels = Object.entries(b.levels && typeof b.levels === 'object' ? b.levels : {})
    .filter(([topic, v]) => levelKey(topic) && v && typeof v === 'object').slice(0, LEVELS_PER_SYNC);
  await takeWrites(env, req, s, { answers: rows.length, levels: levels.length }, { ctx });
  const stmts = [];
  if (rows.length) {
    const col = (i) => `json_extract(value, '$[${i}]')`;
    stmts.push(env.DB.prepare(
      `INSERT OR IGNORE INTO attempts (student_id, topic, level, ok, first_try, hint, cat, secs, day, at, client_id)
       SELECT ?, ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(col).join(', ')} FROM json_each(?) ORDER BY key`,
    ).bind(s.id, JSON.stringify(rows)));
  }
  // each unit's { level, max }, then each guest stair the app touched under its own id ("eq:6": 1 practised, 2 mastered;
  // web/src/lib/path.js guestStairLevels), which the teacher's guest row reads: up to LEVELS_PER_SYNC of them
  for (const [topic, v] of levels) {
    stmts.push(env.DB.prepare(
      'INSERT INTO levels (student_id, topic, level, max_level, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (student_id, topic) DO UPDATE SET level = excluded.level, max_level = MAX(levels.max_level, excluded.max_level), updated_at = excluded.updated_at',
    ).bind(s.id, topic, levelOf(v.level), levelOf(v.max), nowIso()));
  }
  // the class goal's steps (goal.js): idempotent by sid, capped per student and day
  const steps = stepStatements(env, s, b.steps, now);
  const stepsAt = stmts.length;
  stmts.push(...steps);
  stmts.push(env.DB.prepare('UPDATE students SET last_seen = ? WHERE id = ?').bind(nowIso(), s.id));
  stmts.push(classSeenStmt(env, s.class_code));
  const res = await env.DB.batch(stmts);
  ctx.waitUntil(meterDbSize(env, res));
  const counted = res.slice(stepsAt, stepsAt + steps.length).reduce((n, r) => n + Number(r?.meta?.changes || 0), 0);
  // saved stays the number of events sent (the outbox depends on it); steps, only when the sync carried class-goal
  // steps, is how many of them counted (an older app, or a sync with answers only, gets { saved } as before)
  return json(b.steps === undefined ? { saved: events.length } : { saved: events.length, steps: counted }, 200, cors);
}

/** The title a class exam is kept under: no name-like ID, phone or long number (trust spec TRUST-5 §6). */
const examTitle = (t) => scrubTitle(String(t || '').trim() || 'מבחן').slice(0, 80);

/** A class student's exam check result (topics from TOPIC_IDS, levels 0-12), counted against the day's write budgets. */
async function saveExam(req, env, ctx, cors) {
  const s = await requireStudent(req, env);
  const b = await body(req, LIMIT.exams);
  const qs = (Array.isArray(b.questions) ? b.questions : []).slice(0, 40).map((q) => ({
    topic: TOPIC_IDS.includes(q.topic) ? q.topic : 'other', status: ['correct', 'partial', 'wrong', 'missing'].includes(q.status) ? q.status : 'missing', skill: String(q.skill || '').slice(0, 60),
    level: Number.isInteger(q.level) && q.level > 0 && q.level <= 12 ? q.level : 0,
  }));
  const weak = (Array.isArray(b.weakTopics) ? b.weakTopics : []).filter((t) => TOPIC_IDS.includes(t)).slice(0, 6);
  await takeWrites(env, req, s, { exams: 1 }, { ctx });
  const res = await env.DB.batch([
    env.DB.prepare('INSERT INTO exams (student_id, title, correct, total, questions, weak, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(s.id, examTitle(b.title), Number(b.correct) || 0, Number(b.total) || qs.length, JSON.stringify(qs), JSON.stringify(weak), nowIso()),
    classSeenStmt(env, s.class_code),
  ]);
  ctx.waitUntil(meterDbSize(env, res));
  return json({ ok: true }, 200, cors);
}

/**
 * POST /api/help: a class student asks the teacher. Either help with an exercise ({ topic, level, question, answer,
 * note?, image? }) or, with { kind: 'talk' } and no text, "I want the teacher to talk with me" (trust spec TRUST-3
 * §3.5): stored with an empty question and note and help_meta.kind = 'talk', one open at a time, and never refused for
 * the number of open requests. A note that reads as distress is checked here again (the device's own check is never
 * trusted) and marks the request help_meta.care = 1, so the teacher sees "כדאי לבדוק מה שלום התלמיד/ה"; past the 10
 * open requests it still reaches the teacher, as the note of the newest open one (no new row, no page). The note is the
 * child's own message to their teacher; the safety log keeps only a count.
 */
/** Open help requests one student may have; a note that reads as distress past it joins the newest one (askHelp). */
const HELP_OPEN_MAX = 10;
/**
 * May the optional second reader (MODERATION, moderation.js) read this student's note to the teacher? Only when the
 * tutor is on for the student (the class's rule and the parents' consent, entitle.js studentAiOn) or the device is one
 * a parent linked to the family. Otherwise nothing the child writes goes to the AI company (TRUST-11): the word list
 * alone decides.
 */
async function noteMayBeRead(req, env, s) {
  if (studentAiOn(env, s)) return true;
  const fd = req.headers.get('X-Family-Device');
  return !!fd && !!(await familyDeviceFrom(env, fd));
}
async function askHelp(req, env, ctx, cors) {
  const s = await requireStudent(req, env);
  const b = await body(req, LIMIT.help);
  if (b.kind === 'talk') {
    const talking = await env.DB.prepare(`SELECT h.id FROM help_requests h JOIN help_meta m ON m.help_id = h.id
      WHERE h.student_id = ? AND h.done_at IS NULL AND m.kind = 'talk' LIMIT 1`).bind(s.id).first();
    if (talking) return json({ ok: true, again: true }, 200, cors);
    await env.DB.batch([
      env.DB.prepare('INSERT INTO help_requests (student_id, topic, level, question, answer, note, image, created_at) VALUES (?, \'\', NULL, \'\', \'\', \'\', NULL, ?)').bind(s.id, nowIso()),
      env.DB.prepare('INSERT INTO help_meta (help_id, kind, care) SELECT MAX(id), \'talk\', 0 FROM help_requests WHERE student_id = ?').bind(s.id),
      classSeenStmt(env, s.class_code),
    ]);
    return json({ ok: true }, 200, cors);
  }
  const note = String(b.note || '').slice(0, 300);
  let hit = detectDistress(note);
  // the optional second reader (COUNCIL2-9): a note the word list let through, read once; a flag marks it for the
  // teacher as a note that reads as distress does. Never for a student whose tutor is off (noteMayBeRead).
  if (!hit.flag && note.trim() && moderationOn(env) && await noteMayBeRead(req, env, s)) {
    const m = await moderate(env, { role: 'input', text: note, pool: 'care', ctx });
    if (m.flag) hit = { flag: true, category: m.category, source: 'model' };
  }
  if (hit.flag) recordSafety(env, { kind: 'distress', category: hit.category, surface: 'help_note', source: hit.source || 'regex' }, ctx, { net: eventNet(req, env) });
  // Optional notebook page: a JPEG data URL of the student's working, kept small.
  let image = typeof b.image === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.image) && b.image.length <= HELP_IMAGE_MAX ? b.image : null;
  // the teacher's alert (src/alerts.js) is not one of the child's requests
  const open = await env.DB.prepare('SELECT COUNT(*) AS n FROM help_requests WHERE student_id = ? AND done_at IS NULL AND topic <> ?').bind(s.id, ALERT_TOPIC).first();
  const full = !!open && open.n >= HELP_OPEN_MAX;
  if (full && !hit.flag) throw new HttpError(429, 'too_many_open');
  // The day's budgets (writes.js): the request and the kilobytes of its picture, for the student, the class and the
  // network. With the pictures used up the request is kept without its page ({ noImage: true }); with the requests used
  // up it is refused (429 too_many_help), except a note that reads as distress, which always reaches the teacher: with
  // no picture, as past the open-requests cap below.
  let overBudget = false;
  if (!full && !(await takeWrites(env, req, s, { help: 1, helpKb: image ? Math.ceil(image.length / 1024) : 0 }, { soft: true, ctx }))) {
    const hadImage = !!image; image = null;
    if (!hadImage || !(await takeWrites(env, req, s, { help: 1 }, { soft: true, ctx }))) {
      if (!hit.flag) {
        const until = resetsAt('day');
        throw new HttpError(429, 'too_many_help', undefined, { resetsAt: until }, { 'Retry-After': String(Math.max(60, Math.ceil((Date.parse(until) - Date.now()) / 1000))) });
      }
      overBudget = true;
    }
  }
  const noImage = typeof b.image === 'string' && b.image !== '' && !image;
  const done = (extra, res) => { if (res) ctx.waitUntil(meterDbSize(env, res)); return json({ ok: true, ...extra, ...(noImage && !extra.again ? { noImage: true } : {}) }, 200, cors); };
  if (full || (overBudget && open && open.n > 0)) {
    // A note that reads as distress always reaches the teacher, but past the cap (or the day's budget) it makes no new
    // request and keeps no page (the trust review: a loop of such notes filled the database): it becomes the note of
    // the student's newest open request, which is marked for the teacher.
    const newest = await env.DB.prepare('SELECT id FROM help_requests WHERE student_id = ? AND done_at IS NULL AND topic <> ? ORDER BY id DESC LIMIT 1').bind(s.id, ALERT_TOPIC).first();
    const res = await env.DB.batch([
      env.DB.prepare('UPDATE help_requests SET note = ? WHERE id = ?').bind(note, newest.id),
      env.DB.prepare('INSERT INTO help_meta (help_id, kind, care) VALUES (?, \'help\', 1) ON CONFLICT (help_id) DO UPDATE SET care = 1').bind(newest.id),
      classSeenStmt(env, s.class_code),
    ]);
    return done({ again: true }, res);
  }
  // The same exercise asked again while its request is still open: one request, with the newest note and page (a
  // talk request, with its empty question, is never one of them).
  const question = String(b.question || '').slice(0, 600);
  // the alert's topic is the server's own (src/alerts.js): a request a student sends never carries it
  const topic = String(b.topic || '').slice(0, 20).replace(new RegExp(`^${ALERT_TOPIC}$`), '');
  const same = await env.DB.prepare(`SELECT id FROM help_requests WHERE student_id = ? AND done_at IS NULL AND question = ? AND topic <> ?
    AND id NOT IN (SELECT help_id FROM help_meta WHERE kind = 'talk') LIMIT 1`).bind(s.id, question, ALERT_TOPIC).first();
  if (same) {
    const res = await env.DB.batch([
      env.DB.prepare('UPDATE help_requests SET note = CASE WHEN ? <> \'\' THEN ? ELSE note END, image = COALESCE(?, image), answer = ? WHERE id = ?')
        .bind(note, note, image, String(b.answer || '').slice(0, 100), same.id),
      // once a note read as distress, the request stays marked for the teacher
      ...(hit.flag ? [env.DB.prepare('INSERT INTO help_meta (help_id, kind, care) VALUES (?, \'help\', 1) ON CONFLICT (help_id) DO UPDATE SET care = 1').bind(same.id)] : []),
      classSeenStmt(env, s.class_code),
    ]);
    return done({ again: true }, res);
  }
  const res = await env.DB.batch([
    env.DB.prepare('INSERT INTO help_requests (student_id, topic, level, question, answer, note, image, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(s.id, topic, Number(b.level) || null, question, String(b.answer || '').slice(0, 100), note, image, nowIso()),
    ...(hit.flag ? [env.DB.prepare('INSERT INTO help_meta (help_id, kind, care) SELECT MAX(id), \'help\', 1 FROM help_requests WHERE student_id = ?').bind(s.id)] : []),
    classSeenStmt(env, s.class_code),
  ]);
  return done({}, res);
}

// ---------- teacher ----------
async function dashboard(req, env, cors) {
  const cls = await requireTeacher(req, env);
  const today = dayOf(); const weekStart = daysAgo(6);
  const q = (sql, ...args) => env.DB.prepare(sql).bind(...args).all().then((r) => r.results || []);
  const [students, todayRows, weekRows, levelRows, catRows, catStudents, help, lastRows, examRows, locked, aiOffRows, aiSettings, , assignments, classExams, threads, owner, lateRows, binding, goal, adult, pinRows] = await Promise.all([
    q('SELECT id, name, last_seen, created_at, pin_hash = \'\' AS pin_reset FROM students WHERE class_code = ? ORDER BY name', cls.code),
    q(`SELECT a.student_id, COUNT(*) AS n, SUM(a.ok) AS ok, SUM(a.first_try) AS first, SUM(a.secs) AS secs
       FROM attempts a JOIN students s ON s.id = a.student_id WHERE s.class_code = ? AND a.day = ? GROUP BY a.student_id`, cls.code, today),
    q(`SELECT a.student_id, COUNT(*) AS n, SUM(a.first_try) AS first, COUNT(DISTINCT a.day) AS days, SUM(a.secs) AS secs
       FROM attempts a JOIN students s ON s.id = a.student_id WHERE s.class_code = ? AND a.day >= ? GROUP BY a.student_id`, cls.code, weekStart),
    q('SELECT l.student_id, l.topic, l.level, l.max_level FROM levels l JOIN students s ON s.id = l.student_id WHERE s.class_code = ?', cls.code),
    // each repeated mistake on its stair (TEACHER-16): one id means different things on different stairs ('sign' is a
    // negative length on coord:3), so the row is the stair's, with the words the student saw there, and "מחר" gives
    // practice on that stair to the students who made it there (TEACHER-4 §5)
    q(`SELECT a.topic, a.level, a.cat, COUNT(*) AS n, COUNT(DISTINCT a.student_id) AS students
       FROM attempts a JOIN students s ON s.id = a.student_id
       WHERE s.class_code = ? AND a.day >= ? AND a.cat IS NOT NULL GROUP BY a.topic, a.level, a.cat
       ORDER BY students DESC, n DESC, a.topic, a.level, a.cat LIMIT 12`, cls.code, weekStart),
    q(`SELECT DISTINCT a.topic, a.level, a.cat, s.id, s.name FROM attempts a JOIN students s ON s.id = a.student_id
       WHERE s.class_code = ? AND a.day >= ? AND a.cat IS NOT NULL ORDER BY s.name, s.id`, cls.code, weekStart),
    // kind 'help' or 'talk' and care 0/1 (trust spec TRUST-3 §3.5): a request with no help_meta row is a plain 'help', care 0
    q(`SELECT h.id, h.topic, h.level, h.question, h.answer, h.note, h.image IS NOT NULL AS has_image, h.created_at, h.seen_at, h.done_at, s.name, s.id AS studentId,
       COALESCE(m.kind, 'help') AS kind, COALESCE(m.care, 0) AS care
       FROM help_requests h JOIN students s ON s.id = h.student_id LEFT JOIN help_meta m ON m.help_id = h.id
       WHERE s.class_code = ? AND (h.done_at IS NULL OR h.done_at >= ?) ORDER BY h.created_at DESC LIMIT 100`, cls.code, daysAgo(7)),
    q('SELECT a.student_id, MAX(a.at) AS last FROM attempts a JOIN students s ON s.id = a.student_id WHERE s.class_code = ? GROUP BY a.student_id', cls.code),
    q('SELECT e.id, e.student_id, e.title, e.correct, e.total, e.questions, e.weak, e.created_at, s.name FROM exams e JOIN students s ON s.id = e.student_id WHERE s.class_code = ? ORDER BY e.created_at DESC LIMIT 200', cls.code),
    joinLocked(env, cls.code),
    // the Ministry's AI rules for this class (trust spec TRUST-11 §3): the class's switch and each student's own
    q('SELECT so.student_id FROM student_ai_off so JOIN students s ON s.id = so.student_id WHERE s.class_code = ?', cls.code),
    classSettings(env, cls.code),
    classSeenStmt(env, cls.code).run(),
    // the open assignments with their counts (due in the last 7 days or later, soonest first), and the class exams done
    // in the app, shown with the other exams (TEACHER-4 §5)
    classAssignments(env, cls.code, { open: 7, limit: 10 }),
    q(`SELECT w.assignment_id, w.student_id, s.name, a.title, w.right_n, w.asked, w.questions, w.done_at
       FROM assignment_work w JOIN assignments a ON a.id = w.assignment_id JOIN students s ON s.id = w.student_id
       WHERE a.class_code = ? AND a.kind = 'exam' AND w.state = 'done' AND s.class_code = a.class_code
       ORDER BY w.done_at DESC LIMIT 200`, cls.code),
    // the replies on the help requests above (TEACHER-6): one query for all of them
    helpThreads(env, `SELECT h.id FROM help_requests h JOIN students s ON s.id = h.student_id
      WHERE s.class_code = ?1 AND (h.done_at IS NULL OR h.done_at >= ?2)`, [cls.code, daysAgo(7)]),
    // the daily help email: only the owner, signed in, sees (and changes) it
    cls.via === 'account' ? env.DB.prepare('SELECT help_digest FROM class_owners WHERE class_code = ? AND account_id = ?').bind(cls.code, cls.accountId).first() : null,
    // each student's work that is behind (TEACHER-8, the attention list): given to them, due before today and at most 30
    // days ago (the work a student still sees), and not finished
    q(`SELECT s.id AS student_id, COUNT(*) AS late FROM assignments a JOIN students s ON s.class_code = a.class_code
       LEFT JOIN assignment_work w ON w.assignment_id = a.id AND w.student_id = s.id
       WHERE a.class_code = ?1 AND a.due_on < ?2 AND a.due_on >= ?3 AND (w.state IS NULL OR w.state != 'done')
         AND (a.for_all = 1 OR EXISTS (SELECT 1 FROM assignment_targets t WHERE t.assignment_id = a.id AND t.student_id = s.id))
       GROUP BY s.id`, cls.code, today, daysAgo(30)),
    // a class bound to an email after it was opened, told to the devices that come with the key (teacherAccount.js)
    bindingView(env, cls),
    teacherGoal(env, cls.code),
    // is an adult behind this class (COUNCIL2-2): the AI card says what turning student AI on needs
    parentOkRequired(env) ? teacherIsAdult(env, cls) : true,
    // today's wrong PINs of each student, from every network (pin:<id>, joinClass): from PIN_FLAG the row says so
    q('SELECT s.id AS student_id, u.count FROM students s JOIN ai_usage u ON u.who = \'pin:\' || s.id AND u.day = ?2 WHERE s.class_code = ?1 AND u.count >= ?3', cls.code, today, PIN_FLAG),
  ]);
  const wrongPins = new Set(pinRows.map((r) => r.student_id));
  const aiOff = new Set(aiOffRows.map((r) => r.student_id));
  const by = (rows) => Object.fromEntries(rows.map((r) => [r.student_id, r]));
  const t = by(todayRows); const w = by(weekRows); const lastPractice = by(lastRows); const late = by(lateRows);
  const lv = {};
  for (const r of levelRows) (lv[r.student_id] ||= {})[r.topic] = { level: r.level, max: r.max_level };
  return json({
    class: { code: cls.code, name: cls.name, grade: cls.grade, teacherName: cls.teacher_name },
    today,
    joinLocked: locked,
    aiPolicy: aiPolicyView(env, cls, aiSettings, adult),
    // the class goal of the week: the class total only (goal.js)
    goal,
    students: students.map((s) => ({
      id: s.id, name: s.name, lastSeen: s.last_seen, lastPractice: lastPractice[s.id]?.last || null, pinReset: !!s.pin_reset,
      // many wrong personal codes today under this name (PIN_FLAG): the student may be waiting for the teacher's reset
      manyWrongPins: wrongPins.has(s.id),
      joinedOn: s.created_at ? dayOf(new Date(s.created_at)) : null, late: Number(late[s.id]?.late || 0), aiOff: aiOff.has(s.id),
      today: t[s.id] ? { n: t[s.id].n, ok: t[s.id].ok, first: t[s.id].first, minutes: Math.round((t[s.id].secs || 0) / 60) } : { n: 0, ok: 0, first: 0, minutes: 0 },
      week: w[s.id] ? { n: w[s.id].n, first: w[s.id].first, days: w[s.id].days, minutes: Math.round((w[s.id].secs || 0) / 60) } : { n: 0, first: 0, days: 0, minutes: 0 },
      levels: lv[s.id] || {},
    })),
    // the "מבחנים" tab (PRODUCT2-31): exams checked from a photo (source 'photo', their topics to strengthen from the
    // check) and the class exams solved in the app (source 'app', the topics from their own questions: shared/examWeak.js),
    // so a school class with the AI off still sees its exams
    exams: [
      ...examRows.map((e) => ({ id: e.id, studentId: e.student_id, name: e.name, title: e.title, correct: e.correct, total: e.total, weak: JSON.parse(e.weak || '[]'), questions: JSON.parse(e.questions || '[]'), at: e.created_at, source: 'photo' })),
      ...classExams.map((w) => {
        const questions = JSON.parse(w.questions || '[]');
        return {
          id: `a:${w.assignment_id}:${w.student_id}`, studentId: w.student_id, name: w.name, title: w.title, correct: w.right_n, total: w.asked,
          weak: examWeak(questions), questions, at: w.done_at, assignmentId: w.assignment_id, source: 'app',
        };
      }),
    ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).slice(0, 200),
    mistakes: catRows.map((r) => {
      const who = catStudents.filter((c) => c.topic === r.topic && c.level === r.level && c.cat === r.cat);
      return { topic: r.topic, level: Number(r.level), cat: r.cat, n: r.n, students: r.students, ids: who.map((c) => c.id), names: who.map((c) => c.name) };
    }),
    assignments,
    help: help.map((x) => ({ ...x, messages: threads[x.id]?.messages || [], unreadFromStudent: threads[x.id]?.unreadFromStudent || 0 })),
    helpDigest: owner ? !!owner.help_digest : null,
    ...binding,
  }, 200, cors);
}

async function updateHelp(id, req, env, cors) {
  const cls = await requireTeacher(req, env);
  const b = await body(req, LIMIT.small);
  const col = b.action === 'done' ? 'done_at' : b.action === 'seen' ? 'seen_at' : null;
  const sql = b.action === 'reopen'
    ? 'UPDATE help_requests SET done_at = NULL WHERE id = ? AND student_id IN (SELECT id FROM students WHERE class_code = ?)'
    : col ? `UPDATE help_requests SET ${col} = COALESCE(${col}, ?) WHERE id = ? AND student_id IN (SELECT id FROM students WHERE class_code = ?)` : null;
  if (!sql) throw new HttpError(400, 'bad_action');
  const args = b.action === 'reopen' ? [Number(id), cls.code] : [nowIso(), Number(id), cls.code];
  const res = await env.DB.prepare(sql).bind(...args).run();
  // the teacher looked at the request: the student's replies on it are read (TEACHER-6)
  if (res.meta?.changes) await markReadStmt(env, id, 'student').run();
  return json({ ok: true }, 200, cors);
}

async function helpImage(id, req, env, cors) {
  const cls = await requireTeacher(req, env);
  const row = await env.DB.prepare('SELECT h.image FROM help_requests h JOIN students s ON s.id = h.student_id WHERE h.id = ? AND s.class_code = ?')
    .bind(Number(id), cls.code).first();
  if (!row?.image) throw new HttpError(404, 'not_found');
  return json({ image: row.image }, 200, cors);
}

/**
 * POST /api/teacher/students/:id/reset-pin: every device of the student is signed out and the PIN is cleared. The answer
 * carries a one-time claim code (COUNCIL2-25), shown to the teacher once: { ok, claimCode, claimExpires }. The student's
 * next join under the name needs it (403 claim_code_needed without it, claim_code_bad when wrong, past its
 * RETENTION.claimCodeDays, used, or replaced by a newer reset) and sets the new PIN; only then is the kept restore code
 * given back (DURABLE-6). Only the code's salted hash is stored. Another class's student: { ok: true } and nothing changes.
 */
async function resetPin(id, req, env, cors) {
  const cls = await requireTeacher(req, env);
  const code = claimCode();
  const expires = new Date(Date.now() + RETENTION.claimCodeDays * 864e5).toISOString();
  const [r] = await env.DB.batch([
    env.DB.prepare('UPDATE students SET pin_hash = \'\', token_hash = ?, claim_hash = ?, claim_expires = ? WHERE id = ? AND class_code = ?')
      .bind(await sha256(randomToken()), await hashPin(code), expires, id, cls.code),
    env.DB.prepare('DELETE FROM student_tokens WHERE student_id = ? AND EXISTS (SELECT 1 FROM students WHERE id = ? AND class_code = ?)').bind(id, id, cls.code),
  ]);
  if (!r.meta?.changes) return json({ ok: true }, 200, cors);
  // A reset also clears every wrong-code count (each network's, hourly and daily, and the student's day), so the
  // student can claim at once.
  await env.DB.prepare(`DELETE FROM ai_usage WHERE ${pinKeysWhere}`).bind(id).run();
  return json({ ok: true, claimCode: code, claimExpires: expires }, 200, cors);
}

// ---------- router ----------
async function health(env) {
  const provider = currentProvider(env);
  return {
    // ai: the tutor answers (a key, and TUTOR_EVAL_PASS names this prompt: src/tutorGate.js); tutorEval: the second alone
    ok: true, ai: await tutorOpen(env), tutorEval: await evalPassed(env), model: env.CLAUDE_MODEL || null, freeModel: env.FREE_MODEL || LITE_MODEL,
    soloAI: String(env.ALLOW_SOLO_AI) !== 'false', paywall: paywallOn(env), email: emailReady(env), checkout: onlineCheckout(env),
    billing: provider?.id || 'none', mode: env.BILLING_MODE === 'test' ? 'test' : 'live',
    deviceMint: String(env.FREE_DEVICE_MINT || 'off') === 'turnstile' ? 'turnstile' : 'off', turnstileSiteKey: env.TURNSTILE_SITE_KEY || null,
    // whether the secrets that classes, sign-in and network counters need are set (never their values)
    netKeys: !!env.IP_HASH_SECRET, auth: !!env.AUTH_SECRET,
    // the staging Worker (wrangler.toml [env.staging]): the load test runs only against a Worker that says so
    staging: env.STAGING === 'true',
    // the encrypted backup: its switch, and whether the size limit is reached (never the meter's value)
    vault: vaultOn(env) ? 'on' : 'off', vaultFull: await vaultFull(env),
    // whether class and family copies of a restore code can be kept (VAULT_SECRET is set; never its value)
    escrow: !!env.VAULT_SECRET,
    // what `npm run owner -- doctor` reads from the live server (DURABLE-16): whether each of these is set, never a value
    resend: !!env.RESEND_API_KEY, webhookPath: !!env.WEBHOOK_PATH_SECRET,
    grow: !!(env.GROW_USER_ID && env.GROW_PAGE_CODE_ONCE && env.GROW_PAGE_CODE_RECURRING),
    edge: ['RL_AUTH', 'RL_AI', 'RL_WRITE'].every((name) => typeof env[name]?.limit === 'function'),
  };
}

async function route(req, env, ctx, cors) {
  const url = new URL(req.url);
  const p = url.pathname.replace(/\/+$/, '');
  const M = req.method;
  let m;
  if (M === 'GET' && p === '/api/health') return json(await health(env), 200, cors);
  // the Play Store app's Digital Asset Links (assetlinks.js): [] until the owner sets the package and its fingerprints
  if ((M === 'GET' || M === 'HEAD') && p === '/.well-known/assetlinks.json') return assetLinksResponse(env);
  // the parents' summary link's card (COUNCIL2-36, preview.js): the app's page with fixed Open Graph tags, no child data
  if ((M === 'GET' || M === 'HEAD') && p === '/r') return reportPreview(req, env);
  // the waitlist for the store apps (waitlist.js): one signup, the same answer whether or not the address was there. Its
  // edge limit runs inside the handler, so a plain form post it refuses still goes back to the page (#busy)
  if (M === 'POST' && p === '/api/waitlist') return joinWaitlist(req, env, cors);
  // the edge rate limit (DURABLE-16, edge.js) in front of sign-in, class lookup and join, new devices and the AI routes;
  // the D1 counters in each handler stay the source of truth
  await edgeGuard(M, p, req, env);
  // error reports from the app (DURABLE-9): counts per day, no per-user trail
  if (M === 'POST' && p === '/api/errors') return postErrors(req, env, cors);
  // the encrypted backup (DURABLE-5): ciphertext only, found by the SHA-256 of a token derived from the restore code
  if (M === 'POST' && p === '/api/vault') return putVault(req, env, cors);
  if (M === 'GET' && p === '/api/vault') return getVault(req, env, cors, { blob: true });
  if (M === 'GET' && p === '/api/vault/rev') return getVault(req, env, cors, { blob: false });
  if (M === 'POST' && p === '/api/vault/delete') return deleteVault(req, env, cors);
  // escrow (DURABLE-6): the code kept for a class student or a family device, sealed with VAULT_SECRET
  if (M === 'POST' && p === '/api/vault/escrow') return putEscrow(req, env, cors);
  if (M === 'POST' && p === '/api/vault/escrow/delete') return deleteEscrow(req, env, cors);
  // child side: AI
  if (M === 'GET' && p === '/api/ai/status') {
    const s = await aiStatus(req, env);
    return json(s.body, 200, cors, s.headers);
  }
  if (M === 'POST' && p === '/api/ai/report') return reportAnswer(req, env, ctx, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/ai\/(\w+)$/))) return handleAI(m[1], req, env, ctx, cors);
  if (M === 'POST' && p === '/api/devices') return mintDevice(req, env, cors);
  // the device's own "delete all" on the server (trust spec TRUST-6 §1): the student, the family device and the install
  if (M === 'POST' && p === '/api/me/forget') return forgetMe(req, env, ctx, cors);
  // reach counts (metrics.js): a name on the list adds 1 to its day; 204 always
  if (M === 'POST' && p === '/api/metrics') return postMetric(req, env, cors);
  // the launch email's removal link (waitlist.js): a page with one button, then the POST (also RFC 8058 one-click)
  if (M === 'GET' && p === '/api/waitlist/leave') return leaveGet(req, env);
  if (M === 'POST' && p === '/api/waitlist/leave') return leavePost(req, env);
  // the opt-in daily reminder (push.js): 404 while PUSH is off
  if (M === 'GET' && p === '/api/push/key') return pushKey(req, env, cors);
  if (M === 'POST' && p === '/api/push/subscribe') return pushSubscribe(req, env, cors);
  if (M === 'POST' && p === '/api/push/seen') return pushSeen(req, env, cors);
  if (M === 'POST' && p === '/api/push/off') return pushOff(req, env, cors);
  // parent and teacher accounts
  if (M === 'POST' && p === '/api/account/code') return startLogin(req, env, cors);
  if (M === 'POST' && p === '/api/account/verify') return verifyLogin(req, env, cors);
  if (M === 'POST' && p === '/api/account/signout') return signOut(req, env, cors);
  if (M === 'GET' && p === '/api/account') return accountOverview(req, env, cors);
  if (M === 'GET' && p === '/api/account/export') return accountExport(req, env, cors);
  if (M === 'POST' && p === '/api/account/delete') return deleteAccount(req, env, ctx, cors);
  // billing
  // aiReady: the tutor answers (src/tutorGate.js), so the parents' page says "soon" while it is closed
  if (M === 'GET' && p === '/api/billing/plans') return json({ ...plansView(env), aiReady: await tutorOpen(env) }, 200, cors);
  if (M === 'POST' && p === '/api/billing/checkout') return checkout(req, env, cors);
  if (M === 'GET' && (m = p.match(/^\/api\/billing\/orders\/([a-f0-9]{16})$/))) return orderStatus(m[1], req, env, cors);
  if (M === 'POST' && p === '/api/billing/cancel') return cancel(req, env, ctx, cors);
  if (M === 'POST' && p === '/api/billing/resume') return resume(req, env, cors);
  if (M === 'GET' && p === '/api/billing/portal') return portal(req, env, cors);
  if (M === 'GET' && (m = p.match(/^\/api\/billing\/payments\/([a-f0-9]{16})\/invoice$/))) return invoice(m[1], req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/billing\/webhook\/([a-z]{2,20})\/([A-Za-z0-9]{1,128})$/))) return webhook(m[1], m[2], req, env, ctx, cors);
  if (M === 'GET' && (m = p.match(/^\/api\/billing\/test-pay\/([a-f0-9]{16})$/))) return testPayPage(m[1], env);
  if (M === 'POST' && (m = p.match(/^\/api\/billing\/test-pay\/([a-f0-9]{16})$/))) return testPaySubmit(m[1], req, env, ctx);
  // family devices: the child's device starts a link and collects its token; the parent claims it (spec §3.3)
  if (M === 'POST' && p === '/api/family/link/start') return linkStart(req, env, cors);
  if (M === 'POST' && p === '/api/family/link/finish') return linkFinish(req, env, cors);
  if (M === 'POST' && p === '/api/family/link/claim') return linkClaim(req, env, ctx, cors);
  if (M === 'POST' && p === '/api/family/devices/this') return linkThisDevice(req, env, ctx, cors);
  if (M === 'POST' && p === '/api/family/devices/leave') return leaveFamily(req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/family\/devices\/([a-f0-9]{16})\/unlink$/))) return unlinkDevice(m[1], req, env, cors);
  // the parents' progress report (PARENTS-3): the child's device sends its days and holds its own switch (X-Family-Device);
  // the parent reads, holds their own switch per device and deletes a device's history (X-Account-Token)
  if (M === 'POST' && p === '/api/family/summary') return saveSummary(req, env, cors);
  if (M === 'POST' && p === '/api/family/summary/sharing') return childSharing(req, env, cors);
  if (M === 'GET' && p === '/api/family/summary') return familySummary(req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/family\/devices\/([a-f0-9]{16})\/sharing$/))) return parentSharing(m[1], req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/family\/devices\/([a-f0-9]{16})\/history\/delete$/))) return deleteHistory(m[1], req, env, cors);
  // "הסיכום עוזר לכם?" on /parents (PARENTS-5): one answer a week per account, counted per month with no account in it
  if (M === 'POST' && p === '/api/report/feedback') return reportFeedback(req, env, cors);
  // the Sunday email (PARENTS-7): the parent's switch, and the email's own unsubscribe link (a page, then one POST)
  if (M === 'POST' && p === '/api/account/report-email') return setReportEmail(req, env, cors);
  if (M === 'GET' && p === '/api/report/unsubscribe') return unsubscribeGet(req, env);
  if (M === 'POST' && p === '/api/report/unsubscribe') return unsubscribePost(req, env);
  // the progress kept for the family's devices (DURABLE-6): listed and deleted, never with the code
  if (M === 'GET' && p === '/api/family/vaults') return familyVaults(req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/family\/vaults\/([a-f0-9]{16})\/delete$/))) return deleteFamilyVault(m[1], req, env, cors);
  // classes and students
  if (M === 'POST' && p === '/api/classes') return createClass(req, env, cors);
  if (M === 'GET' && (m = p.match(/^\/api\/classes\/([A-Za-z0-9]{6})$/))) return classInfo(m[1], req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/classes\/([A-Za-z0-9]{6})\/join$/))) return joinClass(m[1], req, env, ctx, cors);
  if (M === 'POST' && p === '/api/progress') return saveProgress(req, env, ctx, cors);
  if (M === 'POST' && p === '/api/help') return askHelp(req, env, ctx, cors);
  // the student's side of a help request's thread (help.js)
  if (M === 'POST' && (m = p.match(/^\/api\/help\/(\d+)\/reply$/))) return studentReply(m[1], req, env, cors, ctx);
  if (M === 'POST' && (m = p.match(/^\/api\/help\/(\d+)\/read$/))) return readHelp(m[1], req, env, cors);
  if (M === 'POST' && p === '/api/exams') return saveExam(req, env, ctx, cors);
  // the teacher's assignments, as the student sees them (assignments.js)
  if (M === 'GET' && p === '/api/class/work') return classWork(req, env, cors);
  if (M === 'GET' && (m = p.match(/^\/api\/class\/work\/([a-f0-9]{16})\/exam$/))) return workExam(m[1], req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/class\/work\/([a-f0-9]{16})$/))) return postWork(m[1], req, env, cors, ctx);
  // a shared assignment link (COUNCIL2-35): public, with nothing about any student (assignments.js publicAssignment)
  if (M === 'GET' && (m = p.match(/^\/api\/work\/([a-f0-9]{16})$/))) return publicAssignment(m[1], req, env, cors);
  if (M === 'GET' && p === '/api/class/goal') return classGoal(req, env, cors);
  // teacher
  if (M === 'GET' && p === '/api/teacher/dashboard') return dashboard(req, env, cors);
  if (M === 'GET' && p === '/api/teacher/report') return classReport(req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/teacher\/help\/(\d+)$/))) return updateHelp(m[1], req, env, cors);
  if (M === 'GET' && (m = p.match(/^\/api\/teacher\/help\/(\d+)\/image$/))) return helpImage(m[1], req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/teacher\/help\/(\d+)\/reply$/))) return teacherReply(m[1], req, env, cors);
  if (M === 'POST' && p === '/api/teacher/class/digest') return setDigest(req, env, cors);
  if (M === 'GET' && (m = p.match(/^\/api\/teacher\/students\/([a-f0-9]{1,32})$/))) return studentDetail(m[1], req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/teacher\/students\/([a-f0-9]+)\/reset-pin$/))) return resetPin(m[1], req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/teacher\/students\/([a-f0-9]+)\/remove$/))) return removeStudent(m[1], req, env, cors);
  // student AI by the Ministry's rules (classai.js, TRUST-11)
  if (M === 'POST' && (m = p.match(/^\/api\/teacher\/students\/([a-f0-9]+)\/ai$/))) return setStudentAi(m[1], req, env, cors);
  if (M === 'POST' && p === '/api/teacher/class/ai') return setClassAi(req, env, cors);
  if (M === 'POST' && p === '/api/teacher/class/lock') return lockClass(req, env, cors);
  if (M === 'POST' && p === '/api/teacher/class/rename') return renameClass(req, env, cors);
  if (M === 'POST' && p === '/api/teacher/class/delete') return deleteClass(req, env, cors);
  if (M === 'GET' && p === '/api/teacher/assignments') return listAssignments(req, env, cors);
  if (M === 'POST' && p === '/api/teacher/assignments') return createAssignment(req, env, cors);
  if (M === 'GET' && (m = p.match(/^\/api\/teacher\/assignments\/([a-f0-9]{16})$/))) return getAssignment(m[1], req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/teacher\/assignments\/([a-f0-9]{16})$/))) return updateAssignment(m[1], req, env, cors);
  if (M === 'POST' && (m = p.match(/^\/api\/teacher\/assignments\/([a-f0-9]{16})\/delete$/))) return deleteAssignment(m[1], req, env, cors);
  if (M === 'POST' && p === '/api/teacher/class/goal') return setClassGoal(req, env, cors);
  if (M === 'GET' && p === '/api/teacher/licence') return licenceStatus(req, env, cors);
  if (M === 'POST' && p === '/api/teacher/licence/request') return licenceRequest(req, env, ctx, cors);
  if (M === 'POST' && p === '/api/teacher/licence/claim') return licenceClaim(req, env, cors);
  // the teacher's account: the classes follow the email (teacherAccount.js)
  if (M === 'GET' && p === '/api/teacher/classes') return myClasses(req, env, cors);
  if (M === 'POST' && p === '/api/teacher/class/owner') return bindClass(req, env, cors);
  if (M === 'POST' && p === '/api/teacher/class/rekey') return rekeyClass(req, env, ctx, cors);
  return json({ error: 'not_found' }, 404, cors);
}

export default {
  async fetch(req, env, ctx) {
    env = withBlankVars(env); // the empty vars the deploy sent as one (src/blankVars.js) read "" again
    const cors = corsHeaders(req, env);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    try {
      return await route(req, env, ctx, cors);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.code, message: e.message, ...(e.extra || {}) }, e.status, cors, e.headers || {});
      // never log the request URL: the webhook route carries a secret in its path
      console.error('unhandled', e?.message);
      // counted for the owner under the route's pattern (never the path itself); a failure to count is swallowed
      try { ctx?.waitUntil?.(recordServerError(env, e, new URL(req.url).pathname).catch(() => {})); } catch { /* nothing to count with */ }
      return json({ error: 'server_error' }, 500, cors);
    }
  },
  // two schedules (wrangler.toml): the reminders run alone in theirs, so their crypto never shares the billing jobs' CPU
  async scheduled(event, env, ctx) {
    env = withBlankVars(env);
    const now = new Date(event?.scheduledTime || Date.now());
    ctx.waitUntil(event?.cron === PUSH_CRON ? pushDue(env, now).catch((e) => console.error('push', e?.message)) : runCron(env, { now }));
  },
};
