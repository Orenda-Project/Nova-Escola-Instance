/**
 * Brazilian Portuguese ('pt-BR') in the quiz services and the other
 * teacher-facing leftovers that used to fall back to English
 * (exam-checker feedback, student-video feedback, pic-to-LP, workers).
 *
 * For each pure/accessible piece: pt-BR yields Portuguese, keeps placeholders,
 * emoji and command words, respects WhatsApp length caps — and en/ur output is
 * byte-for-byte what it was before pt-BR was added.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
jest.mock('../../bot/shared/config/supabase', () => ({ from: jest.fn() }));
jest.mock('../../bot/shared/services/cache/railway-redis.service', () => ({
  get: jest.fn().mockResolvedValue(null),
  set: jest.fn().mockResolvedValue(true),
  del: jest.fn().mockResolvedValue(true),
  delete: jest.fn().mockResolvedValue(true),
  setexWithCeiling: jest.fn().mockResolvedValue(true),
  redis: { get: jest.fn().mockResolvedValue(null), del: jest.fn().mockResolvedValue(1) },
}));
jest.mock('../../bot/shared/services/whatsapp.service', () => ({
  sendMessage: jest.fn().mockResolvedValue(true),
  sendInteractiveButtons: jest.fn().mockResolvedValue(true),
  sendInteractiveMessage: jest.fn().mockResolvedValue(true),
  sendFlow: jest.fn().mockResolvedValue(true),
  sendTemplate: jest.fn().mockResolvedValue(true),
  sendDocument: jest.fn().mockResolvedValue(true),
}));
jest.mock('../../bot/shared/services/queue', () => ({ queueJob: jest.fn() }));
jest.mock('../../bot/shared/services/openai.service', () => ({
  createChatCompletion: jest.fn().mockResolvedValue({ choices: [{ message: { content: 'frações' } }] }),
}));
jest.mock('../../bot/shared/utils/language-cache', () => ({ getUserLanguage: jest.fn() }));
jest.mock('../../bot/shared/services/pic-to-lp/pic-lp-session.service', () => ({
  updateStatus: jest.fn(), getById: jest.fn(), appendPage: jest.fn(),
}));

const BUTTON_MAX = 20;
const ROW_TITLE_MAX = 24;
const ROW_DESC_MAX = 72;
const len = (s) => [...String(s)].length;

const WhatsAppService = require('../../bot/shared/services/whatsapp.service');

afterEach(() => {
  jest.clearAllMocks();
  delete process.env.FORCED_LANGUAGE;
});

// ─── quiz-intent-router ─────────────────────────────────────────────────────
describe('quiz-intent-router — pt-BR', () => {
  const Router = require('../../bot/shared/services/quiz/quiz-intent-router.service');

  it('every COPY entry has a Portuguese variant that differs from English', () => {
    for (const [key, entry] of Object.entries(Router._COPY)) {
      expect({ key, hasPt: typeof entry['pt-BR'] }).toEqual({ key, hasPt: 'function' });
      expect({ key, same: entry['pt-BR']('X') === entry.en('X') }).toEqual({ key, same: false });
    }
  });

  it('keeps the topic interpolation and /quiz command word', () => {
    expect(Router._copy('confirm', 'pt-BR')('frações')).toBe(
      'Quer um quiz sobre "frações"? Posso enviar para a sua turma ou mostrar uma prévia aqui na conversa.');
    expect(Router._copy('confirm', 'pt-BR')(null)).not.toMatch(/null|undefined/);
    expect(Router._copy('preview_failed', 'pt-BR')()).toContain('/quiz');
  });

  it('button titles fit the 20-code-point cap', () => {
    for (const key of ['btn_send_to_class', 'btn_show_in_chat', 'quiz_flow_button', 'add_class_button', 'edit_class_button']) {
      expect({ key, n: len(Router._copy(key, 'pt-BR')()) <= BUTTON_MAX }).toEqual({ key, n: true });
    }
  });

  it('en and ur are unchanged; unknown languages still fall back to English', () => {
    expect(Router._copy('confirm', 'en')('x')).toBe('Want a quiz on "x"? I can send it to your class, or show a preview here in chat.');
    expect(Router._copy('btn_send_to_class', 'ur')()).toBe('کلاس کو بھیجیں');
    expect(Router._copy('btn_show_in_chat', 'en')()).toBe('Show in chat');
    expect(Router._copy('preview_failed', 'en')()).toBe('Sorry, the preview quiz failed to generate. Try again or type /quiz.');
    expect(Router._copy('add_class_header', 'ur')()).toBe('📋 Add New Class');
    expect(Router._copy('confirm', 'sw')('x')).toBe(Router._copy('confirm', 'en')('x'));
  });

  it('promptQuizConfirmation sends Portuguese body and buttons for pt-BR', async () => {
    await Router.promptQuizConfirmation({ id: 'u1' }, 'slack:U1', 'quiz sobre frações', 'pt-BR');
    const call = WhatsAppService.sendInteractiveButtons.mock.calls[0][1];
    expect(call.body).toContain('frações');
    expect(call.buttons).toEqual([
      { id: 'quiz_send_to_class', title: 'Enviar para a turma' },
      { id: 'quiz_show_in_chat', title: 'Mostrar na conversa' },
    ]);
  });

  it('an expired intent keeps a pt-BR teacher in Portuguese, everyone else in English', () => {
    expect(Router._fallbackLanguage({ preferred_language: 'pt-BR' })).toBe('pt-BR');
    expect(Router._fallbackLanguage({ preferred_language: 'ur' })).toBe('en');
    expect(Router._fallbackLanguage(null)).toBe('en');
  });
});

// ─── quiz-delivery ──────────────────────────────────────────────────────────
describe('quiz-delivery — pt-BR', () => {
  const Delivery = require('../../bot/shared/services/quiz/quiz-delivery.service');

  it('free-form invite is Portuguese and names the teacher without gendering', () => {
    const msg = Delivery.buildQuizInvite({ language: 'pt-BR', teacherName: 'Ana Souza', studentName: 'Bia', topic: 'Frações' });
    expect(msg.header).toBe('Quiz de Ana Souza');
    expect(msg.body).toContain('Ana Souza, que dá aula para Bia, enviou um quiz sobre "Frações"');
    expect(msg.body).toContain('"Começar quiz"');
    expect(msg.body).toContain('STOP');
    expect(msg.buttons).toEqual([
      { id: 'quiz_invite_start', title: 'Começar quiz' },
      { id: 'quiz_invite_skip', title: 'Agora não' },
    ]);
    msg.buttons.forEach((b) => expect(len(b.title)).toBeLessThanOrEqual(BUTTON_MAX));
  });

  it('pt-BR without a teacher name uses wording that never names one', () => {
    expect(Delivery.defaultTeacherName('pt-BR')).toBeNull();
    const msg = Delivery.buildQuizInvite({ language: 'pt-BR', teacherName: null, studentName: 'Bia', topic: 'Frações' });
    expect(msg.header).toBe('Quiz da turma');
    expect(msg.body).not.toMatch(/null|undefined/);
    expect(msg.body).toContain('Bia');
  });

  it('en and ur invites are unchanged', () => {
    const en = Delivery.buildQuizInvite({ language: 'en', teacherName: 'Sara', studentName: 'Ali', topic: 'Plants' });
    expect(en.header).toBe('Quiz from Sara');
    expect(en.body).toBe('Assalam o Alaikum! Ali\'s teacher Sara has sent a quiz on "Plants".\n\nTap "Start Quiz" to answer a few short questions. You can stop anytime by typing STOP.');
    expect(en.buttons.map((b) => b.title)).toEqual(['Start Quiz', 'Not now']);
    expect(Delivery.defaultTeacherName('en')).toBe('Your teacher');
    expect(Delivery.defaultTeacherName('ur')).toBe('آپ کے استاد');
    const ur = Delivery.buildQuizInvite({ language: 'ur', teacherName: 'آپ کے استاد', studentName: 'علی', topic: 'پودے' });
    expect(ur.header).toBe('آپ کے استاد کی طرف سے کوئز');
    expect(ur.buttons.map((b) => b.title)).toEqual(['کوئز شروع کریں', 'ابھی نہیں']);
  });

  it('Meta template: pt-BR keeps the approved English template (no pt-BR template exists)', () => {
    expect(Delivery.quizInvitationTemplate('pt-BR')).toEqual({ name: 'quiz_invitation_en', locale: 'en' });
    expect(Delivery.quizInvitationTemplate('en')).toEqual({ name: 'quiz_invitation_en', locale: 'en' });
    expect(Delivery.quizInvitationTemplate('ur')).toEqual({ name: 'quiz_invitation_ur', locale: 'ur' });
  });
});

// ─── quiz-orchestrator ──────────────────────────────────────────────────────
describe('quiz-orchestrator — pt-BR', () => {
  const Orchestrator = require('../../bot/shared/services/quiz/quiz-orchestrator.service');
  const t = Orchestrator._t;

  it('every copy key has Portuguese that differs from English', () => {
    for (const [key, entry] of Object.entries(Orchestrator._COPY)) {
      const pt = entry['pt-BR']('T', 'C');
      expect({ key, pt: typeof pt }).toEqual({ key, pt: 'string' });
      expect({ key, same: pt === entry.en('T', 'C') }).toEqual({ key, same: false });
    }
  });

  it('the post-report offer is Portuguese, with a reused catalogue "Agora não"', () => {
    expect(t('offerBody', 'pt-BR', 'Frações')).toBe('Quer enviar um quiz sobre "Frações" para os seus estudantes?');
    expect(t('offerYes', 'pt-BR')).toBe('Sim, enviar quiz');
    expect(t('offerNo', 'pt-BR')).toBe('Agora não');
    for (const k of ['offerYes', 'offerNo', 'selectClassBtn', 'chooseTopicBtn']) {
      expect(len(t(k, 'pt-BR'))).toBeLessThanOrEqual(BUTTON_MAX);
    }
    for (const k of ['newTopicTitle', 'yourClasses', 'recentPlans']) {
      expect(len(t(k, 'pt-BR'))).toBeLessThanOrEqual(ROW_TITLE_MAX);
    }
    for (const k of ['classRowDesc', 'newTopicDesc']) {
      expect(len(t(k, 'pt-BR'))).toBeLessThanOrEqual(ROW_DESC_MAX);
    }
  });

  it('keeps command words the bot recognises in English', () => {
    expect(t('noClass', 'pt-BR')).toContain('"set up class"');
    expect(t('classNoPhones', 'pt-BR', '5A')).toContain('"edit class"');
    expect(t('createErrorRetry', 'pt-BR')).toContain('/quiz');
    expect(t('creating', 'pt-BR', 'Frações', '5º ano A')).toBe('📝 Criando um quiz sobre "Frações" para 5º ano A... Isso leva cerca de 30 segundos.');
  });

  it('en and ur are unchanged', () => {
    expect(t('offerBody', 'en', 'X')).toBe('Would you like to send a quiz on "X" to your students?');
    expect(t('offerBody', 'ur', 'X')).toBe('کیا آپ "X" پر اپنے طلباء کو کوئز بھیجنا چاہیں گے؟');
    expect(t('offerYes', 'ur')).toBe('ہاں، بھیجیں');
    expect(t('offerNo', 'en')).toBe('Not right now');
    expect(t('startError', 'ur')).toBe(t('startError', 'en'));
    expect(t('noClass', 'ur')).toContain('Type "set up class"');
  });

  it('a placeholder "en" becomes pt-BR only for a pt-BR teacher', () => {
    expect(Orchestrator._teacherLanguage('en', { preferred_language: 'pt-BR' })).toBe('pt-BR');
    expect(Orchestrator._teacherLanguage(undefined, { preferred_language: 'pt-BR' })).toBe('pt-BR');
    expect(Orchestrator._teacherLanguage('en', { preferred_language: 'ur' })).toBe('en');
    expect(Orchestrator._teacherLanguage('ur', { preferred_language: 'pt-BR' })).toBe('ur');
  });

  it('offerQuizAfterReport sends the Portuguese buttons', async () => {
    const supabase = require('../../bot/shared/config/supabase');
    const chain = (data) => {
      const q = {};
      ['select', 'eq', 'not', 'limit'].forEach((m) => { q[m] = jest.fn(() => q); });
      q.then = (resolve) => resolve({ data });
      return q;
    };
    supabase.from
      .mockReturnValueOnce(chain([{ id: 'c1', class_name: '5', section: 'A' }]))
      .mockReturnValueOnce(chain([{ id: 's1' }]));
    await Orchestrator.offerQuizAfterReport({ id: 'u1' }, '5511999999999', 'lp1', 'Frações', 'pt-BR');
    const call = WhatsAppService.sendInteractiveButtons.mock.calls[0][1];
    expect(call.body).toContain('Frações');
    expect(call.buttons.map((b) => b.title)).toEqual(['Sim, enviar quiz', 'Agora não']);
  });
});

// ─── other quiz services ────────────────────────────────────────────────────
describe('quiz follow-up / scheduler / video-quiz — pt-BR', () => {
  it('follow-up copy and ack are Portuguese for pt-BR, English otherwise', () => {
    const FollowUp = require('../../bot/shared/services/quiz/quiz-follow-up.service');
    for (const [key, entry] of Object.entries(FollowUp._COPY)) {
      expect({ key, same: entry['pt-BR']() === entry.en() }).toEqual({ key, same: false });
    }
    expect(len(FollowUp._followUpCopy('nextTopicOtherBtn', 'pt-BR'))).toBeLessThanOrEqual(BUTTON_MAX);
    expect(FollowUp._followUpCopy('nextTopicAsk', 'ur')).toBe('What\'s the next topic you\'re planning?');
    expect(FollowUp._buildFollowUpAck('revision_only', 'Frações', 'Decimais', 'pt-BR'))
      .toBe('Entendi. Vou montar uma aula de revisão de 35 min sobre Frações. ~30 seg…');
    expect(FollowUp._buildFollowUpAck('dual_revision_then_next', 'A', 'B', 'en'))
      .toBe('Got it. I\'ll build a 35-min lesson on B that opens with a 5-min revision of A. ~30 sec…');
    expect(FollowUp._buildFollowUpAck('next_topic_bridge', 'A', 'B', 'ur'))
      .toBe('Got it. I\'ll build a next-topic lesson bridging from A into B. ~30 sec…');
  });

  it('scheduler nudge and idle reminder', () => {
    const Scheduler = require('../../bot/shared/services/quiz/quiz-scheduler.service');
    const lp = { id: 'lp1', topic: 'Frações' };
    const pt = Scheduler.buildQuizNudge(lp, 'pt-BR');
    expect(pt.body).toContain('"Frações"');
    pt.buttons.forEach((b) => expect(len(b.title)).toBeLessThanOrEqual(BUTTON_MAX));
    expect(pt.buttons.map((b) => b.id)).toEqual(['quiz_yes_send_lp1', 'quiz_maybe_later']);
    expect(Scheduler.buildQuizNudge(lp, 'en').buttons.map((b) => b.title)).toEqual(['Yes, send quiz ✓', 'Maybe later']);
    expect(Scheduler.buildIdleReminder(undefined, 'en')).toMatch(/^Hey there! /);
    expect(Scheduler.buildIdleReminder('Bia', 'pt-BR')).toMatch(/^Oi, Bia! .*STOP/);
    expect(Scheduler.buildIdleReminder(null, 'pt-BR')).toMatch(/^Oi! /);
  });

  it('video-quiz offer has a Portuguese share option within the button cap', () => {
    const vq = require('../../bot/shared/services/quiz/video-quiz.service');
    const t = vq.offerStrings('pt-BR');
    expect(t.body('Frações')).toContain('“Frações”');
    for (const title of [t.yes, t.no, t.share]) expect(len(title)).toBeLessThanOrEqual(BUTTON_MAX);
    expect(t.share).toBe('Enviar para a turma');
    expect(vq.offerStrings('en').share).toBe('Send to my class');
  });
});

// ─── exam-checker feedback ──────────────────────────────────────────────────
describe('exam-checker FeedbackService — pt-BR', () => {
  const FeedbackService = require('../../bot/shared/services/exam-checker/feedback.service');
  const results = [
    { marksAwarded: 2, maxMarks: 2 },
    { marksAwarded: 1, maxMarks: 2 },
    // `awarded`, not `marksAwarded`: generateOverall counts incorrect answers
    // with `(r.marksAwarded || r.awarded) === 0`, so marksAwarded: 0 alone is
    // never counted (pre-existing behaviour, unrelated to localisation).
    { awarded: 0, maxMarks: 2 },
  ];

  it('generateOverall writes Portuguese for pt-BR', () => {
    const fb = FeedbackService.generateOverall(results, 'pt-BR');
    expect(fb.feedUp).toBe('Esta prova avaliou o seu conhecimento em 3 questões.');
    expect(fb.feedBack).toBe('Você acertou 1, acertou em parte 1 e errou 1.');
    expect(fb.feedForward).toBe('Concentre-se nas 1 questões que você errou e pratique problemas parecidos.');
    expect(FeedbackService.generateOverall([{ awarded: 0, maxMarks: 2 }], 'pt-BR').feedForward)
      .toBe('Revise os conceitos básicos e peça ajuda em sala de aula.');
    expect(FeedbackService.generateOverall([], 'pt-BR').feedUp).toBe('Correção da prova concluída.');
  });

  it('generate writes Portuguese per question', () => {
    const wrong = FeedbackService.generate({ question: 'Solve 2x = 4', correctAnswer: '2', awarded: 0, maxMarks: 2, language: 'pt-BR' });
    expect(wrong.feedUp).toBe('Esta questão avalia a sua compreensão de matemática.');
    expect(wrong.feedBack).toBe('Resposta incorreta. A resposta correta é: 2');
    expect(FeedbackService.templates['pt-BR'].low.feedForward).toContain(wrong.feedForward);
    const right = FeedbackService.generate({ learningObjective: 'Equações', awarded: 2, maxMarks: 2, language: 'pt-BR' });
    expect(right.feedUp).toBe('Objetivo de aprendizagem: Equações');
    expect(right.feedBack).toMatch(/ Sua resposta está correta\.$/);
    expect(FeedbackService.formatForWhatsApp(right, 'pt-BR')).toContain('🎯 *Próximos passos*');
  });

  it('en and ur are unchanged', () => {
    const en = FeedbackService.generateOverall(results, 'en');
    expect(en.feedUp).toBe('This exam assessed your knowledge across 3 questions.');
    expect(en.feedBack).toBe('You got 1 correct, 1 partially correct, and 1 incorrect.');
    expect(en.feedForward).toBe('Focus on the 1 questions you missed and practice similar problems.');
    expect(FeedbackService.generateOverall([{ awarded: 0, maxMarks: 2 }], 'en').feedForward)
      .toBe('Review the basic concepts and seek help from your teacher.');
    const ur = FeedbackService.generateOverall(results, 'ur');
    expect(ur.feedUp).toBe('اس امتحان میں 3 سوالات تھے۔');
    expect(ur.feedForward).toBe('1 سوالات پر توجہ دیں اور دوبارہ مشق کریں۔');
    expect(FeedbackService.generateOverall([], 'ur').feedUp).toBe('Exam assessment complete.');
    const urQ = FeedbackService.generate({ question: 'Solve 2x = 4', awarded: 0, maxMarks: 2, language: 'ur' });
    expect(urQ.feedUp).toBe('یہ سوال آپ کی mathematics کی سمجھ کو جانچتا ہے۔');
    expect(FeedbackService.generate({ question: 'x', awarded: 0, maxMarks: 2, language: 'fr' }).feedBack)
      .toBe('Incorrect. Please review and try again.');
    expect(FeedbackService.formatForWhatsApp({ feedUp: 'a', feedBack: 'b', feedForward: 'c' }))
      .toBe('📚 *Learning Goal*\na\n\n📝 *Your Performance*\nb\n\n🎯 *Next Steps*\nc');
  });
});

// ─── student-video feedback ─────────────────────────────────────────────────
describe('student-video-feedback — pt-BR', () => {
  const SVF = require('../../bot/shared/services/student-video-feedback.service');

  it('buttons and acks are Portuguese for pt-BR, unchanged for en/ur', () => {
    expect(SVF.feedbackButtonTitle('yes', 'pt-BR')).toBe('👍 Sim');
    expect(SVF.feedbackButtonTitle('no', 'pt-BR')).toBe('👎 Nem tanto');
    expect(SVF.feedbackButtonTitle('yes', 'en')).toBe('👍 Yes');
    expect(SVF.feedbackButtonTitle('no', 'en')).toBe('👎 Not really');
    expect(SVF.feedbackButtonTitle('no', 'ur')).toBe('👎 نہیں');
    expect(SVF.feedbackButtonTitle('yes', 'sd')).toBe('👍 ہاں');
    expect(SVF._ackYes('pt-BR')).toBe('Que bom que ajudou! Agradeço o retorno.');
    expect(SVF._ackYes('en')).toBe('Thanks — glad it helped!');
    expect(SVF._ackNoReasonPrompt('pt-BR')).toContain('O que não funcionou?');
    expect(SVF._ackNoReasonPrompt('en')).toBe("Thanks for letting us know. What didn't work? (one line is enough)");
  });

  it('the anonymous ack follows a forced pt-BR deployment', () => {
    expect(SVF._thanksForFeedback()).toBe('Thanks for the feedback!');
    process.env.FORCED_LANGUAGE = 'pt-BR';
    expect(SVF._thanksForFeedback()).toBe('Agradeço o retorno!');
  });

  it('sendFeedbackPrompt sends Portuguese body + buttons', async () => {
    await SVF.sendFeedbackPrompt({ videoId: 'v1', userId: 'u1', phone: '55', context: { language: 'pt-BR', scope: 'video_and_quiz' } });
    const call = WhatsAppService.sendInteractiveButtons.mock.calls[0][1];
    expect(call.body).toBe('O vídeo e o quiz foram úteis?');
    expect(call.buttons.map((b) => b.title)).toEqual(['👍 Sim', '👎 Nem tanto']);
  });
});

// ─── pic-to-LP page collector ───────────────────────────────────────────────
describe('pic-to-lp page-collector — pt-BR', () => {
  const PageCollector = require('../../bot/shared/services/pic-to-lp/page-collector.service');
  const c = PageCollector._pageCopy;

  it('every entry has Portuguese that differs from English; buttons fit the cap', () => {
    for (const [key, entry] of Object.entries(PageCollector._COPY)) {
      expect({ key, same: entry['pt-BR'](3) === entry.en(3) }).toEqual({ key, same: false });
      if (key.startsWith('btn')) expect({ key, ok: len(entry['pt-BR']()) <= BUTTON_MAX }).toEqual({ key, ok: true });
    }
  });

  it('promptIntent sends Portuguese buttons for pt-BR', async () => {
    await PageCollector.promptIntent({ sessionId: 's1', from: '55', language: 'pt-BR', captionAlreadyHasIntent: false });
    const call = WhatsAppService.sendInteractiveButtons.mock.calls[0][1];
    expect(call.buttons.map((b) => b.title)).toEqual(['Gerar plano de aula', 'Explicar este tema', 'Outra coisa']);
  });

  it('en and ur are unchanged', () => {
    expect(c('btnGenerateLp', 'en')).toBe('Generate Lesson Plan');
    expect(c('btnExplain', 'ur')).toBe('سمجھائیں');
    expect(c('pageReceived', 'en', 2)).toBe('📚 Page 2 received. Would you like to send another page?');
    expect(c('maxReached', 'pt-BR', 5)).toBe('📚 Página 5 recebida. Limite atingido — gerando o seu plano de aula agora.');
  });
});

// ─── workers ────────────────────────────────────────────────────────────────
describe('workers — pt-BR captions', () => {
  it('pic-lp-kieai delivery caption and error', () => {
    const worker = require('../../bot/workers/pic-lp-kieai.worker');
    expect(worker.localizedDeliveryCaption('pt-BR')).toBe('📄 Seu plano de aula está pronto.');
    expect(worker.localizedErrorMessage('pt-BR')).toBe('⚠️ Desculpe, tive um problema ao gerar esse plano de aula. Tente de novo.');
    expect(worker.localizedDeliveryCaption('en')).toBe('📄 Your lesson plan is ready.');
    expect(worker.localizedDeliveryCaption('pa')).toBe('📄 آپ کا لیسن پلان تیار ہے۔');
    expect(worker.localizedErrorMessage('en')).toBe('⚠️ Sorry, I had trouble generating that lesson plan. Please try again.');
  });

  it('homework-bundle caption uses Brazilian grade/subject labels', () => {
    const worker = require('../../bot/workers/homework-bundle.worker');
    expect(worker.localizedDeliveryCaption({ grade: 3, subject: 'maths', chapterNumbers: [1, 2], language: 'pt-BR' }))
      .toBe('📄 Tarefa de casa — 3º ano, Matemática (capítulos 1, 2)');
    expect(worker.localizedDeliveryCaption({ grade: 3, subject: 'maths', chapterNumbers: [1], language: 'en' }))
      .toBe('📄 Homework — Grade 3 Maths (Chapters 1)');
    expect(worker.localizedDeliveryCaption({ grade: 3, subject: 'urdu', chapterNumbers: [1], language: 'ur' }))
      .toBe('📄 ہوم ورک — جماعت 3 Urdu (ابواب 1)');
  });
});
