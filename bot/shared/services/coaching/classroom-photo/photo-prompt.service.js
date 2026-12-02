/**
 * Photo Prompt Service
 *
 * Builds the WhatsApp interactive buttons config for asking
 * the teacher if they want to share a classroom photo.
 *
 * Bead: (Phase 1C-B)
 */

/**
 * Build the photo prompt interactive buttons config.
 *
 * @param {string} coachingSessionId - Session UUID
 * @param {string} language - User's language (en, ur, etc.)
 * @returns {{ body: string, buttons: Array<{id: string, title: string}> }}
 */
const { getForcedLanguage } = require('../../../config/supported-languages');

const COPY = Object.freeze({
  en: { body: '📸 Would you like to share a classroom photo? It helps improve the analysis.', yes: 'Yes', no: 'No' },
  ur: { body: '📸 کیا آپ اپنی کلاس روم کی تصویر شیئر کرنا چاہیں گے؟ یہ تجزیے کو بہتر بنائے گی۔', yes: 'ہاں', no: 'نہیں' },
  'pt-BR': { body: '📸 Quer compartilhar uma foto da sua sala de aula? Ela ajuda a deixar a análise mais precisa.', yes: 'Sim', no: 'Não' },
});

function buildPhotoPrompt(coachingSessionId, language = 'en') {
  const copy = COPY[getForcedLanguage() || language] || COPY.en;
  return {
    body: copy.body,
    buttons: [
      { id: `photo_yes_${coachingSessionId}`, title: copy.yes },
      { id: `photo_no_${coachingSessionId}`, title: copy.no },
    ],
  };
}

module.exports = { buildPhotoPrompt };
