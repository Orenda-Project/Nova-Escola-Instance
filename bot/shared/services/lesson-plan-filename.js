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

const asciiSlug = (value, max) => String(value || '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^A-Za-z0-9]+/g, '_')
  .replace(/^_+|_+$/g, '')
  .substring(0, max);

/**
 * The file name of a lesson plan made from textbook photos (grade, subject,
 * topic read off the pages). pt-BR: "Plano_de_aula_4o_ano_Matematica_Fracoes.pdf";
 * other languages keep "Grade4_Math_Fractions_LessonPlan.pdf".
 *
 * @param {{grade?: number|string, subject?: string, topic?: string}} formData
 * @param {string} language
 * @returns {string}
 */
function picLessonPlanFilename({ grade, subject, topic } = {}, language) {
  const SLUG_MAX = 40;
  if (language === 'pt-BR') {
    const parts = ['Plano_de_aula', grade ? `${asciiSlug(grade, 4)}o_ano` : null, asciiSlug(subject, SLUG_MAX), asciiSlug(topic, SLUG_MAX)];
    return `${parts.filter(Boolean).join('_')}.pdf`;
  }
  return `Grade${asciiSlug(grade, 4) || 'X'}_${asciiSlug(subject, SLUG_MAX) || 'Subject'}_${asciiSlug(topic, SLUG_MAX) || 'Lesson'}_LessonPlan.pdf`;
}

/** DDMMYYYY, local time — the date stamp reading reports have always carried. */
function ddmmyyyy(date) {
  const d = date instanceof Date ? date : new Date();
  return `${String(d.getDate()).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}${d.getFullYear()}`;
}

/**
 * The file name of a reading-assessment report. pt-BR:
 * "Avaliacao_de_leitura_Fluencia[_e_compreensao]_<Aluno>_<DDMMYYYY>.pdf" (ASCII,
 * like the lesson plans); other languages keep the original
 * "Fluency_Only|Fluency_Comprehension_<student>_<DDMMYYYY>.pdf" byte for byte.
 *
 * @param {{studentName?: string, withComprehension?: boolean, date?: Date}} args
 * @param {string} language assessment language
 * @returns {string}
 */
function readingReportFilename({ studentName, withComprehension, date } = {}, language) {
  const SLUG_MAX = 60;
  const stamp = ddmmyyyy(date);
  if (language === 'pt-BR') {
    const scope = withComprehension ? 'Fluencia_e_compreensao' : 'Fluencia';
    return `Avaliacao_de_leitura_${scope}_${asciiSlug(studentName, SLUG_MAX) || 'Estudante'}_${stamp}.pdf`;
  }
  const reportType = withComprehension ? 'Fluency_Comprehension' : 'Fluency_Only';
  return `${reportType}_${studentName || 'Student'}_${stamp}.pdf`;
}

module.exports = { lessonPlanFilename, picLessonPlanFilename, readingReportFilename };
