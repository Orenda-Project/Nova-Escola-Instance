'use strict';
/**
 * Every line the photo -> lesson plan pipeline sends while it works (wait,
 * failures, the caption on the PDF) comes from one copy table, with
 * Portuguese; English and Urdu are unchanged.
 */
const fs = require('fs');
const path = require('path');
const { picLpCopy } = require('../../bot/shared/services/pic-to-lp/pic-lp-copy');
const { looksEnglish } = require('../../bot/shared/services/messaging/outbound-language-guard');

describe('pic-LP copy', () => {
  test('pt-BR: every line is Portuguese', () => {
    const c = picLpCopy('pt-BR');
    for (const text of [c.detailedWait, c.failed, c.ready, c.deliveryFailed('https://x.example/p.pdf'), c.crashed, c.enqueueFailed]) {
      expect(looksEnglish(text)).toBe(false);
      expect(text).toMatch(/[à-ú]|plano|aula/i);
    }
  });

  test('English and Urdu keep their existing lines', () => {
    expect(picLpCopy('en').ready).toBe('📄 Your lesson plan is ready.');
    expect(picLpCopy('ur').ready).toBe('📄 آپ کا لیسن پلان تیار ہے۔');
    expect(picLpCopy('xx').failed).toBe(picLpCopy('en').failed);
  });

  test.each([
    'bot/shared/services/pic-to-lp/lp-handoff.service.js',
    'bot/shared/services/pic-to-lp/kieai-handoff.service.js',
  ])('%s sends its lines from the table, and names files with the shared helper', (file) => {
    const src = fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');
    expect(src).not.toMatch(/Sorry, I had trouble/);
    expect(src).toMatch(/picLpCopy\(/);
  });

  test('both generators name the PDF with picLessonPlanFilename', () => {
    for (const file of ['bot/shared/services/pic-to-lp/lp-handoff.service.js', 'bot/workers/pic-lp-kieai.worker.js']) {
      const src = fs.readFileSync(path.resolve(__dirname, '../..', file), 'utf8');
      expect(src).toMatch(/picLessonPlanFilename\(/);
      expect(src).not.toMatch(/_LessonPlan\.pdf/);
    }
  });
});
