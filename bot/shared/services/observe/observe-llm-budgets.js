'use strict';
/**
 * Output budgets (max_completion_tokens) for Observe's LLM calls.
 *
 * These calls run on a reasoning model (gpt5-mini.service completeJson), whose
 * hidden reasoning counts against the same budget as the answer. A guide
 * written in a longer language (Portuguese, Kiswahili) ran out at 4000 and was
 * replaced by the generic fallback. The budgets leave room for the reasoning
 * plus the longest answer; a call costs a few cents at most.
 */
module.exports = Object.freeze({
  DEBRIEF_GUIDE: 12000,
  COACH_FEEDBACK: 12000,
  COACH_FEEDBACK_REPAIR: 12000,
  TEACHER_NOTES: 8000,
});
