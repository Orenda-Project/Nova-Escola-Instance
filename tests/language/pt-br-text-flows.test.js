/**
 * Brazilian Portuguese ('pt-BR') in the slash-command follow-ups that a text
 * channel (Matrix, Baileys) renders as one question per message: the text-flow
 * definitions, the numbered-menu chrome, the attendance conversation, the exam
 * checker and the /status job titles.
 *
 * With FORCED_LANGUAGE=pt-BR: Portuguese copy, option ids unchanged, list/button
 * caps respected, Portuguese replies understood. With it unset: the English is
 * byte-for-byte what it was.
 */

// Hoisted: the endpoint-backed definitions require these lazily (they pull in supabase).
jest.mock('../../bot/shared/routes/student-videos-endpoint', () => ({
  handleStudentVideosInit: jest.fn(async () => ({ screen: 'SELECT_GRADE', data: { grades: [{ id: '1', title: '1º ano' }] } })),
  handleStudentVideosDataExchange: jest.fn(async () => ({ screen: 'SUCCESS', data: {} })),
}));
jest.mock('../../bot/shared/routes/settings-endpoint', () => ({
  handleSettingsInit: jest.fn(async () => ({ screen: 'SETTINGS_MAIN', data: { languages: [{ id: 'pt-BR', title: 'Português' }], frameworks: [{ id: 'oecd', title: 'OECD' }] } })),
  handleSettingsDataExchange: jest.fn(async () => ({ screen: 'SUCCESS', data: {} })),
}));
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
jest.mock('../../bot/shared/config/supabase', () => ({ from: jest.fn() }));
jest.mock('../../bot/shared/services/cache/railway-redis.service', () => ({
  set: jest.fn(async () => false),
  get: jest.fn(async () => null),
  delete: jest.fn(async () => false),
  isAvailable: () => false,
}));

const LIST_TITLE_MAX = 24;
const LIST_DESC_MAX = 72;
const BUTTON_MAX = 20;
const len = (s) => [...String(s)].length;

// Common English words that must not survive in Portuguese copy. Quoted
// segments are command words kept on purpose ("attendance", "add class", …).
const ENGLISH = /\b(Which|What|Please|Reply|Send|Tap|class|classes|the|your|students?|attendance|today|none|leave|Sorry|Choose|Select)\b/;
const unquoted = (s) => String(s).replace(/"[^"]*"/g, '').replace(/\/\w+/g, '');
const expectPortuguese = (s) => expect({ text: s, english: ENGLISH.test(unquoted(s)) }).toEqual({ text: s, english: false });

const PHONE = '5511955501234';
const CTX = { _ctx: { userId: 'user-7', flowToken: 'user-7:x:1', phone: PHONE } };

function load() {
  jest.clearAllMocks();
  const definitions = require('../../bot/shared/services/messaging/text-flow-definitions');
  const textFlow = require('../../bot/shared/services/messaging/text-flow');
  const pending = require('../../bot/shared/services/messaging/pending-options');
  textFlow._resetForTests();
  pending._resetForTests();
  definitions._resetForTests();
  definitions.registerAll();
  return { definitions, textFlow };
}

function forcePtBr() {
  process.env.FORCED_LANGUAGE = 'pt-BR';
}

afterEach(() => {
  delete process.env.FORCED_LANGUAGE;
  jest.resetModules();
});

// ─── text-flow-definitions ──────────────────────────────────────────────────
describe('text-flow-definitions — pt-BR', () => {
  it('every pt-BR copy entry reads as Portuguese', () => {
    forcePtBr();
    const { definitions } = load();
    for (const [key, entry] of Object.entries(definitions._COPY_PT_BR)) {
      const text = typeof entry === 'function' ? entry('X', 'Y', 'Z') : entry;
      expect({ key, empty: !text }).toEqual({ key, empty: false });
      expectPortuguese(text);
    }
  });

  it('class-setup asks in Portuguese, offers capped pt-BR options with the same ids, and accepts "nenhuma"', async () => {
    forcePtBr();
    const { textFlow } = load();
    const first = await textFlow.start(PHONE, 'class-setup', {}, CTX);
    expect(first.prompt.header).toBe('📋 Configurar turma');
    expectPortuguese(first.prompt.body);

    const section = await textFlow.advance(PHONE, '4');
    expectPortuguese(section.render.prompt.body);
    const frequency = await textFlow.advance(PHONE, 'nenhuma');
    expectPortuguese(frequency.render.prompt.body);
    expect(frequency.render.options.map((o) => o.id)).toEqual(['once', 'twice']);
    for (const o of frequency.render.options) expect(len(o.title)).toBeLessThanOrEqual(LIST_TITLE_MAX);
    expect(frequency.render.options.map((o) => o.title)).toEqual(['Uma vez por dia', 'Duas vezes (manhã/tarde)']);

    const roster = await textFlow.advance(PHONE, 'Duas vezes (manhã/tarde)');
    expectPortuguese(roster.render.prompt.body);
    const done = await textFlow.advance(PHONE, 'Ana Souza +55 11 95550-1234\nBia Lima');
    const response = JSON.parse(done.definition && (await done.definition.onComplete(PHONE, done.answers)).metaMessage.interactive.nfm_reply.response_json);
    expect(response).toMatchObject({ class_name: '4', section: '', attendance_frequency: 'twice' });
  });

  it('the pt-BR class-setup roster example parses into names and parent phones', () => {
    forcePtBr();
    const { definitions } = load();
    const StudentListService = require('../../bot/shared/services/student-list.service');
    const example = definitions._COPY_PT_BR.setupStudents.split('Por exemplo:\n')[1];
    const parsed = StudentListService.parseStudentText(example);
    expect(parsed).toHaveLength(3);
    expect(parsed.filter((s) => s.parentPhone || s.parent_phone).length).toBe(2);
  });

  it('reading-assessment skips the language question on pt-BR and keeps option ids within list caps', async () => {
    forcePtBr();
    const { definitions, textFlow } = load();
    const first = await textFlow.start(PHONE, 'reading-assessment', {}, CTX);
    expectPortuguese(first.prompt.body);
    // The assessment is Portuguese on a pt-BR deployment: no language question.
    const mode = await textFlow.advance(PHONE, 'Ana');
    expect(mode.render.options.map((o) => o.id)).toEqual(definitions.READING_MODES.map((o) => o.id));
    expect(mode.render.options[0].title).toBe('Automático');
    expectPortuguese(mode.render.prompt.body);

    for (const [id, t] of Object.entries(definitions._READING_PT_BR)) {
      expect({ id, title: len(t.title) <= LIST_TITLE_MAX }).toEqual({ id, title: true });
      expect({ id, desc: len(t.description || '') <= LIST_DESC_MAX }).toEqual({ id, desc: true });
    }
    // Every translated id is a real option id — nothing parsed downstream drifts.
    const allIds = [...definitions.READING_LANGUAGES, ...definitions.READING_MODES,
      ...definitions.READING_LEVELS, ...definitions.READING_SCOPES].map((o) => o.id);
    expect(Object.keys(definitions._READING_PT_BR).sort()).toEqual([...allIds].sort());
  });

  it('a pt-BR reading run submits Portuguese in the "index_Label" format the handler parses', async () => {
    forcePtBr();
    const { textFlow } = load();
    await textFlow.start(PHONE, 'reading-assessment', {}, CTX);
    let last;
    for (const reply of ['Ana', 'Escolher o nível', 'Frases', 'Fluência + compreensão']) {
      last = await textFlow.advance(PHONE, reply);
      expect(last.status).not.toBe('unmatched');
    }
    const outcome = await last.definition.onComplete(PHONE, last.answers, CTX);
    const json = JSON.parse(outcome.metaMessage.interactive.nfm_reply.response_json);
    expect(json).toMatchObject({
      Student_Full_Name: 'Ana', Language: '2_Portuguese', Assessment_Mode: '1_Manual',
      Select_the_reading_level: '2_Sentences', Scope_of_Assessment_: '1_Fluency_+_Comprehension',
    });
    const { readingLanguageFromFlowValue } = require('../../bot/shared/services/reading/reading-language');
    expect(readingLanguageFromFlowValue(json.Language)).toBe('pt-BR');
  });

  it('a pt-BR automatic run asks only name, mode and scope', async () => {
    forcePtBr();
    const { textFlow } = load();
    await textFlow.start(PHONE, 'reading-assessment', {}, CTX);
    let last;
    for (const reply of ['Bia', '1', 'Só fluência']) {
      last = await textFlow.advance(PHONE, reply);
      expect(last.status).not.toBe('unmatched');
    }
    const outcome = await last.definition.onComplete(PHONE, last.answers, CTX);
    const json = JSON.parse(outcome.metaMessage.interactive.nfm_reply.response_json);
    expect(json).toMatchObject({ Language: '2_Portuguese', Assessment_Mode: '0_Auto', Scope_of_Assessment_: '0_Fluency_Only' });
  });

  it('student-videos and settings open with Portuguese questions', async () => {
    forcePtBr();
    const { textFlow } = load();
    const videos = await textFlow.start(PHONE, 'student-videos', {}, CTX);
    expect(videos.prompt).toEqual({ header: '🎬 Vídeos para estudantes', body: 'Para qual ano você dá aula?' });
    const settings = await textFlow.start('5511900000000', 'settings', {}, CTX);
    expect(settings.prompt.header).toBe('⚙️ Configurações');
    expectPortuguese(settings.prompt.body);
  });

  it('attendance replies understand "nenhum" and "licença"', () => {
    const { definitions } = load();
    const students = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(definitions.parseAttendanceReply('nenhum', students)).toEqual({ absentIds: [], leaveIds: [] });
    expect(definitions.parseAttendanceReply('todos presentes', students)).toEqual({ absentIds: [], leaveIds: [] });
    expect(definitions.parseAttendanceReply('1, 3 licença 2', students)).toEqual({ absentIds: ['a', 'c'], leaveIds: ['b'] });
    expect(definitions.parseAttendanceReply('1 de licenca 3', students)).toEqual({ absentIds: ['a'], leaveIds: ['c'] });
    // English is unchanged.
    expect(definitions.parseAttendanceReply('2, 5 leave 3', [...students, { id: 'd' }, { id: 'e' }]))
      .toEqual({ absentIds: ['b', 'e'], leaveIds: ['c'] });
  });
});

describe('text-flow-definitions — English unchanged when FORCED_LANGUAGE is unset', () => {
  it('class-setup prompts and options are the original English', async () => {
    const { textFlow } = load();
    const first = await textFlow.start(PHONE, 'class-setup', {}, CTX);
    expect(first.prompt).toEqual({ header: '📋 Class Setup', body: 'Which grade is this class?\n\nFor example: 4, 5, KG-II, Nursery' });
    await textFlow.advance(PHONE, '4');
    const frequency = await textFlow.advance(PHONE, 'none');
    expect(frequency.render.prompt.body).toBe('How often do you take attendance?');
    expect(frequency.render.options.map((o) => o.title)).toEqual(['Once per day', 'Twice (morning & afternoon)']);
  });

  it('reading options and the videos prompt are the original English', async () => {
    const { textFlow } = load();
    await textFlow.start(PHONE, 'reading-assessment', {}, CTX);
    const language = await textFlow.advance(PHONE, 'Ana');
    expect(language.render.prompt.body).toBe('Which language will they read in?');
    expect(language.render.options).toEqual([{ id: '0_English', title: 'English' }, { id: '1_Urdu', title: 'Urdu' }]);
    const videos = await textFlow.start('5511911111111', 'student-videos', {}, CTX);
    expect(videos.prompt).toEqual({ header: '🎬 Student Videos', body: 'Which class are you teaching?' });
  });

  it('copyFor returns the English argument verbatim', () => {
    const { definitions } = load();
    expect(definitions.copyFor('markToday', 'today')).toBe('today');
  });
});

describe('attendance-mark text flow — pt-BR prompt', () => {
  afterEach(() => jest.dontMock('../../bot/shared/services/attendance-conversation.service'));

  it('lists the roster and asks in Portuguese, with the date in Portuguese', async () => {
    forcePtBr();
    jest.doMock('../../bot/shared/services/attendance-conversation.service', () => ({
      getSessionState: jest.fn(async () => ({
        students: [{ id: 's1', student_name: 'Ana' }, { id: 's2', student_name: 'Bia' }],
        selectedClass: { class_name: '4', section: 'A' },
        selectedDate: '2026-09-30',
        selectedListId: 'L1',
      })),
      formatClassDisplayName: (c) => `${c.class_name} - ${c.section}`,
    }));
    const { textFlow } = load();
    const render = await textFlow.start(PHONE, 'attendance-mark', {}, CTX);
    expect(render.prompt.header).toBe('📋 Fazer a chamada');
    expect(render.prompt.body).toContain('1. Ana\n2. Bia');
    expect(render.prompt.body).toContain('Quem faltou em 4 - A em quarta-feira, 30 de setembro de 2026?');
    expectPortuguese(render.prompt.body.split('?')[1]);
  });
});

// ─── text-flow engine ───────────────────────────────────────────────────────
describe('text-flow — cancel words and messages', () => {
  it('Portuguese cancel words end an active flow', async () => {
    const { textFlow } = load();
    for (const word of ['cancelar', 'Sair', 'parar', 'desistir', 'cancel']) {
      await textFlow.start(PHONE, 'class-setup', {}, CTX);
      expect(await textFlow.advance(PHONE, word)).toEqual({ status: 'cancelled' });
    }
  });

  it('message() is the adapters\' English unless pt-BR is forced', () => {
    const textFlow = require('../../bot/shared/services/messaging/text-flow');
    expect(textFlow.message('cancelled')).toBe('Okay, cancelled. Type /menu to see what else I can do.');
    expect(textFlow.message('retry')).toBe("Sorry, I didn't catch that. Please pick one of these -- or reply **cancel** to stop.");
    forcePtBr();
    for (const key of Object.keys(textFlow.MESSAGES)) expectPortuguese(textFlow.message(key));
    expect(textFlow.message('retry')).toContain('cancelar');
  });
});

// ─── Matrix numbered-menu chrome ────────────────────────────────────────────
function loadMatrix() {
  jest.resetModules();
  const sent = [];
  const client = {
    sendMessage: jest.fn(async (roomId, content) => { sent.push(content.body); return '$e'; }),
    dms: { getOrCreateDm: jest.fn(async () => '!room:example.org') },
    storageProvider: { readValue: jest.fn(async () => null), storeValue: jest.fn(async () => {}) },
    crypto: { isRoomEncrypted: jest.fn(async () => false) },
  };
  jest.doMock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
  jest.doMock('../../bot/shared/services/messaging/pending-options', () => ({
    remember: jest.fn(async () => {}), get: jest.fn(async () => null), clear: jest.fn(async () => {}), resolveSelection: jest.fn(() => null),
  }));
  jest.doMock('../../bot/shared/services/messaging/matrix-connection', () => ({
    getClient: jest.fn(async () => client),
    isE2eeActive: jest.fn(() => false),
    roomIsEncrypted: jest.fn(async () => false),
  }));
  jest.doMock('../../bot/shared/services/region-features.service', () => ({ getRegionFeatures: jest.fn(async () => ({})) }));
  require('../../bot/shared/services/messaging/matrix-outbound-relay').ownConnectionInThisProcess();
  const service = require('../../bot/shared/services/messaging/matrix-channel.service');
  return { service, sent };
}

const TO = 'matrix:@teacher:example.org';

describe('matrix-channel — interactive-to-text chrome', () => {
  it('pt-BR: the reply hint, language list and style list are Portuguese', async () => {
    forcePtBr();
    const { service, sent } = loadMatrix();
    await service.sendInteractiveButtons(TO, { body: 'Escolha', buttons: [{ id: 'a', title: 'Sim' }, { id: 'b', title: 'Não' }] });
    expect(sent[0]).toContain('Responda com o número ou o nome -- ex.: "1" ou "Sim".');

    await service.sendLanguageSelectionList(TO, 'pt-BR');
    expect(sent[1]).toContain('**Escolher idioma**');
    expect(sent[1]).toContain('Detectar automaticamente');
    expect(sent[1]).toContain('Envie "language" a qualquer momento');
    expectPortuguese(sent[1].split('\n').filter((l) => !/^\d+\./.test(l)).join('\n'));

    await service.sendStyleCarousel(TO);
    expect(sent[2]).toContain('🎨 Escolha o estilo do vídeo');
    expect(sent[2]).toContain('1. Fotorrealista');
    expect(sent[2]).toContain('3. Desenho animado');
  });

  it('pt-BR titles fit the list caps', () => {
    for (const t of ['Detectar automaticamente', 'Fotorrealista', 'Infográfico', 'Desenho animado', 'Esboço', 'Idiomas disponíveis', 'Estilos de vídeo']) {
      expect(len(t)).toBeLessThanOrEqual(LIST_TITLE_MAX);
    }
    for (const b of ['Idiomas', 'Ver estilos']) expect(len(b)).toBeLessThanOrEqual(BUTTON_MAX);
  });

  it('unset: the English chrome is unchanged', async () => {
    const { service, sent } = loadMatrix();
    await service.sendInteractiveButtons(TO, { body: 'Pick', buttons: [{ id: 'a', title: 'Yes' }, { id: 'b', title: 'No' }] });
    expect(sent[0]).toBe('Pick\n\n1. Yes\n2. No\n\nReply with a number or the name -- e.g. "1" or "No".');
    await service.sendStyleCarousel(TO);
    expect(sent[1]).toContain('**🎨 Choose Video Style**');
    expect(sent[1]).toContain('1. Photorealistic');
  });
});

// ─── Attendance ─────────────────────────────────────────────────────────────
describe('attendance copy — pt-BR', () => {
  it('every PT_BR entry reads as Portuguese', () => {
    const { PT_BR } = require('../../bot/shared/services/attendance-copy');
    for (const [key, entry] of Object.entries(PT_BR)) {
      const text = typeof entry === 'function' ? entry(3, 2026) : entry;
      expect({ key, empty: !text }).toEqual({ key, empty: false });
      expectPortuguese(text);
    }
  });

  it('button titles fit WhatsApp/Slack caps', () => {
    const { PT_BR } = require('../../bot/shared/services/attendance-copy');
    expect(len(PT_BR.markAttendanceButton)).toBeLessThanOrEqual(BUTTON_MAX);
    expect(len(PT_BR.setUpClassButton)).toBeLessThanOrEqual(BUTTON_MAX);
  });

  it('the marking menu and verification read-back switch language with the deployment', () => {
    const Conv = require('../../bot/shared/services/attendance-conversation.service');
    const cls = { class_name: '4', section: 'A' };
    const en = Conv.generateMarkingMethodMessage(cls, { date: '2026-09-30' });
    expect(en).toBe([
      '*Attendance for 4 - A*', '📅 Wednesday 30 September 2026', '', 'How would you like to mark attendance?', '',
      '1. Voice Roll Call - Read out names', '2. Tap to Mark - Select absent students and anyone on leave',
      '3. Everyone present', '', 'Reply 1, 2 or 3',
    ].join('\n'));

    forcePtBr();
    const pt = Conv.generateMarkingMethodMessage(cls, { date: '2026-09-30' });
    expect(pt).toContain('*Chamada — 4 - A*');
    expect(pt).toContain('📅 quarta-feira, 30 de setembro de 2026');
    expectPortuguese(pt);

    const records = [{ studentName: 'Ana', status: 'absent' }, { studentName: 'Bia', status: 'leave' }];
    const summary = { present: 1, absent: 1, leave: 1, attendancePercentage: 33 };
    const verify = Conv.generateVerificationMessage(records, summary, cls, '', {});
    expect(verify).toContain('✅ Presentes: 1');
    expect(verify).toContain('Responda *"sim"* para confirmar');
    expectPortuguese(verify);
  });

  it('pt-BR replies to the verification prompt are understood', async () => {
    forcePtBr();
    const redis = require('../../bot/shared/services/cache/railway-redis.service');
    const state = {
      state: 'AWAITING_VERIFICATION', records: [{ studentId: 'a', status: 'absent' }], selectedClass: { class_name: '4' }, students: [],
    };
    redis.get.mockImplementation(async () => state);
    const Conv = require('../../bot/shared/services/attendance-conversation.service');
    expect((await Conv.handleVerificationResponse('u1', 'Sim')).action).toBe('GENERATE_ATTENDANCE');
    expect((await Conv.handleVerificationResponse('u1', 'editar')).action).toBe('SEND_MARKING_FLOW');
    const cancelled = await Conv.handleVerificationResponse('u1', 'cancelar');
    expect(cancelled.action).toBe('SESSION_CANCELLED');
    expect(cancelled.message).toBe('Chamada cancelada. Envie "attendance" ou "presença" para começar de novo.');
    // "assim" contains "sim" but is not a yes.
    expect((await Conv.handleVerificationResponse('u1', 'assim')).action).toBe('INVALID_SELECTION');
  });

  it('unset: cancel and the flow confirmation are the original English', async () => {
    const Conv = require('../../bot/shared/services/attendance-conversation.service');
    expect((await Conv.cancelSession('u1')).message).toBe('Attendance session cancelled. Say "attendance" to start again.');
    const Flow = require('../../bot/shared/handlers/attendance-flow.handler');
    const stats = { total: 3, present: 2, absent: 1, leave: 0, attendanceRate: '66.67%' };
    expect(Flow.generateConfirmationMessage('4 - A', stats)).toBe(
      '*Attendance Recorded*\n\nClass: 4 - A\nTotal: 3\nPresent: 2\nAbsent: 1\nOn leave: 0\nAttendance Rate: 66.67%\n\nYour Excel file is being generated...'
    );
    forcePtBr();
    const pt = Flow.generateConfirmationMessage('4 - A', stats);
    expect(pt).toContain('Turma: 4 - A');
    expectPortuguese(pt);
  });

  it('the monthly register caption is Portuguese on pt-BR', () => {
    forcePtBr();
    jest.doMock('../../bot/shared/services/whatsapp.service', () => ({}));
    const Delivery = require('../../bot/shared/services/attendance-delivery.service');
    const caption = Delivery.generateMonthlyCaptionSimple('4', 'A', 9, 2026, { present: 20, absent: 2, leave: 1 }, '2026-09-30', { replaced: true });
    expect(caption).toContain('📅 setembro de 2026');
    expect(caption).toContain('quarta-feira, 30 de setembro de 2026 — atualizado:');
    expectPortuguese(caption);
  });

  it('"presença ontem" names yesterday', () => {
    const Dates = require('../../bot/shared/services/attendance-dates');
    const now = new Date('2026-09-30T12:00:00Z');
    expect(Dates.parseRequestedDate('presença ontem', now)).toEqual({ date: '2026-09-29' });
    expect(Dates.parseRequestedDate('chamada hoje', now)).toEqual({ date: '2026-09-30' });
    expect(Dates.parseRequestedDate('presença turma 9/10', now)).toBeNull();
  });
});

describe('attendance detector — Portuguese triggers', () => {
  const Detector = () => require('../../bot/shared/services/attendance-detector.service');

  it.each(['presença', 'Registrar presença', 'lista de presença', 'fazer a chamada', 'chamada', 'Chamada ontem', 'presenca 30/09'])(
    'detects "%s" as attendance', (phrase) => {
      expect(Detector().detectAttendanceIntent(phrase)).toMatchObject({ detected: true, confidence: 'high' });
    }
  );

  it.each(['uma chamada de vídeo', 'todos presentes', 'sim', 'nenhum', 'a presença dos pais na escola é importante'])('does not treat "%s" as attendance', (phrase) => {
    expect(Detector().detectAttendanceIntent(phrase).detected).toBe(false);
  });

  it.each(['nova turma', 'criar turma', 'adicionar turma', 'cadastrar turma', 'configurar turma'])(
    'detects "%s" as add-class', (phrase) => {
      expect(Detector().detectAddClassIntent(phrase).detected).toBe(true);
    }
  );
});

// ─── Exam checker ───────────────────────────────────────────────────────────
describe('exam checker — pt-BR', () => {
  const load = () => require('../../bot/shared/services/exam-checker/exam-checker.orchestrator').ExamCheckerOrchestrator;

  it('every PT_BR entry reads as Portuguese', () => {
    const { PT_BR } = require('../../bot/shared/services/exam-checker/exam-checker.copy');
    for (const [key, entry] of Object.entries(PT_BR)) {
      const text = typeof entry === 'function' ? entry(2, 5, 40) : entry;
      expect({ key, empty: !text }).toEqual({ key, empty: false });
      expectPortuguese(text);
    }
  });

  it('button titles fit the 20-character cap, ids unchanged', () => {
    const { PT_BR } = require('../../bot/shared/services/exam-checker/exam-checker.copy');
    for (const key of ['addMoreButton', 'processNowButton', 'questionsCorrectButton', 'questionsEditButton',
      'startGradingButton', 'editSchemeButton', 'confirmStudentsButton']) {
      expect({ key, fits: len(PT_BR[key]) <= BUTTON_MAX }).toEqual({ key, fits: true });
    }
  });

  it('start, answer prompts and the scheme summary are Portuguese on pt-BR', async () => {
    forcePtBr();
    const Orchestrator = load();
    expectPortuguese((await Orchestrator.handleStart({}, { type: 'text' })).text);
    const mcq = Orchestrator._generateAnswerPrompt({ id: 'Q1', type: 'mcq' });
    expect(mcq.text).toBe('Q1: Qual é a resposta correta?');
    expect(mcq.interactive.action.buttons.map((b) => b.reply.id)).toEqual(['ech_ans_A', 'ech_ans_B', 'ech_ans_C', 'ech_ans_D']);
    expect(Orchestrator._formatSchemeSummary({ questions: [{ id: 'Q1', answer: 'B', marks: 2 }] })).toBe('Q1: B (2 pontos)');
    const detection = await Orchestrator.handleQuestionDetection({ detected_questions: [{ text: 'Quanto é 2+2?' }] }, {});
    expect(detection.text).toContain('Encontrei 1 questão');
    expect(detection.interactive.action.buttons.map((b) => b.reply.id)).toEqual(['ech_questions_correct', 'ech_questions_edit']);
  });

  it('unset: the English is unchanged', async () => {
    const Orchestrator = load();
    expect((await Orchestrator.handleStart({}, { type: 'text' })).text)
      .toBe('📷 Send photos of student exams to get started!\n\nYou can send multiple images at once.');
    expect(Orchestrator._formatSchemeSummary({ questions: [{ id: 'Q1', answer: 'B', marks: 1 }] })).toBe('Q1: B (1 mark)');
  });
});
