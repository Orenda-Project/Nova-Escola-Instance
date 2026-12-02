'use strict';
/**
 * A coaching session waiting for the teacher's answer to a reflective question.
 *
 * Teachers answer when they can — often hours later — so a text reply within
 * STALE_SESSION_HOURS is simply the answer (voice replies have no limit at
 * all). Past that window the reply may be about something else, so the
 * teacher is asked what to do with the unfinished session, and that one reply
 * (1 continue · 2 start fresh · 3 archive) is routed by the recovery handler
 * in text-message.handler.js through the `user:<id>:expecting:recovery` key.
 */

/** Hours after the last activity before a text reply is no longer read as the answer. */
const STALE_SESSION_HOURS = 24;

/** How long the "1 / 2 / 3" choice stays open after the prompt. */
const RECOVERY_REPLY_TTL_SECONDS = 3600;

const recoveryKey = (userId) => `user:${userId}:expecting:recovery`;

const PROMPTS = Object.freeze({
  en: '📝 You have an unfinished coaching session from earlier. Would you like to:\n'
    + '1️⃣ Complete it\n'
    + '2️⃣ Start fresh\n'
    + "3️⃣ Ignore (I'll archive it)\n\n"
    + 'Reply with 1, 2, or 3',
  ur: '📝 آپ کا ایک نامکمل کوچنگ سیشن ہے۔ کیا آپ:\n'
    + '1️⃣ اسے مکمل کرنا چاہتے ہیں\n'
    + '2️⃣ نیا شروع کرنا چاہتے ہیں\n'
    + '3️⃣ نظر انداز کریں (میں اسے آرکائیو کر دوں گی)\n\n'
    + '1، 2، یا 3 سے جواب دیں',
  ar: '📝 لديك جلسة تدريب غير مكتملة من وقت سابق. هل تريد:\n'
    + '1️⃣ إكمالها\n'
    + '2️⃣ البدء من جديد\n'
    + '3️⃣ تجاهلها (سأقوم بأرشفتها)\n\n'
    + 'رد بـ 1 أو 2 أو 3',
  es: '📝 Tienes una sesión de coaching sin terminar. ¿Te gustaría:\n'
    + '1️⃣ Completarla\n'
    + '2️⃣ Empezar de nuevo\n'
    + '3️⃣ Ignorarla (la archivaré)\n\n'
    + 'Responde con 1, 2 o 3',
  'pt-BR': '📝 Você tem uma sessão de coaching que ficou sem terminar. Você gostaria de:\n'
    + '1️⃣ Concluir a sessão\n'
    + '2️⃣ Começar do zero\n'
    + '3️⃣ Ignorar (eu arquivo a sessão)\n\n'
    + 'Responda com 1, 2 ou 3',
});

const RETRYING = Object.freeze({
  en: '⏳ Retrying your lesson analysis...',
  'pt-BR': '⏳ Refazendo a análise da sua aula...',
});

const RETRY_FAILED = Object.freeze({
  en: "❌ Sorry, I couldn't retry the analysis. Please try starting a new session.",
  'pt-BR': '❌ Desculpe, não consegui refazer a análise. Tente começar uma nova sessão.',
});

const pick = (table, language) => table[language] || table.en;

/**
 * @param {{updated_at?: string}} session coaching_sessions row
 * @param {Date} [now]
 * @returns {boolean} true when a text reply should no longer be read as the answer
 */
function isStale(session, now = new Date()) {
  const last = Date.parse(session && session.updated_at);
  if (!Number.isFinite(last)) return false;
  return (now.getTime() - last) / 3_600_000 > STALE_SESSION_HOURS;
}

/**
 * The reflective question still waiting for an answer, to ask again.
 *
 * @param {{questions?: Array<{question_number: number, answer?: string|null}>}} [conversationState]
 * @returns {number|null} its number, or null when every asked question has an answer
 */
function pendingQuestionNumber(conversationState) {
  const questions = (conversationState && conversationState.questions) || [];
  const open = questions.find((q) => q && !q.answer);
  if (open) return open.question_number;
  return questions.length === 0 ? 1 : null;
}

module.exports = {
  STALE_SESSION_HOURS,
  RECOVERY_REPLY_TTL_SECONDS,
  recoveryKey,
  isStale,
  pendingQuestionNumber,
  stalePrompt: (language) => pick(PROMPTS, language),
  retryingMessage: (language) => pick(RETRYING, language),
  retryFailedMessage: (language) => pick(RETRY_FAILED, language),
};
