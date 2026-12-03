'use strict';
/**
 * On a pt-BR deployment the teacher never reads English from the exam checker:
 * not in the grading feedback, not on the marked page, not in an error.
 *
 *   - The grading prompt never named an output language, so expected answers
 *     and feedback came back in English; grading read session.language, a
 *     column exam_check_sessions does not have. Now the forced language (else
 *     the teacher's) is named, and grade / subject come from the page reading.
 *   - The marked page said "Checked by Rumi AI" in a system font (boxes on a
 *     host with none) and drew the stars as an emoji glyph (boxes too).
 *   - Results showed letter grades (A+…F); pt-BR shows a 0-10 nota.
 *   - The error message pasted the raw English error; the portal link 404'd.
 *   - The handler's own error replies and the "check exams" hints were English.
 */

const mockCreate = jest.fn();
jest.mock('../../bot/shared/services/llm-client', () => ({
  getClientForModel: () => ({ client: { chat: { completions: { create: mockCreate } } }, model: 'test/model' }),
  getProviderInfo: () => ({ provider: 'openai' }),
}));
jest.mock('../../bot/shared/config/supabase', () => ({ from: jest.fn() }));
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
jest.mock('../../bot/shared/config/branding', () => ({ portalUrl: () => 'https://portal.example.test', botName: 'Rumi' }));
jest.mock('pdfkit', () => ({}), { virtual: true });
jest.mock('../../bot/shared/services/whatsapp.service', () => ({
  sendMessage: jest.fn(async () => true),
  sendInteractiveMessage: jest.fn(async () => true),
  sendImageFromUrl: jest.fn(async () => true),
  startContinuousTypingIndicator: () => ({ stop: jest.fn() }),
}));
jest.mock('../../bot/shared/services/exam-checker/exam-session.service', () => ({
  getActive: jest.fn(async () => null),
  getOrCreate: jest.fn(async () => { throw new Error('connection refused by db-host'); }),
}));

const WhatsAppService = require('../../bot/shared/services/whatsapp.service');
const examVision = require('../../bot/shared/services/exam-checker/exam-vision.service');
const GradingService = require('../../bot/shared/services/exam-checker/grading.service');
const AnnotationService = require('../../bot/shared/services/exam-checker/annotation.service');
const DeliveryService = require('../../bot/shared/services/exam-checker/delivery.service');
const { PT_BR } = require('../../bot/shared/services/exam-checker/exam-checker.copy');
const { handleExamText } = require('../../bot/shared/handlers/exam-checker.handler');

const SAVED_FORCED = process.env.FORCED_LANGUAGE;
const forcePtBr = () => { process.env.FORCED_LANGUAGE = 'pt-BR'; };
const sentTexts = () => WhatsAppService.sendMessage.mock.calls.map((c) => String(c[1])).join('\n');
const gradeReply = { choices: [{ message: { content: JSON.stringify({ items: [] }) } }], usage: {} };

beforeEach(() => {
  jest.clearAllMocks();
  delete process.env.FORCED_LANGUAGE;
  mockCreate.mockResolvedValue(gradeReply);
});
afterAll(() => {
  if (SAVED_FORCED === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = SAVED_FORCED;
});

const userMessage = () => mockCreate.mock.calls[0][0].messages[1].content;

describe('the grading prompt names the output language', () => {
  it('pt-BR: asks for the expected answers and every feedback field in Brazilian Portuguese', async () => {
    await examVision.gradeAnswers([{ question_id: 'Q1', question_text: '2+2', answer_text_verbatim: '4' }], {}, { language: 'pt-BR' });
    expect(userMessage()).toMatch(/Portuguese \(Brazil\)/);
    expect(userMessage()).toMatch(/feedback_up, feedback_back, feedback_forward/);
    expect(userMessage()).toMatch(/expected_answer/);
  });

  it('no language (or English): the prompt is exactly what it always was', async () => {
    await examVision.gradeAnswers([{ question_id: 'Q1', question_text: '2+2', answer_text_verbatim: '4' }], {}, { grade: '4', subject: 'Math' });
    const plain = userMessage();
    mockCreate.mockClear();
    await examVision.gradeAnswers([{ question_id: 'Q1', question_text: '2+2', answer_text_verbatim: '4' }], {}, { grade: '4', subject: 'Math', language: 'en' });
    expect(userMessage()).toBe(plain);
    expect(plain).toMatch(/^Grade — grade 4, subject Math\.\nMarking scheme: \{\}\nQuestions \+ verbatim answers:/);
  });

  it('GradingService passes the forced language and the grade / subject read off the page', async () => {
    forcePtBr();
    const spy = jest.spyOn(examVision, 'gradeAnswers').mockResolvedValue({ items: [] });
    const session = {
      id: 's1',
      ocr_results: { pages: [{ pageNumber: 1, grade: '5º ano', subject: 'Matemática', questions: [{ number: '1', studentAnswer: '4' }] }] },
    };
    await GradingService.gradeStudent(session, { name: 'Ana', pageNumbers: [1] }, { questions: [{ id: 'Q1', answer: '4', marks: 1 }] });
    expect(spy).toHaveBeenCalledWith(expect.any(Array), expect.any(Object),
      expect.objectContaining({ language: 'pt-BR', grade: '5º ano', subject: 'Matemática' }));
    spy.mockRestore();
  });
});

describe('the marked page', () => {
  const fakeCtx = () => {
    const calls = [];
    let font = '';
    return {
      calls,
      fillRect: () => {}, beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, closePath: () => {}, fill: () => {}, stroke: () => {},
      fillText: (text) => calls.push({ text, font }),
      set font(f) { font = f; }, get font() { return font; },
    };
  };

  it('pt-BR: the footer says "Corrigido com a Rumi" in the bundled Lexend font', () => {
    forcePtBr();
    const ctx = fakeCtx();
    AnnotationService._drawBottomBranding(ctx, 800, 1000);
    expect(ctx.calls).toEqual([{ text: 'Corrigido com a Rumi', font: expect.stringMatching(/Lexend/) }]);
  });

  it('English: the footer text is unchanged, in Lexend rather than a system font', () => {
    const ctx = fakeCtx();
    AnnotationService._drawBottomBranding(ctx, 800, 1000);
    expect(ctx.calls).toEqual([{ text: 'Checked by Rumi AI', font: expect.stringMatching(/Lexend/) }]);
  });

  it('stars are drawn as shapes, not as an emoji glyph no font on the host has', () => {
    const ctx = fakeCtx();
    AnnotationService._drawStars(ctx, 3, 600, 170);
    expect(ctx.calls.filter((c) => /⭐/.test(c.text))).toEqual([]);
  });
});

describe('results and errors', () => {
  const result = {
    student: { name: 'Ana' }, marksAwarded: 3, totalMarks: 4, percentage: 75, grade: 'B',
    questionResults: [{ questionId: 'Q1', marksAwarded: 1, maxMarks: 1 }],
  };

  it('pt-BR: the grade card shows a 0-10 nota, not a letter grade', async () => {
    forcePtBr();
    jest.spyOn(DeliveryService, '_delay').mockResolvedValue();
    await DeliveryService._sendGradeCards('5511900000000', [result]);
    expect(sentTexts()).toContain('Nota: 7,5');
    expect(sentTexts()).not.toMatch(/Nota: B\b/);
  });

  it('pt-BR: the summary does not list letter grades', async () => {
    forcePtBr();
    await DeliveryService._sendSummaryMessage('5511900000000', {}, {
      successful: [result], failed: [],
      summary: { averagePercentage: 75, highestScore: 75, lowestScore: 75, gradeDistribution: { B: 1, 'N/A': 1 } },
    });
    expect(sentTexts()).not.toMatch(/^(B|N\/A): /m);
  });

  it('pt-BR: the error notice does not paste the raw (English) error', async () => {
    forcePtBr();
    await DeliveryService.sendErrorNotification('5511900000000', 's1', 'TypeError: Cannot read properties of undefined');
    expect(sentTexts()).not.toMatch(/TypeError|Cannot read/);
  });

  it('the portal link goes to the dashboard, a page the portal has', async () => {
    await DeliveryService._sendPortalLink('5511900000000', { id: 's1' });
    expect(sentTexts()).toContain('https://portal.example.test/portal/dashboard');
    expect(sentTexts()).not.toContain('/portal/exams/');
  });

  it("pt-BR: the handler's own error reply is Portuguese", async () => {
    forcePtBr();
    await handleExamText({ id: 'm1', text: { body: '/checkexam' } }, '5511900000000', { id: 'u1' });
    expect(sentTexts()).toMatch(/Desculpe/);
    expect(sentTexts()).not.toMatch(/Sorry|check exams|connection refused/);
  });

  it('no Portuguese copy tells the teacher to type "check exams" or /cancel', () => {
    for (const [key, entry] of Object.entries(PT_BR)) {
      const text = typeof entry === 'function' ? entry(2, 'x', 3) : entry;
      expect({ key, text, english: /check exams|\/cancel/.test(text) }).toEqual({ key, text, english: false });
    }
    expect(PT_BR.cancelled).toMatch(/Correção de provas" no menu ou envie "checkexam"/);
  });
});
