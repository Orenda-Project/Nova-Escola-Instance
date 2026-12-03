'use strict';
/**
 * Reading a class set: who each page belongs to, and which question each
 * answer answers.
 *
 *   B3  A page with no readable name belonged to nobody, so a class set
 *       photographed without names graded 0 students after the teacher typed
 *       the whole key. Unnamed pages get "Estudante 1", "Estudante 2"… (pt-BR)
 *       or "Student 1"… ; a page that carries on the previous page's
 *       numbering (Q6-Q10 after Q1-Q5) is the same student's next page.
 *       "Nome:" is read as a name field, and the Portuguese name / class /
 *       date header is not graded as a question.
 *   B4  Question ids came from one counter across every page, so with two
 *       students the second student's Q1 became "Q4", and grading (which
 *       matches the scheme id "Q4" to a page's question number "4") filed
 *       answers under the wrong questions. Ids are now Q<number>.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
jest.mock('../../bot/shared/config/supabase', () => ({ from: jest.fn() }));
jest.mock('../../bot/shared/services/llm-client', () => ({ getClientForModel: jest.fn(), getProviderInfo: () => ({}) }));

const QuestionDetectorService = require('../../bot/shared/services/exam-checker/question-detector.service');
const GradingService = require('../../bot/shared/services/exam-checker/grading.service');
const OCRService = require('../../bot/shared/services/exam-checker/ocr.service');
const examVision = require('../../bot/shared/services/exam-checker/exam-vision.service');

const SAVED_FORCED = process.env.FORCED_LANGUAGE;
beforeEach(() => { delete process.env.FORCED_LANGUAGE; });
afterAll(() => {
  if (SAVED_FORCED === undefined) delete process.env.FORCED_LANGUAGE; else process.env.FORCED_LANGUAGE = SAVED_FORCED;
});

const page = (pageNumber, studentName, answers, start = 1) => ({
  pageNumber,
  success: true,
  studentName,
  questions: answers.map((a, i) => ({ number: String(start + i), questionText: `Question ${start + i}`, studentAnswer: a })),
  rawText: '',
});

describe('B4: two students, one set of questions', () => {
  const pages = [page(1, 'Ana', ['a1', 'a2', 'a3']), page(2, 'Bruno', ['b1', 'b2', 'b3'])];

  it('detects Q1-Q3 once, with ids built from the question number', async () => {
    const { questions } = await QuestionDetectorService.analyze({ pages });
    expect(questions.map((q) => q.id)).toEqual(['Q1', 'Q2', 'Q3']);
  });

  it("grading finds each student's own answer to each question", async () => {
    const { students, questions } = await QuestionDetectorService.analyze({ pages });
    const session = { ocr_results: { pages } };
    const bruno = students.find((s) => s.name === 'Bruno');
    const ana = students.find((s) => s.name === 'Ana');
    expect(questions.map((q) => GradingService._findStudentAnswerAndBox(session, bruno, q.id).answer)).toEqual(['b1', 'b2', 'b3']);
    expect(questions.map((q) => GradingService._findStudentAnswerAndBox(session, ana, q.id).answer)).toEqual(['a1', 'a2', 'a3']);
  });

  it('a question number written "Q.2" or "2)" is the same question 2', async () => {
    const odd = [
      { pageNumber: 1, success: true, studentName: 'Ana', questions: [{ number: 'Q.2', questionText: 'x', studentAnswer: 'a' }] },
      { pageNumber: 2, success: true, studentName: 'Bruno', questions: [{ number: '2)', questionText: 'x', studentAnswer: 'b' }] },
    ];
    const { questions } = await QuestionDetectorService.analyze({ pages: odd });
    expect(questions.map((q) => q.id)).toEqual(['Q2']);
  });
});

describe('B3: pages with no readable name', () => {
  it('each unnamed answer sheet becomes its own student', async () => {
    const pages = [page(1, null, ['a1', 'a2']), page(2, null, ['b1', 'b2'])];
    const { students } = await QuestionDetectorService.analyze({ pages });
    expect(students.map((s) => [s.name, s.pageNumbers])).toEqual([['Student 1', [1]], ['Student 2', [2]]]);
  });

  it('pt-BR: they are called "Estudante 1", "Estudante 2"', async () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const pages = [page(1, null, ['a1']), page(2, null, ['b1'])];
    const { students } = await QuestionDetectorService.analyze({ pages });
    expect(students.map((s) => s.name)).toEqual(['Estudante 1', 'Estudante 2']);
  });

  it("an unnamed page that carries on the previous page's numbering is that student's next page", async () => {
    const pages = [page(1, 'Ana', ['a1', 'a2']), page(2, null, ['a3', 'a4'], 3), page(3, null, ['b1', 'b2'])];
    const { students } = await QuestionDetectorService.analyze({ pages });
    expect(students.map((s) => [s.name, s.pageNumbers])).toEqual([['Ana', [1, 2]], ['Student 1', [3]]]);
  });

  it('"Nome:" in the page text is read as the name', () => {
    expect(QuestionDetectorService._extractStudentFromText('Nome: Ana Júlia Souza\nTurma: 5A').name).toBe('Ana Júlia Souza');
  });
});

describe('the Portuguese header is not a question', () => {
  it.each([
    'Nome / Turma / Data',
    'Nome:',
    'Escola',
    'Série',
    'Data',
  ])('"%s" is a header item', (text) => {
    expect(OCRService._isHeaderItem({ question_id: '1', question_text: text })).toBe(true);
  });

  it('a real question is not', () => {
    expect(OCRService._isHeaderItem({ question_id: '1', question_text: 'Qual é a data da independência do Brasil?' })).toBe(false);
  });

  it('the name written in a header item is used when page_meta has none', async () => {
    jest.spyOn(examVision, 'readPageWithEscalation').mockResolvedValue({
      page_meta: {},
      items: [
        { question_id: 'header', question_text: 'Nome', answer_text_verbatim: 'Carla Dias' },
        { question_id: '1', question_text: '2+2', answer_text_verbatim: '4' },
      ],
      _model: 'test/model',
    });
    const result = await OCRService.extractSingle('https://files.example.test/p.jpg');
    expect(result.studentName).toBe('Carla Dias');
    expect(result.questions.map((q) => q.number)).toEqual(['1']);
  });
});
