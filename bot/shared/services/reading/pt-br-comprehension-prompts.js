'use strict';
/**
 * Brazilian Portuguese (pt-BR) comprehension prompts: question generation,
 * answer scoring and teacher guidance, each pinned to language code "pt-BR".
 * The question `type` ids stay the English ones ('literal', 'inferential',
 * 'vocabulary') because downstream code counts by them; only the text the
 * teacher sees is Portuguese.
 *
 * Pure: strings only.
 */

const { languagePin, PT_BR } = require('./reading-language');
const { QUESTION_TYPE_LABELS, gradeLabel } = require('./pt-br-reading-copy');

/**
 * @param {string} passageText
 * @param {number} gradeLevel
 * @returns {string}
 */
function questionsPrompt(passageText, gradeLevel) {
  return `Você é especialista em avaliação de leitura nos anos iniciais (metodologia EGRA). Crie EXATAMENTE 5 perguntas de compreensão sobre o texto abaixo, em português do Brasil.

**Texto** (${gradeLabel(gradeLevel)}):
${passageText}

**Perguntas**:
1. Pergunta 1: literal (informação explícita no texto) — "type": "literal"
2. Pergunta 2: literal — "type": "literal"
3. Pergunta 3: inferencial (exige raciocinar além do texto) — "type": "inferential"
4. Pergunta 4: inferencial — "type": "inferential"
5. Pergunta 5: vocabulário (sentido de uma palavra pelo contexto) — "type": "vocabulary"

**Formato** (JSON):
{
  "questions": [
    { "id": 1, "type": "literal", "question": "...", "expected_answer": "...", "acceptable_variations": ["...", "..."] }
  ]
}

**Importante**:
- Perguntas respondíveis a partir do texto, com linguagem adequada à idade
- Respostas esperadas CURTAS (1 a 2 frases), com variações aceitáveis (sinônimos, paráfrases)
- Mantenha os valores de "type" exatamente como indicado (em inglês)

Responda SOMENTE com JSON válido, sem blocos de código.${languagePin(PT_BR)}`;
}

/**
 * @param {object} questionData question with expected answer
 * @param {string} studentAnswer
 * @param {'typed'|'voice'} source
 * @returns {string}
 */
function evaluationPrompt(questionData, studentAnswer, source) {
  const variations = (questionData.acceptable_variations || []).join(', ') || '—';
  const productive = questionData.type === 'productive' && questionData.targetWord
    ? `\n- Esta pergunta pede uma frase com a palavra "${questionData.targetWord}": está correta se for uma frase com sentido que usa a palavra.`
    : '';
  return `Você está avaliando a resposta de uma criança brasileira a uma pergunta de compreensão leitora.

**Pergunta**: ${questionData.question}

**Resposta esperada**: ${questionData.expected_answer || '—'}

**Variações aceitáveis**: ${variations}

**Resposta do estudante** (${source === 'voice' ? 'transcrita de áudio' : 'digitada'}): "${studentAnswer}"

**Critérios**:
- A criança responde em português do Brasil, com linguagem oral e informal
- Avalie o SENTIDO, não as palavras exatas; aceite expressões equivalentes e sinônimos${source === 'voice' ? '\n- Releve pequenos erros da transcrição automática' : ''}${productive}

Responda em JSON:
{
  "correct": true/false,
  "confidence": 0.0-1.0,
  "explanation": "motivo da avaliação em uma frase, em português"
}${languagePin(PT_BR)}`;
}

/**
 * @param {object} analysis {correctAnswers, totalQuestions, benchmarkStatus, answers}
 * @param {{literal: string, inferential: string, vocabulary: string}} tallies "x/y" per type
 * @returns {string}
 */
function guidancePrompt(analysis, tallies) {
  const pct = analysis.totalQuestions ? Math.round((analysis.correctAnswers / analysis.totalQuestions) * 100) : 0;
  const lines = analysis.answers.map((a) => `- ${a.correct ? '✅' : '❌'} (${QUESTION_TYPE_LABELS[a.questionType] || a.questionType}): "${a.question}" → resposta: "${a.studentAnswer}"`);
  return `Você é especialista em leitura e orienta uma professora sobre a avaliação de compreensão de um estudante.

**Resultados**:
- Total: ${analysis.correctAnswers}/${analysis.totalQuestions} (${pct}%)
- Perguntas literais: ${tallies.literal}
- Perguntas inferenciais: ${tallies.inferential}
- Perguntas de vocabulário: ${tallies.vocabulary}
- Situação: ${analysis.benchmarkStatus.label}

**Detalhamento**:
${lines.join('\n')}

Escreva um parágrafo curto e prático (3 a 4 frases) para a professora:
1. Quais habilidades de compreensão estão fortes e quais precisam de apoio
2. O que isso indica sobre o desenvolvimento leitor do estudante
3. 2 ou 3 atividades práticas para a sala de aula

Seja breve, acolhedor e focado em próximos passos.${languagePin(PT_BR)}`;
}

module.exports = { questionsPrompt, evaluationPrompt, guidancePrompt };
