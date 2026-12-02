'use strict';
/**
 * When transcription, analysis or the report fails, the teacher is told. The
 * message was a fixed Urdu + English pair (re-sent on every retry); the
 * outbound guard would at best translate the English half and leave the Urdu.
 * On a pt-BR deployment it is one Portuguese line; elsewhere it is unchanged.
 */
const fs = require('fs');
const path = require('path');
const { getCoachingMessage } = require('../../bot/shared/config/coaching-messages');

const KEYS = ['error_transcriptionTimeout', 'error_transcriptionNetwork', 'error_transcription', 'error_analysis', 'error_report'];
const URDU = /[؀-ۿ]/;

test.each(KEYS)('%s: Portuguese for pt-BR, the bilingual line elsewhere', (key) => {
  expect(getCoachingMessage(key, 'pt-BR')).toMatch(/^Desculpe/);
  expect(getCoachingMessage(key, 'pt-BR')).not.toMatch(URDU);
  expect(getCoachingMessage(key, 'en')).toMatch(URDU);
});

test.each([
  ['transcription-processor.service.js', /معذرت/],
  ['analysis-processor.service.js', /معذرت/],
  ['report-generator.service.js', /معذرت/],
])('%s sends its failure lines from the catalog', (file, rx) => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../bot/shared/services/coaching', file), 'utf8');
  expect(src).not.toMatch(rx);
});
