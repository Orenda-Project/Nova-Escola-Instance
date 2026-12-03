/**
 * Pic-LP Completion Handler
 *
 * Called when page collection ends (Done button, max-pages, or 2-min timeout).
 * Runs metadata extraction over the collected pages, then sends the WhatsApp
 * Flow form to the teacher for grade/subject/topic/language confirmation.
 */

const WhatsAppService = require('../whatsapp.service');
const { logToFile } = require('../../utils/logger');
const { logEvent } = require('../../utils/structured-logger');
const { PIC_LP_FLOW_ID } = require('../../utils/constants');
const PicLpSession = require('./pic-lp-session.service');
const MetadataExtractor = require('./metadata-extractor.service');
const {
  buildGrades,
  buildSubjects,
  buildLanguages,
  buildLessonPlanFormats,
  DEFAULT_LP_FORMAT,
} = require('./flow-options');
const { detectRegion } = require('../../utils/region');
const { getForcedLanguage } = require('../../config/supported-languages');

const OCR_EXCERPT_CHARS = 1500;

// What the teacher reads on the way to a plan made from their pages. Urdu and
// pt-BR have their own; every other language gets the English lines.
const COPY = Object.freeze({
  en: {
    reading: '🔍 Reading the pages you sent...',
    preparing: (topic) => `📋 From your pages: ${topic}\n\nI'm preparing a detailed lesson plan for you. Please wait a moment...`,
    request: (d) => `Lesson plan made from the textbook pages the teacher sent. Topic: ${d.topic}.`
      + `${d.grade != null ? ` Grade: ${d.grade}.` : ''}${d.subject ? ` Subject: ${d.subject}.` : ''}`,
  },
  ur: {
    reading: '🔍 صفحات کا جائزہ لیا جا رہا ہے...',
    preparing: (topic) => `📋 آپ کے صفحات سے: ${topic}\n\nمیں آپ کے لیے ایک تفصیلی سبق کا منصوبہ تیار کر رہی ہوں۔ براہ کرم تھوڑا انتظار کریں...`,
    request: (d) => `Lesson plan made from the textbook pages the teacher sent. Topic: ${d.topic}.`
      + `${d.grade != null ? ` Grade: ${d.grade}.` : ''}${d.subject ? ` Subject: ${d.subject}.` : ''}`,
  },
  'pt-BR': {
    reading: '🔍 Lendo as páginas que você enviou...',
    preparing: (topic) => `📋 Das suas páginas: ${topic}\n\nEstou preparando um plano de aula detalhado para você. Aguarde um instante...`,
    request: (d) => `Plano de aula a partir das páginas do livro didático que a professora enviou. Tema: ${d.topic}.`
      + `${d.grade != null ? ` Ano: ${d.grade}º ano.` : ''}${d.subject ? ` Componente curricular: ${d.subject}.` : ''}`,
  },
});
const copyFor = (language) => COPY[language] || COPY.en;

const FORM_FLOW_TOKEN_PREFIX = 'pic_lp_form_';

/**
 * @param {object} args
 * @param {object} args.session  pic_lp_sessions row
 * @param {string} args.from     WhatsApp phone
 * @param {string} args.language UI language ('en'|'ur'|...)
 * @param {string} args.trigger  'done_clicked' | 'max_reached' | 'timeout'
 */
async function extractAndPromptForm({ session, from, language: requestedLanguage, trigger }) {
  const language = getForcedLanguage() || requestedLanguage;
  const isUrdu = language === 'ur';

  await WhatsAppService.sendMessage(from, copyFor(language).reading);

  // Step 1: extract metadata.
  // Fetch the teacher's registered grade + preferred language so the extractor
  // can fall back to them when the vision pass returns null. Without this, a
  // clean OCR that still returns grade=null + language=null leaves the form
  // with empty required fields and the teacher may abandon.
  const supabase = require('../../config/supabase');
  const { data: userRow } = await supabase
    .from('users')
    .select('grade, preferred_language')
    .eq('id', session.user_id)
    .maybeSingle();
  const userContext = {
    registeredGrade: userRow?.grade || null,
    preferredLanguage: userRow?.preferred_language || language || null,
  };

  const detected = await MetadataExtractor.extract(session.pages || [], session.caption || '', userContext);
  await PicLpSession.updateDetected(session.id, detected);

  logEvent('pic_lp.metadata_extracted', {
    sessionId: session.id,
    pageCount: (session.pages || []).length,
    hasGrade: detected.grade != null,
    hasSubject: detected.subject != null,
    hasTopic: detected.topic != null,
    ocrTextLength: (detected.ocr_text || '').length,
    trigger,
  });

  // Step 2: bail if Flow ID not configured (shouldn't happen after registration)
  if (!PIC_LP_FLOW_ID) {
    logToFile('⚠️ PIC_LP_FLOW_ID not set — falling back to text confirmation', { sessionId: session.id });
    await sendFallbackTextConfirmation({ session, from, language, detected });
    return;
  }

  // Step 3: send the Flow form pre-filled with whatever we extracted
  const flowToken = `${FORM_FLOW_TOKEN_PREFIX}${session.id}`;
  await PicLpSession.attachFlowToken(session.id, flowToken);

  // Dropdown source arrays MUST be sent at runtime — Flow JSON's `__example__`
  // blocks are only used by Meta for design-time preview, not for rendering.
  // Without these all three dropdowns render empty and the form fails validation.
  const region = detectRegion();
  const navigateData = {
    grades: buildGrades(),
    subjects: buildSubjects(region),
    languages: buildLanguages(),
    // format toggle data + default selection
    lesson_plan_formats: buildLessonPlanFormats(),
    default_lp_format: DEFAULT_LP_FORMAT,
    detected_grade: detected.grade != null ? String(detected.grade) : '',
    detected_subject: detected.subject || '',
    detected_topic: detected.topic || '',
    // Caption-derived language wins over the user's preferred-language default.
    // If a teacher writes "lesson plan in Sindhi" in the caption, the dropdown
    // opens with Sindhi pre-selected.
    ui_language: detected.language || language || 'en',
    page_count: String((session.pages || []).length),
    session_id: session.id,
  };

  const sent = await WhatsAppService.sendFlow(from, {
    flowId: PIC_LP_FLOW_ID,
    header: isUrdu ? 'لیسن پلان کی تفصیلات' : 'Lesson Plan Details',
    body: isUrdu
      ? 'تفصیلات کنفرم کریں اور لیسن پلان بنائیں۔'
      : 'Confirm the details below and we will generate your lesson plan.',
    buttonText: isUrdu ? 'تفصیلات' : 'Confirm Details',
    screen: 'PIC_LP_FORM',
    flowToken,
    navigateData,
  });

  if (!sent) {
    await sendFallbackTextConfirmation({ session, from, language, detected });
  }
}

/**
 * When the confirmation form can't be shown (no Flow ID; Matrix and other text
 * channels have no WhatsApp Flows), the teacher is not left at a dead end:
 * with grade and topic read off the pages, the photo-plan pipeline runs as the
 * form would have run it; with only a topic, a text lesson plan is made from
 * what the pages say; with no topic the teacher is asked for one, exactly as
 * the menu's "Lesson plans" choice does.
 */
async function sendFallbackTextConfirmation({ session, from, language, detected }) {
  /* eslint-disable global-require -- lazy: both pull in the lesson-plan stack */
  const LessonPlanQueueService = require('../lesson-plan-queue.service');
  const MenuService = require('../menu.service');
  /* eslint-enable global-require */
  const copy = copyFor(language);

  if (!detected || !detected.topic) {
    logToFile('⚠️ Pic-LP: no form and no topic read — asking the teacher for the topic', { sessionId: session.id });
    await MenuService._handleLessonPlanningChoice(session.user_id, null, from, language);
    return;
  }

  // Grade and topic read off the pages: the real photo-plan pipeline, as the
  // form's submission would run it (LpHandoff picks Kie.ai's illustrated plan
  // when it is configured, Gamma otherwise) — with the pages themselves.
  const grade = Number(detected.grade);
  if (Number.isInteger(grade) && grade >= 1 && grade <= 12) {
    // eslint-disable-next-line global-require -- lazy, like the requires above
    const LpHandoff = require('./lp-handoff.service');
    logToFile('📚 Pic-LP: no form — handing the pages to the photo-plan pipeline', { sessionId: session.id });
    await LpHandoff.generateAndDeliver({
      session,
      from,
      formData: {
        grade,
        subject: detected.subject || detected.topic,
        topic: detected.topic,
        language,
        lesson_plan_format: DEFAULT_LP_FORMAT,
      },
    });
    return;
  }

  const topic = detected.grade != null ? `${detected.topic} (${detected.grade})` : detected.topic;
  const excerpt = String(detected.ocr_text || '').slice(0, OCR_EXCERPT_CHARS);
  await WhatsAppService.sendMessage(from, copy.preparing(detected.topic));
  await LessonPlanQueueService.createAndQueue({
    userId: session.user_id,
    phoneNumber: from,
    topic,
    fullMessage: excerpt ? `${copy.request(detected)}\n\n${excerpt}` : copy.request(detected),
    language,
    contentType: 'lesson_plan',
  });
  logToFile('📚 Pic-LP: no form — lesson plan queued from the pages', { sessionId: session.id });
}

module.exports = {
  extractAndPromptForm,
  FORM_FLOW_TOKEN_PREFIX,
};
