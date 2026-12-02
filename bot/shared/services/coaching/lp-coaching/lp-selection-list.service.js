/**
 * LP Selection List Builder
 *
 * Builds the WhatsApp interactive list for selecting a lesson plan
 * to link to a coaching session. Falls back to Yes/No buttons
 * when the teacher has no recent LPs.
 *
 * Bead: (Phase 1C-D)
 */

const { logToFile } = require('../../../utils/logger');
const { getForcedLanguage } = require('../../../config/supported-languages');

/**
 * Truncate a string to maxLen, appending '...' if truncated.
 */
function truncate(str, maxLen) {
  if (!str) return '';
  if (str.length <= maxLen) return str;
  return str.slice(0, maxLen - 3) + '...';
}

/**
 * Build either an interactive list (if recent LPs exist) or
 * fallback Yes/No buttons for LP selection.
 *
 * @param {string} coachingSessionId - Session UUID
 * @param {Array<{id: string, topic: string, grade: string, created_at: string}>} recentLPs
 * @param {string} language - User's language (en, ur, etc.)
 * @returns {{ type: 'list'|'buttons', listData?: object, body?: string, buttons?: Array }}
 */
const COPY = Object.freeze({
  en: {
    ask: 'Do you have a lesson plan for this class?', yes: 'Yes', no: 'No',
    untitled: 'Untitled', grade: (g) => `Grade ${g}`, dateLocale: 'en-GB',
    uploadTitle: 'Upload or paste', uploadDescription: 'Send the plan as a document, or paste its text',
    noneTitle: 'No lesson plan', noneDescription: 'Continue without a lesson plan',
    header: 'Lesson Plan', body: "Which lesson plan did you teach? I'll compare your lesson with it.",
    footer: 'Rumi Digital Coach', button: 'Select', recentSection: 'Recent Lesson Plans', optionsSection: 'Options',
  },
  ur: {
    ask: 'کیا آپ کے پاس اس کلاس کا سبق کا منصوبہ ہے؟', yes: 'ہاں', no: 'نہیں',
    untitled: 'Untitled', grade: (g) => `Grade ${g}`, dateLocale: 'en-GB',
    uploadTitle: 'نیا اپلوڈ کریں', uploadDescription: 'اپنا سبق کا منصوبہ بھیجیں',
    noneTitle: 'نہیں', noneDescription: 'بغیر سبق کے جاری رکھیں',
    header: 'سبق کا منصوبہ', body: 'کیا آپ اپنا حالیہ سبق کا منصوبہ منسلک کرنا چاہیں گے؟ درس کے تجزیے کو بہتر بنائے گا۔',
    footer: 'رومی ڈیجیٹل کوچ', button: 'منتخب کریں', recentSection: 'Recent Lesson Plans', optionsSection: 'Options',
  },
  'pt-BR': {
    ask: 'Você tem um plano de aula para esta aula?', yes: 'Sim', no: 'Não',
    untitled: 'Sem título', grade: (g) => `${g}º ano`, dateLocale: 'pt-BR',
    uploadTitle: 'Enviar ou colar', uploadDescription: 'Envie o plano como documento ou cole o texto',
    noneTitle: 'Sem plano de aula', noneDescription: 'Continuar sem plano de aula',
    header: 'Plano de aula', body: 'Qual plano de aula você usou? Vou comparar a sua aula com ele.',
    footer: 'Rumi, sua coach digital', button: 'Escolher', recentSection: 'Planos recentes', optionsSection: 'Outras opções',
  },
});

function buildLPSelectionList(coachingSessionId, recentLPs, language = 'en') {
  const copy = COPY[getForcedLanguage() || language] || COPY.en;

  // Fallback: no recent LPs → simple Yes/No buttons
  if (!recentLPs || recentLPs.length === 0) {
    return {
      type: 'buttons',
      body: copy.ask,
      buttons: [
        { id: `lessonplan_yes_${coachingSessionId}`, title: copy.yes },
        { id: `lessonplan_no_${coachingSessionId}`, title: copy.no },
      ],
    };
  }

  // Build interactive list rows from recent LPs
  const lpRows = recentLPs.map((lp) => {
    const date = lp.created_at ? new Date(lp.created_at).toLocaleDateString(copy.dateLocale, { day: 'numeric', month: 'short' }) : '';
    return {
      id: `lp_select_${lp.id}_${coachingSessionId}`,
      title: truncate(lp.topic || copy.untitled, 24),
      description: truncate([lp.grade ? copy.grade(lp.grade) : null, date].filter(Boolean).join(' • '), 72),
    };
  });

  // Options section: Upload or paste + No LP
  const optionRows = [
    { id: `lp_upload_${coachingSessionId}`, title: copy.uploadTitle, description: copy.uploadDescription },
    { id: `lp_none_${coachingSessionId}`, title: copy.noneTitle, description: copy.noneDescription },
  ];

  const listData = {
    header: { type: 'text', text: copy.header },
    body: { text: copy.body },
    footer: { text: copy.footer },
    action: {
      button: copy.button,
      sections: [
        { title: copy.recentSection, rows: lpRows },
        { title: copy.optionsSection, rows: optionRows },
      ],
    },
  };

  logToFile('LP selection list built', {
    coachingSessionId,
    lpCount: recentLPs.length,
    language,
  });

  return { type: 'list', listData };
}

module.exports = { buildLPSelectionList };
