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
 * Command words stay as typed: /cancel and "check exams".
 */

const { getForcedLanguage } = require('../../config/supported-languages');

const plural = (n, one, many) => (n === 1 ? one : many);

const PT_BR = {
  // ── orchestrator ──────────────────────────────────────────────────────────
  unknownState: 'Algo deu errado. Tente de novo com "check exams".',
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
    + 'Envie /cancel, depois "check exams" e fotos mais nítidas para ler as provas de novo.',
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
  sendCancel: 'Envie /cancel para parar.',
  openQuestion: 'Qual é a resposta correta?',
  typeAnswer: '💡 Digite a resposta ou envie uma 🎤 mensagem de voz. Envie /cancel para parar.',
  noQuestions: 'Nenhuma questão definida ainda.',
  schemeLine: (id, answer, marks) => `${id}: ${answer} (${marks} ${plural(marks, 'ponto', 'pontos')})`,
  cancelled: 'Correção de provas cancelada. Envie "check exams" para começar de novo.',

  // ── delivery.service.js ───────────────────────────────────────────────────
  gradingComplete: '✅ *Correção das provas concluída!*\n\n',
  summary: '📊 *Resumo:*\n',
  studentsGraded: (n) => `• Estudantes corrigidos: ${n}\n`,
  failedToGrade: (n) => `• Não foi possível corrigir: ${n}\n`,
  averageScore: (pct) => `• Média: ${pct}%\n`,
  highest: (pct) => `• Maior nota: ${pct}%\n`,
  lowest: (pct) => `• Menor nota: ${pct}%\n\n`,
  distribution: '📈 *Distribuição das notas:*\n',
  distributionLine: (grade, n) => `${grade}: ${n} ${plural(n, 'estudante', 'estudantes')}\n`,
  firstImages: (max) => `📷 Mostrando as primeiras ${max} provas corrigidas. Veja todas no portal.`,
  gradedExamCaption: (name) => `Prova corrigida de ${name}`,
  score: (awarded, total, pct) => `🎯 Pontuação: ${awarded}/${total} (${pct}%)\n`,
  grade: (grade) => `📊 Nota: ${grade}\n\n`,
  breakdown: '*Por questão:*\n',
  portalMessage: (url) => '🔗 *Ver e editar resultados*\n\n'
    + `Veja as notas em detalhe, edite pontuações e baixe relatórios:\n${url}\n\n`
    + '💡 Você pode ajustar qualquer nota e adicionar comentários no portal.',
  errorNotification: (error) => '❌ *Erro na correção das provas*\n\n'
    + 'Algo deu errado durante a correção das suas provas.\n\n'
    + `Erro: ${error}\n\n`
    + 'Tente de novo enviando "check exams" e as imagens outra vez.\n\n'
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
