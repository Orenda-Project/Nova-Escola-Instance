'use strict';
/**
 * The Brazilian Portuguese (pt-BR) voice-feedback script prompts.
 *
 * Built on the CAEd-style reader profile (labelled as a reference) instead of
 * the English/Urdu benchmark range and "on track"; the reading errors come from
 * the word alignment, the strengths/improvements from the pt-BR pronunciation
 * analysis. The script is spoken by the TTS gateway with language 'pt-BR'.
 *
 * Pure: strings only.
 */

const { caedProfileFor, CAED_REFERENCE_LABEL } = require('../../config/caed-reader-profiles');
const { languagePin, PT_BR } = require('./reading-language');
const { PASSAGE_TYPE_LABELS } = require('./pt-br-reading-copy');

const MAX_ERRORS = 4;

function errorLine(e) {
  if (e.type === 'substitution') return `- leu "${e.actual}" em vez de "${e.expected}"`;
  if (e.type === 'insertion') return `- acrescentou a palavra "${e.word}"`;
  if (e.type === 'omission') return `- pulou a palavra "${e.word}"`;
  return null;
}

/** The system message: who speaks to whom, in Portuguese. */
function systemPrompt(teacherName, studentName) {
  return `Você é o Rumi, um coach de leitura acolhedor. Escreva roteiros de áudio curtos e naturais, em português do Brasil, com no máximo 60 segundos (150 a 180 palavras).

Regras de tratamento:
- Você fala COM a professora ou o professor (${teacherName}), SOBRE o estudante (${studentName})
- Nunca fale diretamente com o estudante
- Use "você" só para a professora; para o estudante, use o nome dele${languagePin(PT_BR)}`;
}

/**
 * @param {object} assessment reading_assessments row (language 'pt-BR')
 * @param {string} teacherName
 * @param {string} studentName
 * @returns {string} the user prompt
 */
function scriptPrompt(assessment, teacherName, studentName) {
  const profile = caedProfileFor({
    passageType: assessment.passage_type,
    wcpm: assessment.wcpm,
    wordsCorrect: assessment.words_correct,
    accuracy: assessment.accuracy_percentage,
  });
  const metric = assessment.passage_type === 'letters' ? 'letras corretas por minuto' : 'palavras corretas por minuto';
  const wcpm = Math.round((Number(assessment.wcpm) || 0) * 10) / 10;
  const accuracy = Math.round(Number(assessment.accuracy_percentage) || 0);
  const errors = (assessment.errors || []).map(errorLine).filter(Boolean).slice(0, MAX_ERRORS);
  const pron = assessment.pronunciation_data || {};
  const comp = assessment.comprehension_score !== null && assessment.comprehension_score !== undefined
    ? `\n- Compreensão: ${assessment.comprehension_analysis?.correctAnswers ?? 0}/${assessment.comprehension_analysis?.totalQuestions ?? 5} (${Math.round(assessment.comprehension_score)}%) — ${assessment.comprehension_analysis?.benchmarkStatus?.label || ''}`
    : '';

  return `Escreva o roteiro de um áudio de retorno para ${teacherName} sobre a leitura de ${studentName}.

**Resultado**:
- Texto lido: ${PASSAGE_TYPE_LABELS[assessment.passage_type] || assessment.passage_type}
- Fluência: ${wcpm} ${metric}, com ${accuracy}% de precisão
- ${CAED_REFERENCE_LABEL}: ${profile.displayLabel} (${profile.description})${profile.ceilingNote ? `\n- Observação: ${profile.ceilingNote}` : ''}${comp}

**Erros de leitura** (${errors.length ? 'os principais' : 'nenhum'}):
${errors.length ? errors.join('\n') : '- Nenhum erro de palavra encontrado.'}
${(pron.strengths || []).length ? `\n**Pontos fortes**: ${pron.strengths.join('; ')}` : ''}${(pron.improvements || []).length ? `\n**A desenvolver**: ${pron.improvements.join('; ')}` : ''}

**O roteiro deve**:
1. Cumprimentar ${teacherName} e dizer que é o retorno da leitura de ${studentName}
2. Dizer a fluência e a precisão, e o perfil de leitor como referência (não como nota oficial)
3. ${errors.length ? 'Comentar até 3 erros: o que foi lido e a forma certa, com uma dica breve de como trabalhar' : 'Celebrar a leitura sem erros e sugerir como ganhar ritmo e expressividade'}
4. ${comp ? 'Comentar brevemente a compreensão e sugerir 1 atividade' : 'Sugerir 1 ou 2 atividades práticas (leitura repetida, leitura em eco, leitura compartilhada)'}
5. Terminar com uma frase de incentivo

**Restrições**: no máximo 60 segundos (150 a 180 palavras); fala natural, sem marcações, sem emojis, sem colchetes; não fale em percentil nem em faixa de pontuação esperada.${languagePin(PT_BR)}`;
}

module.exports = { systemPrompt, scriptPrompt };
