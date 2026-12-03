'use strict';
/**
 * Fixed Brazilian Portuguese copy for the reading assessment.
 *
 * The operational messages (instructions, "analysing", errors, question
 * labels, the results message) are fixed text on a pt-BR assessment instead of
 * an LLM call: deterministic, instant, and never in English. Creative content
 * (passages, the diagnostic summary, the voice script) stays LLM-written,
 * pinned to pt-BR.
 *
 * "menu" is how a teacher (re)starts the assessment: Element swallows "/"
 * commands, and "menu" is a bare command word on every channel.
 *
 * Pure: strings and small formatters only.
 */

const PASSAGE_TYPE_LABELS = Object.freeze({
  letters: 'Letras',
  words: 'Palavras',
  sentences: 'Frases',
  paragraph: 'Parágrafo',
  story: 'História',
});

/** Level names as they appear inside a sentence ("o nível de ..."). */
const LEVEL_NAMES = Object.freeze({
  letters: 'reconhecimento de letras',
  words: 'leitura de palavras',
  sentences: 'leitura de frases',
  paragraph: 'leitura de parágrafo',
  story: 'leitura de história',
});

const QUESTION_TYPE_LABELS = Object.freeze({
  literal: 'literal',
  inferential: 'inferencial',
  vocabulary: 'vocabulário',
  categorization: 'categorização',
  receptive: 'vocabulário receptivo',
  productive: 'vocabulário produtivo',
});

/** Semantic categories of the word-level comprehension question. */
const WORD_CATEGORIES = Object.freeze({
  animals: 'animais',
  objects: 'objetos',
  actions: 'ações',
  nature: 'natureza',
  food: 'alimentos',
  body_parts: 'partes do corpo',
  colors: 'cores',
  other: 'outros assuntos',
});

/** Words a teacher sends to end an assessment early. */
const FINISH_COMMANDS = Object.freeze(['pronto', 'terminar', 'terminei', 'encerrar', 'acabou', 'fim', 'parar']);

const RESTART_HINT = 'Para começar de novo, envie "menu" e escolha Avaliação de leitura.';

const MESSAGES = Object.freeze({
  passageInstructions: Object.freeze({
    letters: 'Mostre esta grade de letras para o estudante. Peça que diga em voz alta o nome de cada letra, '
      + 'da esquerda para a direita, começando pela linha 1, no alto. As setas (1→, 2→…) mostram a direção de cada linha. '
      + 'Grave a leitura como mensagem de voz e envie aqui nesta conversa. Incentive sem corrigir durante a leitura!',
    words: 'Mostre esta lista de palavras para o estudante. Peça que leia em voz alta, linha por linha, '
      + 'da esquerda para a direita. Grave a leitura como mensagem de voz e envie aqui nesta conversa. '
      + 'Incentive sem corrigir durante a leitura!',
    text: 'Mostre este texto para o estudante e peça que leia em voz alta, no seu próprio ritmo. '
      + 'Grave a leitura como mensagem de voz e envie aqui nesta conversa. Incentive sem corrigir durante a leitura!',
  }),
  passageFailed: `Desculpe, não consegui preparar o texto de leitura agora. ${RESTART_HINT}`,
  analyzing: (student) => `Recebi o áudio! Estou analisando a leitura de ${student || 'seu estudante'}. Isso leva de 3 a 5 minutos.`,
  analysisFailed: 'Desculpe, não consegui analisar esta leitura. A gravação não se perdeu: você pode enviá-la de novo, '
    + 'ou começar outra vez enviando "menu" e escolhendo Avaliação de leitura.',
  assessmentExpired: `Esta avaliação de leitura já está sendo processada ou expirou. ${RESTART_HINT}`,
  setupFailed: `Desculpe, algo deu errado ao preparar a avaliação de leitura. ${RESTART_HINT}`,
  reportFailed: `Registrei todas as respostas, mas houve um erro ao gerar o relatório. ${RESTART_HINT}`,
  noComprehensionFlow: `Não encontrei uma avaliação de leitura em andamento. ${RESTART_HINT}`,
  flowSendFailed: 'Não consegui abrir a avaliação de leitura agora. Tente de novo em instantes, ou envie "menu".',
  notConfigured: 'A avaliação de leitura ainda não está configurada aqui. Envie "menu" para ver o que mais eu posso fazer.',
  comprehensionIntro: (count) => `Ótima leitura! Agora vamos ver a compreensão: vou fazer ${count} perguntas sobre o texto. `
    + 'O estudante pode responder por áudio ou por escrito, em português.',
  comprehensionIntroWords: 'Ótima leitura! Agora vamos ver se o estudante entende as palavras: vou fazer 3 perguntas. '
    + 'Ele pode responder por áudio, por escrito ou escolhendo o número da opção.',
  questionLabel: (n, total) => `Pergunta ${n}/${total}: `,
  vocabCorrect: '✅ Correto!',
  vocabWrong: (expected) => `❌ A resposta certa era ${expected}.`,
  autoWelcome: 'Esta é uma avaliação adaptativa: ela encontra o nível de leitura do estudante. Vamos começar com uma história. '
    + 'Peça que leia o melhor que puder — o nível se ajusta conforme o desempenho.',
});

/** The invitation a channel with real Flows shows before the setup form. */
const FLOW_INVITE = Object.freeze({
  header: '📚 Avaliação de leitura',
  body: 'Vamos preparar uma avaliação de leitura para o seu estudante. Ela mede a fluência leitora e, se você quiser, a compreensão.',
  footer: 'Leva de 5 a 10 minutos',
  buttonText: 'Começar avaliação',
});

/**
 * The results message sent with the report.
 * @param {{teacherName?: string, studentName?: string, metricLabel: string, score: number,
 *   accuracy: number, profileLabel?: string}} args
 * @returns {string}
 */
function completionMessage({ teacherName, studentName, metricLabel, score, accuracy, profileLabel }) {
  const greeting = teacherName ? `Olá, ${teacherName}! ` : 'Olá! ';
  const profile = profileLabel ? ` Perfil de leitor mais próximo (referência CAEd, 2º ano): ${profileLabel}.` : '';
  return `${greeting}A avaliação de leitura de ${studentName || 'seu estudante'} está pronta. `
    + `Resultado: ${Math.round(Number(score) || 0)} ${metricLabel} e ${Math.round(Number(accuracy) || 0)}% de precisão.${profile} `
    + 'No relatório em PDF você encontra os detalhes e as recomendações.';
}

/**
 * EGRA comprehension labels (score >= 80 / 60–79 / < 60), in Portuguese.
 * Same colours as the English labels.
 * @param {number} score percent
 * @returns {{label: string, color: string, description: string}}
 */
function comprehensionStatus(score) {
  if (score >= 80) {
    return { label: 'Compreensão excelente', color: '#10B981', description: 'O estudante demonstra ótima compreensão do texto.' };
  }
  if (score >= 60) {
    return { label: 'Boa compreensão', color: '#F59E0B', description: 'O estudante compreende o texto, com espaço para avançar.' };
  }
  return { label: 'Precisa de apoio', color: '#EF4444', description: 'O estudante precisa de apoio adicional na compreensão leitora.' };
}

/** EGRA grade benchmarks of comprehension.service#calculateBenchmarkStatus, in Portuguese. */
const COMPREHENSION_BENCHMARK = Object.freeze({
  urgent_intervention: Object.freeze({ label: 'Precisa de intervenção urgente', description: 'O estudante tem dificuldade para compreender o texto. Precisa de apoio intensivo em decodificação e vocabulário.' }),
  below_benchmark: Object.freeze({ label: 'Abaixo do esperado', description: 'O estudante compreende parte do texto, mas precisa de mediação e prática direcionada.' }),
  at_benchmark: Object.freeze({ label: 'No nível esperado', description: 'O estudante demonstra compreensão adequada para o ano.' }),
  above_benchmark: Object.freeze({ label: 'Acima do esperado', description: 'O estudante mostra ótima compreensão, inclusive inferencial.' }),
});

/** "2º ano", or "Educação Infantil" for level 0. */
function gradeLabel(grade) {
  const n = Number(grade);
  if (!Number.isFinite(n) || n <= 0) return 'Educação Infantil';
  return `${n}º ano`;
}

module.exports = {
  PASSAGE_TYPE_LABELS,
  LEVEL_NAMES,
  QUESTION_TYPE_LABELS,
  WORD_CATEGORIES,
  FINISH_COMMANDS,
  MESSAGES,
  FLOW_INVITE,
  COMPREHENSION_BENCHMARK,
  completionMessage,
  comprehensionStatus,
  gradeLabel,
};
