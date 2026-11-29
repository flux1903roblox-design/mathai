// @ts-check
// The tutor's evaluation gate (council round 4, fix 7). The AI tutor answers only while the var TUTOR_EVAL_PASS is the
// sha256 (hex) of the tutor's stable system prompt, shared/pedagogy.js stableSystem(): the block every tutor request
// starts with (the safety rules, the tutor, the pedagogy, the stair map, the topic ways). A passing real run of the
// evaluation prints that hash (eval/run.mjs), and the owner sets it (eval/README.md). A change to the prompt changes the
// hash, so the tutor closes again until the evaluation passes on the new prompt: no prompt goes live untested.
//
// Closed, every tutor route answers 503 tutor_soon with SOON_TEXT, GET /api/health says ai: false (tutorEval: false) and
// GET /api/ai/status aiReady: false, so the app shows the calm "בקרוב" state; nothing reaches Claude and nothing is
// counted. A message that reads as distress still gets the fixed reply (the care request starts with the same safety
// block, which is part of this prompt). The hash is not a secret: anyone with the code can compute it. It records that
// this exact prompt passed the evaluation, as the published run in qa-evidence/tutor-eval says.
import { stableSystem } from '../../shared/pedagogy.js';
import { sha256, HttpError } from './util.js';

/** What a student reads when the tutor is closed (the app shows its own words for tutor_soon; an older app shows this). */
export const SOON_TEXT = 'העוזר החכם יגיע בקרוב. בינתיים השיעורים, ההסברים של מדי והתרגול פתוחים כמו תמיד.';

/** @type {Promise<string> | null} */
let shipped = null;
/**
 * sha256 (hex) of a prompt: by default the stable block this Worker sends (worked out once).
 * @param {string} [prompt]
 */
export function promptHash(prompt) {
  if (prompt !== undefined) return sha256(prompt);
  shipped ||= sha256(stableSystem());
  return shipped;
}

/**
 * Does TUTOR_EVAL_PASS name this prompt (by default the one this Worker sends)? Case and spaces aside, it must be the
 * 64-character hash itself: nothing else opens the tutor.
 * @param {{ TUTOR_EVAL_PASS?: string }} env
 * @param {string} [prompt]
 */
export async function evalPassed(env, prompt) {
  const v = String(env.TUTOR_EVAL_PASS ?? '').trim().toLowerCase();
  return /^[0-9a-f]{64}$/.test(v) && v === await promptHash(prompt);
}

/**
 * The tutor is open: a Claude key, and an evaluation that passed on this prompt.
 * @param {{ ANTHROPIC_API_KEY?: string, TUTOR_EVAL_PASS?: string }} env
 */
export const tutorOpen = async (env) => !!env.ANTHROPIC_API_KEY && await evalPassed(env);

/** The refusal while the tutor is closed. */
export const tutorSoon = () => new HttpError(503, 'tutor_soon', SOON_TEXT);
