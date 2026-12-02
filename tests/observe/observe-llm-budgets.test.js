'use strict';
/**
 * Observe's LLM calls run on a reasoning model whose hidden reasoning shares
 * the output budget. At 4000 tokens a Portuguese debrief guide was cut off and
 * the coach got the generic fallback instead. The budgets live in one place,
 * stay large enough, and every Observe call uses them.
 */
const fs = require('fs');
const path = require('path');

const BUDGETS = require('../../bot/shared/services/observe/observe-llm-budgets');
const ROOT = path.resolve(__dirname, '../..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

describe('observe LLM budgets', () => {
  test('leave room for reasoning plus a long-language answer', () => {
    expect(BUDGETS.DEBRIEF_GUIDE).toBeGreaterThanOrEqual(12000);
    expect(BUDGETS.COACH_FEEDBACK).toBeGreaterThanOrEqual(12000);
    expect(BUDGETS.COACH_FEEDBACK_REPAIR).toBeGreaterThanOrEqual(12000);
    expect(BUDGETS.TEACHER_NOTES).toBeGreaterThanOrEqual(8000);
  });

  test('every Observe completeJson call takes its budget from the shared module', () => {
    for (const file of [
      'bot/shared/services/observe/observe-debrief.service.js',
      'bot/shared/services/observe/observe-send.service.js',
    ]) {
      const src = read(file);
      expect(src).not.toMatch(/maxTokens:\s*\d/);
      expect(src).toMatch(/require\('\.\/observe-llm-budgets'\)/);
    }
  });
});
