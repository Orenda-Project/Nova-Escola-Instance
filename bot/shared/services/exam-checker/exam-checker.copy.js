'use strict';
/**
 * Brazilian Portuguese copy for the exam checker's teacher-facing messages
 * (exam-checker.orchestrator.js, delivery.service.js). feedback.service.js has
 * its own copy.
 *
 * The English stays inline at each call site, so with FORCED_LANGUAGE unset the
 * output is byte-for-byte what it always was: `localized(key, english, ...args)`
 * returns `english` unless the deployment is pt-BR and a Portuguese entry exists.
 * Button ids (ech_*) never change; titles stay within WhatsApp's 20 characters.
 *
 * The Portuguese never asks for a word a teacher cannot send: Element (Matrix)
 * eats anything starting with "/", so the way out is "cancelar correção" and
 * the way in is the menu's "Correção de provas" or the bare word "checkexam".
 */

const { getForcedLanguage } = require('../../config/supported-languages');

const plural = (n, one, many) => (n === 1 ? one : many);
const START_AGAIN = 'escolha "Correção de provas" no menu ou envie "checkexam"';
const HOW_TO_CANCEL = 'Envie "cancelar correção" para parar.';
// A nota on Brazil's 0-10 scale, one decimal, decimal comma: 75% -> "7,5".
const nota = (pct) => (Math.round(Number(pct) || 0) / 10).toFixed(1).replace('.', ',');

const PT_BR = {
  // ── orchestrator ──────────────────────────────────────────────────────────
  unknownState: `Algo deu errado. Para tentar de novo, ${START_AGAIN}.`,
  sendPhotos: '📷 Envie fotos das provas dos estudantes para começar!\n\nVocê pode enviar várias imagens de uma vez.',
  gotImages: (n) => `📷 Recebi ${n} ${plural(n, 'imagem', 'imagens')}!`,
  sendMoreOrProcess: 'Envie mais imagens ou toque em Processar quando estiver pronto.',
  addMoreButton: '📷 Adicionar mais',
  processNowButton: '✅ Processar agora',
  sendMoreImages: '📷 Envie mais imagens das provas.',
  sendMoreOrTapProcess: 'Envie mais imagens das provas ou toque em "Processar agora" quando estiver pronto.',
  youHaveImages: (n) => `Você tem ${n} ${plural(n, 'imagem', 'imagens')}.`,
  confirmStudentsHeader: 'Confirmar estudantes',
  confirmStudentsBody: (n) => `✅ Encontrei ${n} ${plural(n, 'estudante', 'estudantes')} nas provas. `
    + 'Toque abaixo para confirmar os nomes antes da correção.',
  confirmStudentsButton: 'Confirmar estudantes',
  ocrFailed: '❌ Desculpe, tive dificuldade para ler as imagens das provas. Tente de novo com fotos mais nítidas.',
  confirmInForm: 'Confirme os nomes dos estudantes no formulário.',
  editQuestionsUnsupported: '✏️ Ainda não é possível editar a lista de questões no chat. '
    + 'Envie "cancelar correção", depois escolha "Correção de provas" no menu (ou envie "checkexam") '
    + 'e mande fotos mais nítidas para ler as provas de novo.',
  questionsFound: (n, summary) => `📝 Encontrei ${n} ${plural(n, 'questão', 'questões')}:\n\n${summary}\n\nEstá correto?`,
  questionsCorrectButton: '✅ Sim, correto',
  questionsEditButton: '✏️ Editar questões',
  schemeReady: (summary, total) => `📋 Gabarito pronto:\n\n${summary}\n\n📊 Total: ${total} pontos`,
  startGradingButton: '✅ Iniciar correção',
  editSchemeButton: '✏️ Editar gabarito',
  gradingFailed: '❌ Desculpe, a correção falhou. Tente de novo.',
  portalLine: (url) => `\n\n📱 Veja os detalhes e edite as notas:\n${url}`,
  done: (n, portalLine) => `✅ Pronto! Corrigi ${n} ${plural(n, 'prova', 'provas')}.${portalLine}`,
  deliveryFailed: '❌ A correção terminou, mas o envio falhou. Veja os resultados no portal.',
  mcqQuestion: (num) => `${num}: Qual é a resposta correta?`,
  mcqSelect: 'Escolha a opção correta:',
  sendCancel: HOW_TO_CANCEL,
  openQuestion: 'Qual é a resposta correta?',
  typeAnswer: `💡 Digite a resposta. ${HOW_TO_CANCEL}`,
  noQuestions: 'Nenhuma questão definida ainda.',
  schemeLine: (id, answer, marks) => `${id}: ${answer} (${marks} ${plural(marks, 'ponto', 'pontos')})`,
  cancelled: `Correção de provas cancelada. Para começar de novo, ${START_AGAIN}.`,
  stillWorking: '⏳ Ainda estou corrigindo as suas provas. Os resultados chegam aqui em breve.',
  questionType_short_answer: 'resposta curta',
  questionType_essay: 'dissertativa',
  questionType_mcq: 'múltipla escolha',
  questionType_true_false: 'verdadeiro ou falso',
  questionType_fill_blank: 'completar lacunas',
  questionType_math: 'cálculo',
  questionTextUnread: '(enunciado não lido)',
  unnamedStudent: (n) => `Estudante ${n}`,
  annotationFooter: (botName) => `Corrigido com a ${botName}`,

  // ── exam-checker.handler.js ───────────────────────────────────────────────
  handlerError: `❌ Desculpe, algo deu errado. Para tentar de novo, ${START_AGAIN}.`,
  imageError: '❌ Desculpe, não consegui processar essa imagem. Tente enviar de novo.',
  buttonError: '❌ Desculpe, algo deu errado. Tente de novo.',

  // ── delivery.service.js ───────────────────────────────────────────────────
  gradingComplete: '✅ *Correção das provas concluída!*\n\n',
  summary: '📊 *Resumo:*\n',
  studentsGraded: (n) => `• Estudantes corrigidos: ${n}\n`,
  failedToGrade: (n) => `• Não foi possível corrigir: ${n}\n`,
  averageScore: (pct) => `• Média: ${pct}%\n`,
  highest: (pct) => `• Maior nota: ${pct}%\n`,
  lowest: (pct) => `• Menor nota: ${pct}%\n\n`,
  // No letter-grade distribution in pt-BR (delivery.service.js skips it): the
  // board scales are letter grades, and Brazil grades 0-10.
  firstImages: (max) => `📷 Mostrando as primeiras ${max} provas corrigidas. Veja todas no portal.`,
  gradedExamCaption: (name) => `Prova corrigida de ${name}`,
  score: (awarded, total, pct) => `🎯 Pontuação: ${awarded}/${total} (${pct}%)\n`,
  // pt-BR shows Brazil's 0-10 nota, not the board's letter grade.
  grade: (grade, pct) => `📊 Nota: ${nota(pct)}\n\n`,
  breakdown: '*Por questão:*\n',
  portalMessage: (url) => '🔗 *Ver e editar resultados*\n\n'
    + `Veja as notas em detalhe, edite pontuações e baixe relatórios:\n${url}\n\n`
    + '💡 Você pode ajustar qualquer nota e adicionar comentários no portal.',
  // The raw error is for the logs, not the teacher (and it is English).
  errorNotification: () => '❌ *Erro na correção das provas*\n\n'
    + 'Algo deu errado durante a correção das suas provas.\n\n'
    + `Para tentar de novo, ${START_AGAIN} e envie as imagens outra vez.\n\n`
    + 'Se o problema continuar, fale com o suporte.',
  progress: (completed, total, pct) => `⏳ Progresso da correção: ${completed}/${total} provas (${pct}%)...`,
};

function isPtBr() {
  return getForcedLanguage() === 'pt-BR';
}

/**
 * @param {string} key a PT_BR entry
 * @param {string} english what every non-pt-BR deployment shows, unchanged
 * @param {...*} args passed to a function entry
 * @returns {string}
 */
function localized(key, english, ...args) {
  if (!isPtBr()) return english;
  const entry = PT_BR[key];
  if (entry === undefined) return english;
  return typeof entry === 'function' ? entry(...args) : entry;
}

module.exports = { localized, isPtBr, PT_BR };
