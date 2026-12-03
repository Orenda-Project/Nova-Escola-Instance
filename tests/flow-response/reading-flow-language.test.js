'use strict';
/**
 * The reading-assessment submission's language: the "index_Label" value is
 * split on "_" and the label decides the language. "2_Portuguese" (what the
 * pt-BR text flow submits) starts a Portuguese assessment; English and Urdu are
 * unchanged. A failure on a pt-BR deployment is reported in Portuguese.
 */

jest.mock('../../bot/shared/config/supabase', () => ({}));
jest.mock('../../bot/shared/services/whatsapp.service', () => ({ sendMessage: jest.fn() }));
jest.mock('../../bot/shared/handlers/attendance-flow.handler', () => ({}));
jest.mock('../../bot/shared/services/attendance-delivery.service', () => ({}));
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
jest.mock('../../bot/shared/routes/reading-assessment-endpoint', () => ({
  startAssessment: jest.fn(async () => ({ assessmentId: 'a-1' })),
}));

const { startAssessment } = require('../../bot/shared/routes/reading-assessment-endpoint');
const WhatsAppService = require('../../bot/shared/services/whatsapp.service');
const { handleReadingAssessmentFlow } = require('../../bot/shared/handlers/flow-response.handler');

const submission = (fields) => ({
  interactive: { type: 'nfm_reply', nfm_reply: { response_json: JSON.stringify({ flow_token: 'u:reading:p', ...fields }) } },
});

const BASE = { Student_Full_Name: 'Ana Souza', Assessment_Mode: '1_Manual', Select_the_reading_level: '2_Sentences', Scope_of_Assessment_: '0_Fluency_Only' };

afterEach(() => {
  jest.clearAllMocks();
  delete process.env.FORCED_LANGUAGE;
});

describe('reading Flow submission language', () => {
  test.each([
    ['0_English', 'en'],
    ['1_Urdu', 'ur'],
    ['2_Portuguese', 'pt-BR'],
  ])('%s starts an assessment in %s', async (value, code) => {
    await expect(handleReadingAssessmentFlow(submission({ ...BASE, Language: value }), 'p', 'u')).resolves.toBe(true);
    expect(startAssessment).toHaveBeenCalledWith('u', 'p', expect.objectContaining({ language: code, studentName: 'Ana Souza' }));
  });

  test('a pt-BR deployment reports a failure in Portuguese, naming the bare command word', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    startAssessment.mockRejectedValueOnce(new Error('db down'));
    await expect(handleReadingAssessmentFlow(submission({ ...BASE, Language: '2_Portuguese' }), 'p', 'u')).resolves.toBe(false);
    const [, text] = WhatsAppService.sendMessage.mock.calls[0];
    expect(text).toMatch(/avaliação de leitura/i);
    expect(text).not.toMatch(/Sorry|something went wrong/);
  });

  test('English failure copy is unchanged', async () => {
    startAssessment.mockRejectedValueOnce(new Error('db down'));
    await handleReadingAssessmentFlow(submission({ ...BASE, Language: '0_English' }), 'p', 'u');
    expect(WhatsAppService.sendMessage.mock.calls[0][1])
      .toBe('Sorry, something went wrong setting up the reading assessment. Please try typing "/reading test" again.');
  });
});
