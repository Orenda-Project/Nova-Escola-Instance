'use strict';
/**
 * The file name a teacher sees on a delivered lesson plan or presentation.
 * The topic is folded to ASCII (accents dropped from the letter, not the
 * letter dropped: "Frações" -> "Fracoes", "4º" -> "4o") and the prefix names
 * the content in the teacher's language where it has one.
 */
const PREFIXES = Object.freeze({
  'pt-BR': { lesson_plan: 'plano_de_aula', presentation: 'apresentacao' },
});

const MAX_TOPIC_LENGTH = 50;

/**
 * @param {string} contentType 'lesson_plan' | 'presentation'
 * @param {string} topic
 * @param {string} language
 * @returns {string}
 */
function lessonPlanFilename(contentType, topic, language) {
  const prefix = (PREFIXES[language] && PREFIXES[language][contentType]) || contentType;
  const safeTopic = String(topic || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .substring(0, MAX_TOPIC_LENGTH);
  return `${prefix}_${safeTopic}.pdf`;
}

module.exports = { lessonPlanFilename };
