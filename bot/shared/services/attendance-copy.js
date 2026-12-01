'use strict';
/**
 * Brazilian Portuguese copy for the attendance conversation — every message a
 * teacher reads while taking attendance (attendance-entry.service.js,
 * attendance-conversation.service.js, attendance-delivery.service.js,
 * handlers/attendance-flow.handler.js).
 *
 * The English stays inline at each call site, so with FORCED_LANGUAGE unset the
 * output is byte-for-byte what it always was: `localized(key, english, ...args)`
 * returns `english` unless the deployment is pt-BR and a Portuguese entry exists.
 * The attendance services receive no user language (a forced deployment locks
 * every user to it anyway), so the deployment's language decides.
 *
 * Command words the bot recognises stay as typed: "attendance" is shown next to
 * its Portuguese trigger "presença" (attendance-detector.service.js), "add class"
 * and "class attendance" stay English.
 */

const { getForcedLanguage } = require('../config/supported-languages');
const { MONTH_NAMES_PT_BR } = require('./attendance-dates');

const RESTART = 'Envie "attendance" ou "presença" para começar de novo.';
const START = 'Envie "attendance" ou "presença" para começar.';

const PT_BR = {
  // ── attendance-conversation.service.js ────────────────────────────────────
  existingSession: (minutes) => [
    '*Chamada em andamento*',
    '',
    `Você tem uma chamada não concluída (há ${minutes} min).`,
    '',
    'O que você quer fazer?',
    '1. *Continuar* de onde parou',
    '2. *Começar de novo*',
    '',
    'Responda 1 ou 2',
  ].join('\n'),
  today: 'Hoje',
  yesterday: 'Ontem',
  selectDateTitle: '*Escolher data*',
  selectDateQuestion: 'Para qual dia é esta chamada?',
  selectDateReply: 'Responda com um número (1-7)',
  sessionType: [
    '*Turno*',
    '',
    'Esta chamada é de qual turno?',
    '',
    '1. 🌅 Manhã',
    '2. 🌤️ Tarde',
    '',
    'Responda 1 ou 2',
  ].join('\n'),
  whichClass: '*Qual turma?*',
  whichClassReply: 'Responda com o número da sua turma.',
  markingTitleStaff: (name) => `*Chamada da equipe — ${name}*`,
  markingTitleClass: (name) => `*Chamada — ${name}*`,
  markingQuestion: 'Como você quer fazer a chamada?',
  markingVoice: '1. Chamada por voz - Leia os nomes em voz alta',
  markingTap: '2. Marcar tocando - Selecione quem faltou e quem está de licença',
  markingEveryone: '3. Todos presentes',
  markingReply: 'Responda 1, 2 ou 3',
  emptyRosterStaff: 'Ainda não há ninguém na lista da sua equipe. A administração pode vincular colegas à sua escola.',
  emptyRosterClass: (name) => `${name} ainda não tem estudantes. `
    + 'Envie "add class" para adicionar estudantes antes de fazer a chamada.',
  headNoSchool: 'Sua conta está configurada como direção escolar, mas ainda não está vinculada a uma escola, '
    + 'então não há lista da equipe para a chamada. A administração pode fazer esse vínculo. '
    + 'Para fazer a chamada de uma turma sua, envie "class attendance".',
  noStaff: 'Ainda não há equipe vinculada à sua escola, então não há ninguém para marcar. '
    + 'A administração pode vincular colegas à escola.',
  yourSchool: 'Sua escola',
  rateLimited: (seconds) => [
    '*Muitas solicitações*',
    '',
    `Aguarde ${seconds} segundos antes de começar uma nova chamada.`,
    '',
    'Isso ajuda a manter a qualidade do serviço.',
  ].join('\n'),
  loadClassesError: 'Desculpe, houve um erro ao carregar suas turmas. Tente de novo.',
  noClasses: 'Você ainda não configurou nenhuma turma. Vou ajudar você a começar!',
  genericError: 'Desculpe, algo deu errado. Tente de novo.',
  sendVoiceRollCall: 'Envie sua mensagem de voz com a chamada.',
  noDateExpected: `Nenhuma escolha de data pendente. ${START}`,
  pickOneToSeven: 'Responda com um número de 1 a 7.',
  noSessionTypeExpected: 'Nenhuma escolha de turno pendente.',
  morningOrAfternoon: 'Responda 1 para Manhã ou 2 para Tarde.',
  noClassExpected: `Nenhuma escolha de turma pendente. ${START}`,
  invalidClass: (count) => `Responda com um número válido (1-${count}) ou o nome da turma.`,
  noMethodExpected: `Nenhuma escolha de método pendente. ${START}`,
  voiceRollCall: [
    '*Chamada por voz*',
    '',
    'Envie uma mensagem de voz lendo a chamada.',
    '',
    'Exemplo:',
    '"Ana presente, Pedro presente, Júlia faltou..."',
    '',
    'Vou reconhecer os nomes e a situação de cada pessoa.',
  ].join('\n'),
  couldNotLoadStudents: 'Desculpe, não consegui carregar os estudantes. Tente de novo.',
  pleaseMark: 'Marque a presença.',
  invalidMethod: 'Responda 1 para chamada por voz, 2 para marcar tocando, ou 3 se todos estiverem presentes.',
  optionUnavailable: 'Esta opção não está disponível agora.',
  everyonePresent: 'Ótimo! Marcando todos como presentes e gerando seu arquivo de chamada...',
  noVoiceExpected: `Nenhuma mensagem de voz esperada. ${START}`,
  couldNotLoadList: 'Desculpe, não consegui carregar a lista de estudantes. Tente de novo.',
  voiceTrouble: (error) => [
    'Desculpe, tive dificuldade para processar sua mensagem de voz.',
    '',
    `Erro: ${error}`,
    '',
    'Tente de novo ou responda "2" para marcar tocando.',
  ].join('\n'),
  voiceProcessingError: 'Desculpe, algo deu errado ao processar sua mensagem de voz. Tente de novo.',
  summaryTitle: '📊 *Resumo:*',
  presentCount: (n) => `✅ Presentes: ${n}`,
  absentCount: (n) => `❌ Ausentes: ${n}`,
  leaveCount: (n) => `🟡 De licença: ${n}`,
  rateLine: (pct) => `📈 Frequência: ${pct}%`,
  absentHeading: '*Ausentes:*',
  leaveHeading: '*De licença:*',
  nobodyAbsent: '*Ninguém marcado como ausente* ✅',
  isThisCorrect: 'Está correto?',
  replyYes: 'Responda *"sim"* para confirmar e gerar o Excel',
  replyEdit: 'Responda *"editar"* para fazer alterações',
  replyCancel: 'Responda *"cancelar"* para recomeçar',
  noVerification: `Nenhuma confirmação pendente. ${START}`,
  generatingExcel: 'Ótimo! Gerando seu arquivo Excel de chamada...',
  invalidVerification: 'Responda "sim" para confirmar, "editar" para fazer alterações ou "cancelar" para recomeçar.',
  sessionCancelled: `Chamada cancelada. ${RESTART}`,
  sessionCompleted: 'Chamada registrada com sucesso!',

  // ── attendance-entry.service.js ───────────────────────────────────────────
  dateFuture: 'Esse dia está no futuro — a chamada só pode ser feita para hoje ou um dia anterior.',
  dateTooOld: (maxBack) => `Esse dia foi há mais de ${maxBack} dias, longe demais para corrigir aqui.`,
  dateUnreadable: 'Não consegui entender essa data. Tente "presença ontem", "presença 30/09" ou "presença 2026-09-30".',
  markAttendanceButton: 'Fazer chamada',
  setUpClassButton: 'Configurar turma',
  classFallback: 'Turma',
  markingHeaderStaff: (name) => `📋 Chamada da equipe — ${name}`,
  markingHeaderClass: (name) => `📋 Chamada — ${name}`,
  setupHeader: '📋 Configurar turma',
  formUnavailable: 'O formulário de chamada não está disponível neste canal. '
    + 'Responda *1* para fazer a chamada por voz, ou *3* se todos estiverem presentes.',
  saveError: (error) => `Desculpe, houve um erro ao salvar sua chamada: ${error}\n\n`
    + 'Envie "attendance" ou "presença" para tentar de novo.',
  deliveryError: 'Desculpe, algo deu errado ao enviar seu arquivo de chamada. '
    + 'Envie "attendance" ou "presença" para tentar de novo.',
  promptVoice: 'Envie uma *mensagem de voz* com a chamada.\n\nOu responda "2" para marcar tocando.',
  timedOut: 'Sua chamada anterior expirou. Envie "attendance" ou "presença" para começar uma nova.',
  processing: 'Sua chamada está sendo processada. Aguarde um momento...',
  unknownState: `Algo deu errado com a chamada. ${RESTART}`,
  triggerError: 'Desculpe, algo deu errado. Tente de novo.',

  // ── attendance-delivery.service.js ────────────────────────────────────────
  notSentOnChannel: 'Sua chamada foi salva, mas o arquivo de registro não pôde ser enviado neste canal.',
  monthlyTitle: '📋 *Registro mensal de frequência*',
  monthYear: (month, year) => `${MONTH_NAMES_PT_BR[month - 1]} de ${year}`,
  dayUpdated: (date) => `${date} — atualizado:`,
  monthlyFooter: 'Este arquivo traz o mês inteiro até agora — a cópia mais nova substitui a anterior.',
  captionTitle: (name) => `📋 *Chamada - ${name}*`,
  fileReady: 'Seu arquivo de chamada está pronto!',

  // ── handlers/attendance-flow.handler.js ───────────────────────────────────
  recordedTitle: '*Chamada registrada*',
  schoolLine: (name) => `Escola: ${name}`,
  classLine: (name) => `Turma: ${name}`,
  totalLine: (n) => `Total: ${n}`,
  presentLine: (n) => `Presentes: ${n}`,
  absentLine: (n) => `Ausentes: ${n}`,
  leaveLine: (n) => `De licença: ${n}`,
  rateLineFlow: (rate) => `Frequência: ${rate}`,
  excelGenerating: 'Seu arquivo Excel está sendo gerado...',
  classNameRequired: 'O nome da turma é obrigatório',
  invalidAcademicYear: 'Formato de ano letivo inválido',
  academicYearConsecutive: 'O ano letivo deve ter anos consecutivos',
  studentListRequired: 'A lista de estudantes é obrigatória',
  invalidFlowResponse: 'Resposta do formulário inválida',
  createClassFailed: 'Não foi possível criar a turma',
  parseStudentsFailed: 'Não consegui ler nenhum nome de estudante. '
    + 'Envie um estudante por linha (ex.: "Ana Souza" ou "João Pereira")',
  addStudentsFailed: (error) => `Não foi possível adicionar os estudantes: ${error}`,
  staffNeedsHead: 'A chamada da equipe é feita pela direção escolar vinculada a uma escola.',
  fetchStudentsFailed: 'Não foi possível carregar os estudantes',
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
