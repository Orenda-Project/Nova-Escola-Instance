'use strict';
/**
 * The exam-checker conversation, driven through the orchestrator against an
 * in-memory session row.
 *
 *   B6  A new session starts in collecting_images, so the first prompt after
 *       /checkexam was "You have 0 images" + buttons, and "Process now" with no
 *       photos sent an empty list to OCR and came back as "trouble reading".
 *   B5  A multiple-choice answer chosen by number ("1" -> ech_ans_A on Matrix)
 *       was saved as `undefined`: the letter lives in the button id.
 *   B4  The question list labelled questions by position (Q1, Q2…) while the
 *       answer key files them by id; an empty text showed a raw type id.
 *   B9  The portal link went to /portal/exams/:id, a page the portal does not have.
 *       A message during grading started grading again (double results).
 */

jest.mock('pdfkit', () => ({}), { virtual: true });
jest.mock('../../bot/shared/config/supabase', () => ({ from: jest.fn() }));
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
jest.mock('../../bot/shared/config/branding', () => ({ portalUrl: () => 'https://portal.example.test' }));

const mockRow = {};
const clone = (v) => JSON.parse(JSON.stringify(v));
jest.mock('../../bot/shared/services/exam-checker/exam-session.service', () => ({
  getOrCreate: jest.fn(async () => clone(mockRow)),
  getById: jest.fn(async () => clone(mockRow)),
  updateStatus: jest.fn(async (id, status) => { mockRow.status = status; return clone(mockRow); }),
  update: jest.fn(async (id, patch) => { Object.assign(mockRow, clone(patch)); return clone(mockRow); }),
  addAnswer: jest.fn(async (id, questionId, answer) => {
    const scheme = mockRow.marking_scheme || { questions: [], totalMarks: 0 };
    scheme.questions = scheme.questions.filter((q) => q.id !== questionId);
    scheme.questions.push({ id: questionId, answer: answer.answer, marks: 1 });
    scheme.totalMarks = scheme.questions.length;
    mockRow.marking_scheme = scheme;
  }),
}));

const mockExtractBatch = jest.fn();
jest.mock('../../bot/shared/services/exam-checker/ocr.service', () => ({ extractBatch: (...a) => mockExtractBatch(...a) }));
const mockGradeBatch = jest.fn();
jest.mock('../../bot/shared/services/exam-checker/grading.service', () => ({ gradeBatch: (...a) => mockGradeBatch(...a) }));
jest.mock('../../bot/shared/services/exam-checker/annotation.service', () => ({ annotateBatch: jest.fn(async () => []) }));
jest.mock('../../bot/shared/services/exam-checker/delivery.service', () => ({ sendResults: jest.fn(async () => {}) }));

const { ExamCheckerOrchestrator, SESSION_STATES } = require('../../bot/shared/services/exam-checker/exam-checker.orchestrator');

const say = (msg) => ExamCheckerOrchestrator.process(msg, 'user-1', '15550001111');
const shown = (r) => [r.text, r.interactive?.body?.text].filter(Boolean).join('\n');
const SAVED_FORCED = process.env.FORCED_LANGUAGE;

const reset = (over) => {
  for (const k of Object.keys(mockRow)) delete mockRow[k];
  Object.assign(mockRow, { id: 'exam-1', user_id: 'user-1', original_images: [], ...over });
};

beforeEach(() => {
  jest.clearAllMocks();
  delete process.env.FORCED_LANGUAGE;
});
afterAll(() => {
  if (SAVED_FORCED === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = SAVED_FORCED;
});

describe('B6: a session with no photos yet asks for photos', () => {
  beforeEach(() => reset({ status: SESSION_STATES.COLLECTING_IMAGES }));

  it('the first prompt is "send photos", without the 0-images buttons', async () => {
    const r = await say({ type: 'text', text: '/checkexam' });
    expect(r.text).toMatch(/Send photos of student exams/);
    expect(r.interactive).toBeUndefined();
    expect(shown(r)).not.toMatch(/0 images/);
  });

  it('pt-BR: the first prompt is the Portuguese "envie fotos"', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const r = await say({ type: 'text', text: '/checkexam' });
    expect(r.text).toMatch(/Envie fotos das provas/);
    expect(r.interactive).toBeUndefined();
  });

  it('"Process now" with no photos asks for photos and never reads an empty list', async () => {
    const r = await say({ type: 'button', buttonId: 'ech_process_now' });
    expect(mockExtractBatch).not.toHaveBeenCalled();
    expect(r.text).toMatch(/Send photos of student exams/);
    expect(mockRow.status).toBe(SESSION_STATES.COLLECTING_IMAGES);
  });
});

describe('B5: a multiple-choice answer picked from the buttons', () => {
  beforeEach(() => reset({
    status: SESSION_STATES.COLLECTING_ANSWERS,
    detected_questions: [{ id: 'Q1', type: 'mcq', text: 'Pick one' }, { id: 'Q2', type: 'short_answer', text: '2+2' }],
    marking_scheme: null,
  }));

  it('is saved as its letter', async () => {
    await say({ type: 'button', buttonId: 'ech_ans_C' });
    expect(mockRow.marking_scheme.questions).toEqual([expect.objectContaining({ id: 'Q1', answer: 'C' })]);
  });

  it('a stale button from another step is not saved as an answer', async () => {
    const r = await say({ type: 'button', buttonId: 'ech_process_now' });
    expect(mockRow.marking_scheme).toBeNull();
    expect(shown(r)).toMatch(/Q1/);
  });
});

describe('B4: the question list', () => {
  it('labels each question with the id its answer is filed under', async () => {
    reset({
      status: SESSION_STATES.DETECTING_QUESTIONS,
      detected_questions: [{ id: 'Q2', type: 'short_answer', text: 'Capital?' }, { id: 'Q5', type: 'mcq', text: 'Pick' }],
    });
    const r = await say({ type: 'text', text: 'hi' });
    expect(r.interactive.body.text).toMatch(/^Q2: Capital\?$/m);
    expect(r.interactive.body.text).toMatch(/^Q5: Pick$/m);
  });

  it('pt-BR: an unread question shows a Portuguese label, never a raw type id', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    reset({
      status: SESSION_STATES.DETECTING_QUESTIONS,
      detected_questions: ['short_answer', 'essay', 'mcq', 'true_false', 'fill_blank', 'math', 'other']
        .map((type, i) => ({ id: `Q${i + 1}`, type, text: '' })),
    });
    const body = (await say({ type: 'text', text: 'oi' })).interactive.body.text;
    expect(body).not.toMatch(/short_answer|essay|mcq|true_false|fill_blank|\bmath\b|\bother\b/);
    for (const label of ['resposta curta', 'dissertativa', 'múltipla escolha', 'verdadeiro ou falso', 'completar lacunas', 'cálculo', '(enunciado não lido)']) {
      expect(body).toContain(label);
    }
  });
});

describe('B9 + grading: the end of the conversation', () => {
  it('the "done" message links to the portal dashboard, not a missing exam page', async () => {
    reset({
      status: SESSION_STATES.CONFIRMING_SCHEME,
      confirmed_students: [{ name: 'Ana', pageNumbers: [1] }],
      marking_scheme: { questions: [{ id: 'Q1', answer: '4', marks: 1 }], totalMarks: 1 },
    });
    mockGradeBatch.mockResolvedValue({ successful: [], failed: [], summary: {} });
    const r = await say({ type: 'button', buttonId: 'ech_start_grading' });
    expect(r.text).toContain('https://portal.example.test/portal/dashboard');
    expect(r.text).not.toContain('/portal/exams/');
  });

  it.each([SESSION_STATES.PROCESSING_OCR, SESSION_STATES.GRADING, SESSION_STATES.DELIVERING_RESULTS])(
    'a message while the session is %s does not start the work again', async (state) => {
      reset({ status: state, original_images: [{ url: 'file:///p1.jpg', pageNumber: 1 }] });
      const r = await say({ type: 'text', text: 'obrigado' });
      expect(mockGradeBatch).not.toHaveBeenCalled();
      expect(mockExtractBatch).not.toHaveBeenCalled();
      expect(r.text).toBeTruthy();
    }
  );
});
