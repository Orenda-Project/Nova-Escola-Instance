'use strict';
/**
 * Waiting for an uploaded lesson plan that is still being read.
 *
 * An uploaded plan is read by a job queued at the same moment as the analysis
 * (lesson-plan-processor.service), so the analysis can start before the plan's
 * text exists. While the upload is still being read, poll the session rather
 * than score "no plan": the pedagogy analysis and lesson-plan fidelity both use
 * what this returns. Bounded by LP_FIDELITY_PLAN_WAIT_SECONDS (default 90).
 */

const DEFAULT_PLAN_WAIT_SECONDS = 90;
const DEFAULT_POLL_MS = 3000;

/** Every coaching_sessions column the plan's reading fills in. */
const PLAN_COLUMNS = [
  'lesson_plan_text',
  'lesson_plan_excerpt',
  'lesson_plan_structured',
  'lesson_plan_link_method',
  'lesson_plan_extraction_status',
  'linked_lesson_plan_id',
].join(', ');

function log(message, detail) {
  try { require('../../utils/logger').logToFile(message, detail); } catch (_) { /* logging never fails a job */ }
}

function planWaitMs() {
  const n = Number(process.env.LP_FIDELITY_PLAN_WAIT_SECONDS);
  return (Number.isFinite(n) && n >= 0 ? n : DEFAULT_PLAN_WAIT_SECONDS) * 1000;
}

/**
 * @param {object} session coaching_sessions row
 * @returns {boolean} true while an uploaded plan is still being read
 */
function isPlanBeingRead(session) {
  return !!(session && session.id && !session.lesson_plan_text && session.lesson_plan_extraction_status === 'pending');
}

/**
 * Wait (bounded) for a plan still being read, then return the session with its
 * plan fields refreshed. A session with no plan in flight comes back unchanged
 * and at once. A failed read of the row only ends the wait early.
 *
 * @param {object} session coaching_sessions row
 * @param {{pollMs?: number}} [opts]
 * @returns {Promise<object>} a new session object (never the one passed in, when refreshed)
 */
async function waitForUploadedPlan(session, opts = {}) {
  if (!isPlanBeingRead(session)) return session;
  const supabase = require('../../config/supabase');
  const pollMs = opts.pollMs || DEFAULT_POLL_MS;
  const deadline = Date.now() + planWaitMs();
  let current = session;
  while (Date.now() < deadline) {
    const remaining = deadline - Date.now();
    await new Promise((resolve) => setTimeout(resolve, Math.min(pollMs, remaining)));
    let data = null;
    try {
      ({ data } = await supabase.from('coaching_sessions').select(PLAN_COLUMNS).eq('id', session.id).maybeSingle());
    } catch (err) {
      log('[lesson-plan] re-read failed while waiting for the plan', { sessionId: session.id, error: err.message });
    }
    if (!data) break;
    current = { ...current, ...data };
    if (current.lesson_plan_extraction_status !== 'pending') break;
  }
  log('[lesson-plan] waited for the uploaded plan', {
    sessionId: session.id,
    status: current.lesson_plan_extraction_status,
    found: !!(current.lesson_plan_text || current.lesson_plan_excerpt),
  });
  return current;
}

module.exports = { waitForUploadedPlan, isPlanBeingRead, planWaitMs };
