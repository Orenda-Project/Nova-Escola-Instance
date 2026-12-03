/**
 * The text stand-ins for this deployment's WhatsApp Flows.
 *
 * Registered once, at startup, by whatsapp-bot.js — but ONLY when the selected
 * channel driver cannot render a real Flow (see registerTextFlowsIfNeeded).
 * On Meta nothing here is ever reached: the native Flow is strictly better UX
 * and is what production users get.
 *
 * Two shapes appear below:
 *
 *  1. Endpoint-backed (student-videos, settings) — declared against the very
 *     same bot/shared/routes/*-endpoint.js functions the Meta Flow calls, via
 *     endpoint-text-flow.js. No business logic is duplicated.
 *
 *  2. Navigate-style (reading-assessment) — a Flow with no endpoint, whose
 *     submission arrives as one `nfm_reply` webhook. Here the text flow
 *     collects the same fields and then synthesises that exact webhook shape,
 *     so bot/whatsapp-bot.js's existing nfm_reply dispatch and
 *     flow-response.handler.js run completely unchanged. The field NAMES below
 *     are therefore a contract with flow-response.handler.js and
 *     utils/flow-type-detector.js — see the tests that pin them.
 *
 * @module text-flow-definitions
 */

const { logToFile } = require('../../utils/logger');
const textFlow = require('./text-flow');
const { buildEndpointFlow } = require('./endpoint-text-flow');
const { getForcedLanguage } = require('../../config/supported-languages');

// ── Teacher-facing copy ──────────────────────────────────────────────────────
// The definitions are built once per process and receive no user language, so
// the copy follows the deployment: FORCED_LANGUAGE=pt-BR selects the Portuguese
// entry, and anything else gets the English inline at each call site —
// byte-for-byte what it was before pt-BR existed. Option ids never change:
// flow-response.handler.js and the endpoints parse them.
const COPY_PT_BR = {
  videosUnavailable: 'A biblioteca de vídeos não está disponível agora. Tente de novo mais tarde.',
  videosHeader: '🎬 Vídeos para estudantes',
  videosGrade: 'Para qual ano você dá aula?',
  videosSubject: (grade) => `Qual disciplina para ${grade}?`,
  videosPickHeader: 'Escolha um vídeo',
  videosPick: 'Qual vídeo você quer?',
  settingsUnavailable: 'Não foi possível abrir as configurações agora. Tente de novo mais tarde.',
  settingsHeader: '⚙️ Configurações',
  settingsLanguage: 'Em qual idioma devo responder?',
  settingsFramework: 'Qual referencial de observação de aula devo usar nas orientações?',
  readingHeader: '📚 Avaliação de leitura',
  readingName: 'Qual é o nome completo de quem vai ler?',
  readingLanguage: 'Em qual idioma a leitura será feita?',
  readingMode: 'Como o nível de leitura deve ser definido?',
  readingLevel: 'Em qual nível a leitura deve começar?',
  readingScope: 'O que devo avaliar?',
  setupHeader: '📋 Configurar turma',
  setupGrade: 'Qual é o ano desta turma?\n\nPor exemplo: 4, 5, 1º ano, Pré-escola',
  setupSection: 'Tem letra ou nome de turma? Por exemplo: A, B, Azul, Manhã.\n\n'
    + 'Responda *nenhuma* se não houver.',
  setupFrequency: 'Com que frequência você faz a chamada?',
  setupStudents: 'Agora me envie seus estudantes — *um por linha*.\n\n'
    + 'Se tiver, inclua o WhatsApp da família, para eu enviar quizzes e relatórios.\n\n'
    + 'Por exemplo:\nAna Souza +55 11 95550-1234\nJoão Pereira 11 95550-4321\nBia Lima',
  markYourClass: 'sua turma',
  markHeader: '📋 Fazer a chamada',
  markStaffHeader: '📋 Chamada da equipe',
  markNoStudents: (classDisplay) => `${classDisplay} ainda não tem estudantes. `
    + 'Envie "add class" para adicionar estudantes antes de fazer a chamada.',
  markOnDay: (date) => `em ${date}`,
  markToday: 'hoje',
  markWhere: (classDisplay) => `em ${classDisplay}`,
  markBody: (roster, where, day) => `${roster}\n\nQuem faltou ${where} ${day}?\n\n`
    + 'Responda com os números separados por vírgula (ex.: "2, 5"), ou "nenhum" se todos estiverem presentes.\n'
    + 'Alguém de licença? Escreva "licença" e os números (ex.: "2, 5 licença 3").',
  markNoSession: 'Nenhuma chamada em andamento. Envie "attendance" ou "presença" para começar de novo.',
};

function isPtBr() {
  return getForcedLanguage() === 'pt-BR';
}

/**
 * The pt-BR copy for `key` when the deployment is pt-BR, else `english`.
 * A function entry is called with `args`.
 */
function copyFor(key, english, ...args) {
  if (!isPtBr()) return english;
  const entry = COPY_PT_BR[key];
  if (entry === undefined) return english;
  return typeof entry === 'function' ? entry(...args) : entry;
}

/** Turns collected answers into the `nfm_reply` a navigate-style Flow submits. */
function toNfmReply(name, responseJson) {
  return {
    type: 'interactive',
    interactive: {
      type: 'nfm_reply',
      nfm_reply: {
        name,
        body: 'Sent',
        response_json: JSON.stringify(responseJson),
      },
    },
  };
}

// ── student-videos: the pre-made curriculum video library ────────────────────
// SELECT_GRADE -> SELECT_SUBJECT -> SELECT_TOPIC (which sends the video).
function studentVideosFlow() {
  // eslint-disable-next-line global-require -- endpoint modules pull in supabase; load on use
  const endpoint = require('../../routes/student-videos-endpoint');
  return buildEndpointFlow({
    kind: 'student-videos',
    init: (ctx) => endpoint.handleStudentVideosInit(ctx.flowToken),
    exchange: (ctx, screen, screenData) =>
      endpoint.handleStudentVideosDataExchange(ctx.flowToken, screen, screenData),
    fallbackError: copyFor('videosUnavailable', 'The video library is not available right now. Please try again later.'),
    stages: [
      {
        screen: 'SELECT_GRADE',
        fields: [{
          id: 'grade',
          optionsKey: 'grades',
          prompt: () => ({
            header: copyFor('videosHeader', '🎬 Student Videos'),
            body: copyFor('videosGrade', 'Which class are you teaching?'),
          }),
        }],
      },
      {
        screen: 'SELECT_SUBJECT',
        fields: [{
          id: 'subject',
          optionsKey: 'subjects',
          prompt: (answers) => ({
            body: copyFor('videosSubject', `Which subject for ${answers.grade.title}?`, answers.grade.title),
          }),
        }],
      },
      {
        screen: 'SELECT_TOPIC',
        fields: [{
          id: 'video',
          optionsKey: 'videos',
          prompt: (answers, context) => ({
            header: context.response?.data?.header_text || copyFor('videosPickHeader', 'Pick a video'),
            body: copyFor('videosPick', 'Which video would you like?'),
          }),
        }],
      },
    ],
    // The endpoint already sends its own "Sending your video…" ack, so adding a
    // second confirmation here would double-message the teacher.
    onFinish: () => null,
  });
}

// ── settings: language + observation framework ───────────────────────────────
// One Flow screen with two dropdowns becomes two questions.
function settingsFlow() {
  // eslint-disable-next-line global-require -- see above
  const endpoint = require('../../routes/settings-endpoint');
  return buildEndpointFlow({
    kind: 'settings',
    init: (ctx) => endpoint.handleSettingsInit(ctx.userId),
    exchange: (ctx, screen, screenData) =>
      endpoint.handleSettingsDataExchange(ctx.userId, screen, screenData, ctx.flowToken),
    fallbackError: copyFor('settingsUnavailable', 'Settings could not be opened right now. Please try again later.'),
    stages: [
      {
        screen: 'SETTINGS_MAIN',
        fields: [
          {
            id: 'language',
            optionsKey: 'languages',
            prompt: () => ({
              header: copyFor('settingsHeader', '⚙️ Rumi Settings'),
              body: copyFor('settingsLanguage', 'Which language should I reply in?'),
            }),
          },
          {
            id: 'observation_framework',
            optionsKey: 'frameworks',
            prompt: (answers, context) => ({
              body: copyFor('settingsFramework', 'Which classroom-observation framework should I coach against?'),
              footer: context.response?.data?.info_text || undefined,
            }),
          },
        ],
      },
    ],
    onFinish: (response) => {
      const data = response?.data || {};
      return [data.confirmation_message, data.details_message].filter(Boolean).join('\n') || null;
    },
  });
}

// ── reading-assessment: navigate-style, submitted as one nfm_reply ───────────
// Field names are the Flow v2 names flow-response.handler.js reads, and the
// "index_Label" value format it parses (it splits on "_" and matches on the
// label), so the synthesised submission is indistinguishable from a real one.
const READING_LANGUAGES = [
  { id: '0_English', title: 'English' },
  { id: '1_Urdu', title: 'Urdu' },
];

// A pt-BR deployment assesses in Portuguese only, so the language question is
// skipped and this id is submitted instead (same "index_Label" contract).
const READING_LANGUAGE_PT_BR = Object.freeze({ id: '2_Portuguese', title: 'Português' });

const READING_MODES = [
  { id: '0_Auto', title: 'Automatic', description: 'Rumi finds the right level as you go' },
  { id: '1_Manual', title: 'Choose the level myself', description: '' },
];

const READING_LEVELS = [
  { id: '0_Letters', title: 'Letters', description: 'Kindergarten' },
  { id: '1_Words', title: 'Words', description: 'Grade 1' },
  { id: '2_Sentences', title: 'Sentences', description: 'Grade 1-2' },
  { id: '3_Paragraph', title: 'Paragraph', description: 'Grade 3-5' },
];

const READING_SCOPES = [
  { id: '0_Fluency_Only', title: 'Fluency only', description: 'Speed and accuracy' },
  { id: '1_Fluency_+_Comprehension', title: 'Fluency + Comprehension', description: 'Adds questions' },
];

// pt-BR titles/descriptions for the same ids (ids are the parse contract).
const READING_PT_BR = {
  '0_English': { title: 'Inglês' },
  '1_Urdu': { title: 'Urdu' },
  '0_Auto': { title: 'Automático', description: 'O nível se ajusta durante a leitura' },
  '1_Manual': { title: 'Escolher o nível', description: '' },
  '0_Letters': { title: 'Letras', description: 'Educação Infantil' },
  '1_Words': { title: 'Palavras', description: '1º ano' },
  '2_Sentences': { title: 'Frases', description: '1º–2º ano' },
  '3_Paragraph': { title: 'Parágrafo', description: '3º–5º ano' },
  '0_Fluency_Only': { title: 'Só fluência', description: 'Velocidade e precisão' },
  '1_Fluency_+_Comprehension': { title: 'Fluência + compreensão', description: 'Inclui perguntas' },
};

/** The options as the teacher should read them: pt-BR labels on a pt-BR deployment. */
function localizeOptions(options, translations) {
  if (!isPtBr()) return options;
  return options.map((o) => ({ ...o, ...(translations[o.id] || {}) }));
}

function isManualMode(answers) {
  return answers.Assessment_Mode?.id === '1_Manual';
}

function readingAssessmentFlow() {
  return {
    kind: 'reading-assessment',
    steps: [
      {
        id: 'Student_Full_Name',
        freeText: true,
        prompt: () => ({
          header: copyFor('readingHeader', '📚 Reading Assessment'),
          body: copyFor('readingName', "What is the student's full name?"),
        }),
      },
      {
        id: 'Language',
        // Skipped on a pt-BR deployment: the assessment is Portuguese there
        // (onComplete submits READING_LANGUAGE_PT_BR).
        when: () => !isPtBr(),
        options: () => localizeOptions(READING_LANGUAGES, READING_PT_BR),
        prompt: () => ({ body: copyFor('readingLanguage', 'Which language will they read in?') }),
      },
      {
        id: 'Assessment_Mode',
        options: () => localizeOptions(READING_MODES, READING_PT_BR),
        prompt: () => ({ body: copyFor('readingMode', 'How should the reading level be set?') }),
      },
      {
        id: 'Select_the_reading_level',
        // Skipped entirely in automatic mode — the handler starts at story
        // level and adapts, so asking would be a question with no effect.
        when: isManualMode,
        options: () => localizeOptions(READING_LEVELS, READING_PT_BR),
        prompt: () => ({ body: copyFor('readingLevel', 'Which level should they start at?') }),
      },
      {
        id: 'Scope_of_Assessment_',
        options: () => localizeOptions(READING_SCOPES, READING_PT_BR),
        prompt: () => ({ body: copyFor('readingScope', 'What should I assess?') }),
      },
    ],
    async onComplete(phone, answers, context) {
      const userId = context?._ctx?.userId || 'anon';
      const responseJson = { flow_token: `${userId}:reading:${phone}` };
      for (const [field, answer] of Object.entries(answers)) {
        if (field.startsWith('_')) continue;
        responseJson[field] = answer.id;
      }
      if (!responseJson.Language && isPtBr()) {
        responseJson.Language = READING_LANGUAGE_PT_BR.id;
      }
      // Manual mode requires a level; automatic mode is levelled by the
      // handler itself, but the field must still be present and parseable.
      if (!responseJson.Select_the_reading_level) {
        responseJson.Select_the_reading_level = '3_Paragraph';
      }
      return { metaMessage: toNfmReply('reading_assessment', responseJson) };
    },
  };
}

// ── class-setup: the class + roster a teacher needs before /quiz or attendance ─
//
// The Meta Flow for this (docs/flows/attendance-setup-flow.json) is an
// endpoint-driven LOOP — one screen per student, "Add & Continue" repeatedly —
// which is a poor fit for chat and for endpoint-text-flow.js's linear stages.
// But attendance also has a NAVIGATE format, handled by
// attendance-flow.handler.js#parseSetupFlowResponse: { class_name, section,
// attendance_frequency, student_list }, where student_list is free text parsed
// one-student-per-line by StudentListService.parseStudentText. In chat that is
// strictly nicer than the loop — the teacher pastes the roster once — so this
// synthesises that submission instead.
const ATTENDANCE_FREQUENCIES = [
  { id: 'once', title: 'Once per day' },
  { id: 'twice', title: 'Twice (morning & afternoon)' },
];

const ATTENDANCE_FREQUENCIES_PT_BR = {
  once: { title: 'Uma vez por dia' },
  twice: { title: 'Duas vezes (manhã/tarde)' },
};

/** "none" is the documented escape for a class without a section (plus Portuguese on pt-BR). */
function isNoSection(section) {
  if (/^(none|no|-)$/i.test(section)) return true;
  return isPtBr() && /^(nenhuma|nenhum|não|nao|sem)$/i.test(section);
}

function classSetupFlow() {
  return {
    kind: 'class-setup',
    steps: [
      {
        id: 'class_name',
        freeText: true,
        prompt: () => ({
          header: copyFor('setupHeader', '📋 Class Setup'),
          body: copyFor('setupGrade', 'Which grade is this class?\n\nFor example: 4, 5, KG-II, Nursery'),
        }),
      },
      {
        id: 'section',
        freeText: true,
        prompt: () => ({
          body: copyFor('setupSection', 'Any section? For example: A, B, Blue, Morning.\n\nReply *none* if the class has no section.'),
        }),
      },
      {
        id: 'attendance_frequency',
        options: () => localizeOptions(ATTENDANCE_FREQUENCIES, ATTENDANCE_FREQUENCIES_PT_BR),
        prompt: () => ({ body: copyFor('setupFrequency', 'How often do you take attendance?') }),
      },
      {
        id: 'student_list',
        freeText: true,
        prompt: () => ({
          // The phone number is optional but prompted for, because without it
          // the class cannot receive quizzes or reports — and the teacher only
          // discovers that later, at the class picker. The example shows both
          // forms the parser accepts (international and local), in the
          // fictional 555 range.
          body: copyFor('setupStudents', 'Now send me your students — *one per line*.\n\n'
            + "Add the parent's WhatsApp number if you have it, so I can send "
            + 'quizzes and reports to them.\n\nFor example:\n'
            + 'Ahmed Khan +1 555 0101234\nZara s/o Abdul 0555 0104321\nBilal Hussain'),
        }),
      },
    ],
    async onComplete(phone, answers) {
      const section = answers.section?.title?.trim() || '';
      const responseJson = {
        class_name: answers.class_name.title.trim(),
        // "none" is the documented escape for a class without a section; the
        // handler treats an empty section as absent.
        section: isNoSection(section) ? '' : section,
        attendance_frequency: answers.attendance_frequency.id,
        student_list: answers.student_list.title,
      };
      return { metaMessage: toNfmReply('attendance_setup', responseJson) };
    },
  };
}

// ── attendance-mark: tap-to-mark absentees, degraded to one free-text reply ──
//
// The Meta Flow for this (docs/flows/attendance-marking-flow.json) is a
// CheckboxGroup over the roster — there's no text equivalent for a real
// checkbox list, so this collects the same information as one free-text
// reply instead: the roster is listed by number in the prompt, and the
// teacher replies with the numbers of absent students (or "none"). Approved
// leave rides in the same reply after the word "leave" ("2, 5 leave 3") —
// marking stays one message, by exception.
// Synthesises the exact { absent_students, leave_students, flow_token,
// class_name, date_display, session_type } response_json shape flow-type-detector.js /
// AttendanceFlowHandler already expect from a real Flow submission, so
// whatsapp-bot.js's existing attendance_marking dispatch
// (FlowResponseHandler.handleAttendanceMarkingFlow) runs completely
// unchanged — no new server-side attendance logic needed here at all.
//
// The roster itself isn't collected from the teacher — it's already sitting
// in AttendanceConversationService's Redis session (populated by
// handleMarkingMethodSelection's 'tap' branch), read here by userId exactly
// like the Slack/Discord tap-to-mark screens do.
function parseAbsentAttendanceReply(reply, students) {
  return parseAttendanceReply(reply, students).absentIds;
}

function numbersToIds(text, students) {
  const ids = [];
  for (const numStr of String(text || '').match(/\d+/g) || []) {
    const student = students[parseInt(numStr, 10) - 1];
    if (student && !ids.includes(student.id)) ids.push(student.id);
  }
  return ids;
}

/**
 * One reply, two lists: the numbers before "leave" are absent, the numbers after
 * it are on approved leave. "2, 5 leave 3" · "leave 1" · "absent 2 leave 1, 3".
 * Someone named in both counts once, as leave — the more specific statement.
 *
 * @returns {{absentIds: string[], leaveIds: string[]}}
 */
function parseAttendanceReply(reply, students) {
  const trimmed = String(reply || '').trim().toLowerCase();
  const noneKeywords = [
    'none', 'no one', 'nobody', 'everyone present', 'everyone is here', 'all present',
    // pt-BR
    'nenhum', 'nenhuma', 'ninguém', 'ninguem', 'todos presentes', 'todos estão presentes', 'todos aqui',
  ];
  if (!trimmed || noneKeywords.includes(trimmed)) return { absentIds: [], leaveIds: [] };

  const at = trimmed.search(/\b(on\s+)?leave\b|چھٹی|chutti|\b(de\s+)?licen[çc]a/);
  const absentPart = at === -1 ? trimmed : trimmed.slice(0, at);
  const leavePart = at === -1 ? '' : trimmed.slice(at);

  const leaveIds = numbersToIds(leavePart, students);
  const absentIds = numbersToIds(absentPart, students).filter((id) => !leaveIds.includes(id));
  return { absentIds, leaveIds };
}

/** The marking token flow-response.handler.js splits on ':' — class or staff. */
function markingFlowToken(userId, sessionState) {
  const date = sessionState.selectedDate;
  const sessionType = sessionState.sessionType || 'full_day';
  const name = encodeURIComponent(sessionState.selectedClass?.class_name || (sessionState.subject === 'staff' ? 'School' : 'Class'));
  const target = sessionState.subject === 'staff' ? 'staff' : sessionState.selectedListId;
  return `${userId}:${target}:${date}:${sessionType}:${name}`;
}

function attendanceMarkingFlow() {
  return {
    kind: 'attendance-mark',
    steps: [
      {
        id: 'absent_students',
        freeText: true,
        prompt: async (answers, context) => {
          const userId = context?._ctx?.userId;
          // eslint-disable-next-line global-require -- pulls in redis; load on use
          const AttendanceConversationService = require('../attendance-conversation.service');
          const sessionState = await AttendanceConversationService.getSessionState(userId);
          const students = sessionState?.students || [];
          const classDisplay = sessionState?.selectedClass
            ? AttendanceConversationService.formatClassDisplayName(sessionState.selectedClass)
            : copyFor('markYourClass', 'your class');

          if (students.length === 0) {
            return {
              header: copyFor('markHeader', '📋 Mark Attendance'),
              body: copyFor('markNoStudents', `${classDisplay} has no students yet. Say "add class" to add students before marking attendance.`, classDisplay),
            };
          }

          const roster = students.map((s, i) => `${i + 1}. ${s.student_name}`).join('\n');
          // eslint-disable-next-line global-require -- see above
          const AttendanceDates = require('../attendance-dates');
          const isPastDay = sessionState.selectedDate && sessionState.selectedDate !== AttendanceDates.todayString();
          const displayDate = isPastDay ? AttendanceDates.formatDisplayDate(sessionState.selectedDate) : '';
          const day = isPastDay
            ? copyFor('markOnDay', `on ${displayDate}`, displayDate)
            : copyFor('markToday', 'today');
          const where = sessionState.subject === 'staff'
            ? copyFor('markWhere', `at ${classDisplay}`, classDisplay)
            : copyFor('markWhere', `in ${classDisplay}`, classDisplay);
          return {
            header: sessionState.subject === 'staff'
              ? copyFor('markStaffHeader', '📋 Mark Staff Attendance')
              : copyFor('markHeader', '📋 Mark Attendance'),
            body: copyFor('markBody', `${roster}\n\nWho's absent ${where} ${day}?\n\n`
              + 'Reply with the numbers, separated by commas (e.g. "2, 5"), or "none" if everyone is present.\n'
              + 'Anyone on approved leave? Add "leave" and their numbers (e.g. "2, 5 leave 3").', roster, where, day),
          };
        },
      },
    ],
    async onComplete(phone, answers, context) {
      const userId = context?._ctx?.userId;
      // eslint-disable-next-line global-require -- see above
      const AttendanceConversationService = require('../attendance-conversation.service');
      const sessionState = await AttendanceConversationService.getSessionState(userId);
      const students = sessionState?.students || [];

      if (!sessionState || students.length === 0) {
        return { text: copyFor('markNoSession', 'No attendance session found. Say "attendance" to start again.') };
      }

      const { absentIds, leaveIds } = parseAttendanceReply(answers.absent_students?.title, students);
      // eslint-disable-next-line global-require -- see above
      const AttendanceDates = require('../attendance-dates');
      const today = sessionState.selectedDate || AttendanceDates.todayString();
      const sessionType = sessionState.sessionType || 'full_day';
      const className = sessionState.selectedClass?.class_name || 'Class';
      const flowToken = markingFlowToken(userId, { ...sessionState, selectedDate: today });

      const responseJson = {
        flow_token: flowToken,
        absent_students: absentIds,
        leave_students: leaveIds,
        class_name: className,
        date_display: today,
        session_type: sessionType,
      };
      return { metaMessage: toNfmReply('attendance_marking', responseJson) };
    },
  };
}

const BUILDERS = [studentVideosFlow, settingsFlow, readingAssessmentFlow, classSetupFlow, attendanceMarkingFlow];

/**
 * Registers every text flow. Idempotent (register() overwrites by kind), and
 * lazy about requiring endpoint modules so a deployment missing one feature's
 * dependencies doesn't fail startup for all of them.
 */
function registerAll() {
  const registered = [];
  for (const build of BUILDERS) {
    try {
      const definition = build();
      textFlow.register(definition);
      registered.push(definition.kind);
    } catch (error) {
      logToFile('❌ text-flow-definitions: a flow failed to register', { error: error.message });
    }
  }
  return registered;
}

let hasRegistered = false;

/**
 * Registers on first use rather than at require time — deliberately.
 *
 * The endpoint modules require services/whatsapp.service, which resolves to
 * messaging/index.js, which requires the driver that calls this. Registering at
 * module load would therefore close a require cycle and hand out a
 * half-initialised driver. Doing it on the first sendFlow()/advance() call also
 * means any process that sends a Flow (the bot, a worker) is covered without
 * each entry point having to remember to wire it up.
 */
function ensureRegistered() {
  if (hasRegistered) return;
  const kinds = registerAll();
  hasRegistered = kinds.length > 0;
  if (hasRegistered) logToFile('✅ Text flows registered', { kinds });
}

/** Test-only. */
function _resetForTests() {
  hasRegistered = false;
}

module.exports = {
  registerAll,
  ensureRegistered,
  _resetForTests,
  toNfmReply,
  parseAbsentAttendanceReply,
  parseAttendanceReply,
  markingFlowToken,
  ATTENDANCE_FREQUENCIES,
  READING_LANGUAGES,
  READING_LANGUAGE_PT_BR,
  READING_MODES,
  READING_LEVELS,
  READING_SCOPES,
  // Exposed for tests: the pt-BR copy and the lookup the definitions use.
  _COPY_PT_BR: COPY_PT_BR,
  _READING_PT_BR: READING_PT_BR,
  _ATTENDANCE_FREQUENCIES_PT_BR: ATTENDANCE_FREQUENCIES_PT_BR,
  copyFor,
};
