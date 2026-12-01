'use strict';
/**
 * Teacher-facing copy for quiz-orchestrator.service.js, split out to keep the
 * orchestrator under the 800-line file budget. Pure data plus the lookup.
 */

const { resolveUx } = require('../../config/ux-strings');

// ─── Teacher-facing copy ──────────────────────────────────────────────────
// Keyed by language; anything without an entry falls back to English, so
// en/ur output is exactly what it was before pt-BR was added (most of these
// lines were English-only for Urdu teachers too). Command words the bot
// recognises ("set up class", "edit class", /quiz) stay in English.
const COPY = {
  noClass: {
    en: () => '📚 To send quizzes, you need to set up a class first with your students\' phone numbers.\n\n' +
      'Type "set up class" or say "class setup" to get started!',
    'pt-BR': () => '📚 Para enviar quizzes, primeiro configure uma turma com os números de WhatsApp das famílias dos estudantes.\n\n' +
      'Envie "set up class" ou "class setup" para começar!'
  },
  classRowDesc: {
    en: () => 'Tap to select this class',
    'pt-BR': () => 'Toque para escolher esta turma'
  },
  sendAQuiz: { en: () => 'Send a quiz', 'pt-BR': () => 'Enviar um quiz' },
  whichClass: {
    en: () => 'Which class should receive this quiz?',
    'pt-BR': () => 'Qual turma deve receber este quiz?'
  },
  selectClassBtn: { en: () => 'Select class', 'pt-BR': () => 'Escolher turma' },
  yourClasses: { en: () => 'Your classes', 'pt-BR': () => 'Suas turmas' },
  startError: {
    en: () => 'Sorry, something went wrong starting the quiz. Please try again.\n\nمعذرت، کوئز شروع کرنے میں کچھ غلط ہو گیا۔',
    'pt-BR': () => 'Desculpe, algo deu errado ao iniciar o quiz. Tente de novo.'
  },
  classNotFound: {
    en: () => 'Sorry, that class was not found. Please try /quiz again.',
    'pt-BR': () => 'Desculpe, não encontrei essa turma. Envie /quiz de novo.'
  },
  classNoParentPhones: {
    en: (classDisplay) => `📱 Your class "${classDisplay}" doesn't have any parent phone numbers yet.\n\n` +
      `To send quizzes, add parent WhatsApp numbers when setting up your class.\n\n` +
      `Type "edit class" or set up a new class with phone numbers.`,
    'pt-BR': (classDisplay) => `📱 A sua turma "${classDisplay}" ainda não tem números de WhatsApp das famílias.\n\n` +
      `Para enviar quizzes, adicione os números de WhatsApp das famílias ao configurar a turma.\n\n` +
      `Envie "edit class" ou configure uma nova turma com os números.`
  },
  activeQuizClass: {
    en: (topic) => `⚠️ You already have an active quiz on "${topic}" sent to this class.\n\n` +
      `Please wait for it to complete before sending a new one.`,
    'pt-BR': (topic) => `⚠️ Você já tem um quiz ativo sobre "${topic}" enviado para esta turma.\n\n` +
      `Espere o quiz terminar antes de enviar um novo.`
  },
  genericErrorTryQuiz: {
    en: () => 'Sorry, something went wrong. Please try /quiz again.',
    'pt-BR': () => 'Desculpe, algo deu errado. Envie /quiz de novo.'
  },
  lpNotFound: {
    en: () => 'I could not find that lesson plan. Please try /quiz to start a new quiz.',
    'pt-BR': () => 'Não encontrei esse plano de aula. Envie /quiz para começar um novo quiz.'
  },
  activeQuizClassShort: {
    en: (topic) => `⚠️ You already have an active quiz on "${topic}" sent to this class. ` +
      `Wait for it to complete before sending a new one.`,
    'pt-BR': (topic) => `⚠️ Você já tem um quiz ativo sobre "${topic}" enviado para esta turma. ` +
      `Espere o quiz terminar antes de enviar um novo.`
  },
  activeQuizStudents: {
    en: (topic) => `⚠️ You already have an active quiz on "${topic}" sent to your students. ` +
      `Wait for it to complete before sending a new one.`,
    'pt-BR': (topic) => `⚠️ Você já tem um quiz ativo sobre "${topic}" enviado para os seus estudantes. ` +
      `Espere o quiz terminar antes de enviar um novo.`
  },
  creating: {
    en: (topic, classDisplay) => `📝 Creating a quiz on "${topic}"${classDisplay ? ` for ${classDisplay}` : ''}... This takes about 30 seconds.`,
    'pt-BR': (topic, classDisplay) => `📝 Criando um quiz sobre "${topic}"${classDisplay ? ` para ${classDisplay}` : ''}... Isso leva cerca de 30 segundos.`
  },
  createErrorRestart: {
    en: () => 'Sorry, something went wrong creating the quiz. Please try /quiz to start again.\n\nمعذرت، کوئز بنانے میں کچھ غلط ہو گیا۔',
    'pt-BR': () => 'Desculpe, algo deu errado ao criar o quiz. Envie /quiz para começar de novo.'
  },
  createErrorRetry: {
    en: () => 'Sorry, something went wrong creating the quiz. Please try /quiz again.',
    'pt-BR': () => 'Desculpe, algo deu errado ao criar o quiz. Envie /quiz de novo.'
  },
  parentCancelled: {
    en: (topic) => `Your child's teacher cancelled this quiz on "${topic}". You don't need to answer the rest. Thanks for participating!`,
    'pt-BR': (topic) => `O quiz sobre "${topic}" foi cancelado. Não é preciso responder o resto. Agradecemos a participação!`
  },
  sessionExpired: {
    en: () => 'Sorry, the quiz session expired. Please type /quiz to start again.',
    'pt-BR': () => 'Desculpe, a sessão do quiz expirou. Envie /quiz para começar de novo.'
  },
  genericErrorRestart: {
    en: () => 'Sorry, something went wrong. Please type /quiz to start again.',
    'pt-BR': () => 'Desculpe, algo deu errado. Envie /quiz para começar de novo.'
  },
  offerBody: {
    en: (topic) => `Would you like to send a quiz on "${topic}" to your students?`,
    ur: (topic) => `کیا آپ "${topic}" پر اپنے طلباء کو کوئز بھیجنا چاہیں گے؟`,
    'pt-BR': (topic) => `Quer enviar um quiz sobre "${topic}" para os seus estudantes?`
  },
  offerYes: { en: () => 'Yes, send quiz', ur: () => 'ہاں، بھیجیں', 'pt-BR': () => 'Sim, enviar quiz' },
  offerNo: {
    en: () => 'Not right now',
    ur: () => 'ابھی نہیں',
    'pt-BR': () => resolveUx('tqOfferNo', { language: 'pt-BR' })
  },
  classNoPhones: {
    en: (className) => `📱 Your class "${className}" doesn't have any phone numbers yet.\n\n` +
      `To send quizzes, you need to add parent WhatsApp numbers for your students.\n\n` +
      `Type "edit class" to add phone numbers.`,
    'pt-BR': (className) => `📱 A sua turma "${className}" ainda não tem números de telefone.\n\n` +
      `Para enviar quizzes, adicione os números de WhatsApp das famílias dos estudantes.\n\n` +
      `Envie "edit class" para adicionar os números.`
  },
  multipleClasses: {
    en: () => 'You have multiple classes. Please use /quiz to select which class should receive the quiz.',
    'pt-BR': () => 'Você tem mais de uma turma. Envie /quiz para escolher qual turma vai receber o quiz.'
  },
  today: { en: () => 'today', 'pt-BR': () => 'hoje' },
  yesterday: { en: () => 'yesterday', 'pt-BR': () => 'ontem' },
  newTopicTitle: { en: () => 'New topic', 'pt-BR': () => 'Novo tema' },
  newTopicDesc: { en: () => 'Not from a lesson plan', 'pt-BR': () => 'Fora dos planos de aula' },
  quizFor: { en: (classDisplay) => `Quiz for ${classDisplay}`, 'pt-BR': (classDisplay) => `Quiz para ${classDisplay}` },
  whichTopic: {
    en: () => 'Which topic should the quiz cover?',
    'pt-BR': () => 'Qual tema o quiz deve abordar?'
  },
  chooseTopicBtn: { en: () => 'Choose topic', 'pt-BR': () => 'Escolher tema' },
  recentPlans: { en: () => 'Recent lesson plans', 'pt-BR': () => 'Planos de aula recentes' },
  topicPrompt: {
    en: () => '📝 What topic should the quiz cover?\n\n' +
      'For example: "Fractions", "Water Cycle", "Parts of Speech"\n\n' +
      'موضوع کیا ہونا چاہیے؟',
    'pt-BR': () => '📝 Sobre qual tema deve ser o quiz?\n\n' +
      'Por exemplo: "Frações", "Ciclo da água", "Classes de palavras"'
  }
};

// Locale for the short dates in the lesson-plan list.
const DATE_LOCALE = { 'pt-BR': 'pt-BR' };
const DEFAULT_DATE_LOCALE = 'en-PK';

/** Teacher-facing line `key` in `language` (English when there is no entry). */
function t(key, language, ...args) {
  const entry = COPY[key];
  if (!entry) throw new Error(`quiz-orchestrator: unknown copy key "${key}"`);
  return (entry[language] || entry.en)(...args);
}

module.exports = { COPY, t, DATE_LOCALE, DEFAULT_DATE_LOCALE };
