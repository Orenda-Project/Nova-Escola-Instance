/**
 * Lesson Plan Template Service
 *
 * SINGLE SOURCE OF TRUTH for the text/Gamma lesson-plan framework.
 *
 * Before this service existed, the framework was defined THREE times inside
 * content.service.js `_generateGammaContent`, and the three copies disagreed:
 *   1. a ~70-line inline section list (## 1 … ## 9) in `inputText`,
 *   2. `numCards: 7` (a Gamma card-count knob), and
 *   3. `additionalInstructions` that said "Include all 9 sections".
 *
 * Customizers ("use our school's 5E model instead of the 9-section structure")
 * had to find and reconcile all three. Now they edit ONE file: this one.
 *
 * ── The framework ──────────────────────────────────────────────────────────
 * The lesson plan follows an evidence-based 9-section structure whose middle
 * five sections (4–8) ARE the 5E instructional model (Engage, Explore, Explain,
 * Elaborate, Evaluate), wrapped by Objectives/Overview/Materials up front and a
 * Differentiation section at the end. Sections 4–8 carry the 5E labels inline.
 *
 * ── numCards vs. section count (the resolved 7-vs-9 confusion) ───────────────
 * SECTION_COUNT (9) is how many `## N` headings the prompt asks Gamma to render
 * and what `additionalInstructions` references — these two MUST agree.
 *
 * `numCards` (7) is a SEPARATE Gamma knob: a soft hint for how many slide-cards
 * Gamma lays the document out across. It is intentionally NOT the section count
 * — Gamma groups the 9 sections onto ~7 cards. It is preserved at 7 to keep the
 * generated Gamma output byte-equivalent to the pre-extraction behavior.
 */

// The 9-section framework body. Sections 4–8 are the 5E model.
// This is the EXACT text previously inlined in content.service.js, verbatim.
const SECTIONS_BLOCK = `## 1. LEARNING OBJECTIVES & SUCCESS CRITERIA
- 2-3 clear, measurable learning objectives aligned with curriculum standards
- Student-friendly success criteria ("I can..." statements)
- Connection to prior knowledge and real-world applications

## 2. LESSON OVERVIEW
- Grade level and subject
- Duration (typically 40-60 minutes)
- Key concepts and vocabulary
- Prerequisites

## 3. MATERIALS & PREPARATION
- Required materials (emphasize low-cost, locally available resources)
- Teacher preparation steps
- Student handouts or worksheets needed
- Technology/digital resources (if applicable)

## 4. INTRODUCTION (ENGAGE) [8-10 minutes]
- Hook/attention-grabber to activate prior knowledge
- Essential question for the lesson
- Learning objectives shared with students
- Connection to students' lives and experiences

## 5. EXPLORATION/INVESTIGATION [15-20 minutes]
- Hands-on activity or investigation for students to explore the concept
- Guiding questions for teachers to ask
- What students should observe/discover
- Group work or pair work structures
- Common misconceptions to address

## 6. EXPLANATION/DIRECT INSTRUCTION [10-15 minutes]
- Clear, step-by-step explanation of key concepts
- Visual aids, diagrams, or models to use
- Examples and non-examples
- Vocabulary definitions with context
- Teacher modeling and think-aloud strategies

## 7. ELABORATION/GUIDED PRACTICE [10-15 minutes]
- Structured practice activities progressing from simple to complex
- Scaffolding strategies for struggling learners
- Extension challenges for advanced students
- Real-world application tasks
- Collaborative learning opportunities

## 8. EVALUATION/FORMATIVE ASSESSMENT [5-10 minutes]
- Formative assessment strategy (exit ticket, quick quiz, demonstration, etc.)
- Questions to check for understanding throughout the lesson
- Success criteria checklist
- Homework assignment (if applicable)
- Preview of next lesson

## 9. DIFFERENTIATION STRATEGIES
- Support for struggling learners (scaffolds, sentence frames, visual aids)
- Extensions for advanced students (depth, complexity, independent research)
- Language support for multilingual learners
- Modifications for students with special needs
- Alternative assessment options`;

// The same nine sections (4–8 the 5E model) in Brazilian Portuguese. Gamma
// keeps headings as given ("preserve" mode), so a pt-BR plan needs its own.
const SECTIONS_BLOCK_PT_BR = `## 1. OBJETIVOS DE APRENDIZAGEM E CRITÉRIOS DE SUCESSO
- 2 ou 3 objetivos de aprendizagem claros e mensuráveis, alinhados à BNCC
- Critérios de sucesso na voz do aluno (frases "Eu consigo...")
- Conexão com conhecimentos prévios e com situações do dia a dia

## 2. VISÃO GERAL DA AULA
- Ano escolar e componente curricular
- Duração (normalmente de 40 a 60 minutos)
- Conceitos-chave e vocabulário
- Pré-requisitos

## 3. MATERIAIS E PREPARAÇÃO
- Materiais necessários (de baixo custo e fáceis de encontrar)
- Etapas de preparação do professor
- Folhas de atividade ou fichas para os alunos
- Recursos digitais (se houver)

## 4. INTRODUÇÃO (ENGAJAMENTO) [8-10 minutos]
- Atividade de abertura para despertar o interesse e ativar conhecimentos prévios
- Pergunta norteadora da aula
- Objetivos de aprendizagem compartilhados com a turma
- Conexão com a vida e as experiências dos alunos

## 5. EXPLORAÇÃO/INVESTIGAÇÃO [15-20 minutos]
- Atividade prática ou investigação para os alunos explorarem o conceito
- Perguntas orientadoras para o professor fazer
- O que os alunos devem observar ou descobrir
- Organização em grupos ou duplas
- Equívocos comuns a abordar

## 6. EXPLICAÇÃO/INSTRUÇÃO DIRETA [10-15 minutos]
- Explicação clara, passo a passo, dos conceitos-chave
- Recursos visuais, esquemas ou modelos
- Exemplos e contraexemplos
- Definições de vocabulário em contexto
- Modelagem e "pensar em voz alta" pelo professor

## 7. APROFUNDAMENTO/PRÁTICA GUIADA [10-15 minutos]
- Atividades de prática do mais simples ao mais complexo
- Estratégias de apoio para quem tem mais dificuldade
- Desafios extras para quem avança mais rápido
- Tarefas de aplicação no dia a dia
- Oportunidades de aprendizagem colaborativa

## 8. AVALIAÇÃO FORMATIVA [5-10 minutos]
- Estratégia de avaliação formativa (bilhete de saída, quiz rápido, demonstração etc.)
- Perguntas para verificar a compreensão ao longo da aula
- Lista de verificação dos critérios de sucesso
- Tarefa de casa (se houver)
- Prévia da próxima aula

## 9. ESTRATÉGIAS DE DIFERENCIAÇÃO
- Apoio para alunos com dificuldade (andaimes, modelos de frase, recursos visuais)
- Ampliação para alunos avançados (profundidade, complexidade, pesquisa)
- Apoio linguístico para alunos que estão aprendendo português
- Adaptações para alunos com deficiência
- Formas alternativas de avaliação`;

const FRAMEWORK_TRAILER_PT_BR = `Ao longo de todo o plano, inclua:
- Exemplos de falas do professor
- Frases de transição entre as atividades
- O tempo previsto para cada seção
- Estratégias de perguntas (abertas, de aprofundamento, tempo de espera)
- Dicas de gestão de sala para turmas grandes e heterogêneas
- Momentos de verificação da aprendizagem

Faça um plano prático, detalhado e pronto para usar, por professores com qualquer nível de experiência.`;

// How many `## N` sections the framework above defines. Single source for the
// number quoted in additionalInstructions — derived, not hardcoded a 2nd time.
const SECTION_COUNT = (SECTIONS_BLOCK.match(/^## \d+\./gm) || []).length;

// Gamma slide-card layout hint (NOT the section count). See header note.
const NUM_CARDS = 7;

// The trailing instructional block appended after the section list. Verbatim.
const FRAMEWORK_TRAILER = `Throughout the lesson plan, include:
- Specific dialogue examples for teachers
- Transition phrases between activities
- Time allocations for each section
- Questioning strategies (open-ended, probing, wait time)
- Classroom management tips for large/mixed-ability classes
- Formative assessment checkpoints

Make this practical, detailed, and immediately usable by teachers with varying experience levels.`;

/** Per-language framework text; a language not listed uses the English one. */
const FRAMEWORKS = {
  default: {
    sections: SECTIONS_BLOCK,
    trailer: FRAMEWORK_TRAILER,
    lead: (context) => `This lesson plan should follow evidence-based pedagogical frameworks and be suitable for teachers in ${context} classrooms (mixed-ability, limited resources). Structure the plan with these sections:`,
    instructions: (count) => `Maintain the exact structure and formatting provided in the prompt. `
      + `Include all ${count} sections with clear headings. `
      + `Preserve all bullet points, time allocations, and instructional details. `
      + `Do not summarize or condense the content.`,
  },
  'pt-BR': {
    sections: SECTIONS_BLOCK_PT_BR,
    trailer: FRAMEWORK_TRAILER_PT_BR,
    lead: () => 'Este plano de aula deve seguir referenciais pedagógicos baseados em evidências e servir a professores de escolas públicas brasileiras (turmas heterogêneas, poucos recursos). Organize o plano nestas seções:',
    instructions: (count) => 'Escreva todos os títulos e todo o texto em português do Brasil. '
      + 'Mantenha exatamente a estrutura e a formatação do pedido. '
      + `Inclua todas as ${count} seções, com títulos claros. `
      + 'Preserve todos os tópicos, tempos e detalhes das atividades. '
      + 'Não resuma nem condense o conteúdo.',
  },
};

/**
 * Build the lesson-plan prompt pieces from the single framework source.
 *
 * @param {object} [params]
 * @param {string} [params.language]  Language code (reserved for future
 *        per-language framework tweaks; the section framework is currently
 *        language-agnostic — the language-specific intro/suffix are owned by
 *        gamma-languages.config and applied by the caller).
 * @param {number|string} [params.grade]    Reserved; not yet woven into the
 *        framework body (grade calibration is a separate, pic-LP-only path).
 * @param {string} [params.subject]          Reserved; see grade.
 * @returns {{ inputText: string, numCards: number, additionalInstructions: string, sectionCount: number }}
 *   - inputText: the framework body to embed in the Gamma document prompt
 *     (the section list + the reinforcement trailer).
 *   - numCards: Gamma card-layout hint (7).
 *   - additionalInstructions: the "preserve structure, include all N sections"
 *     instruction, with N sourced from SECTION_COUNT (no hardcoded 2nd copy).
 *   - sectionCount: SECTION_COUNT (9), exposed for tests/consumers.
 */
function buildLessonPlanPrompt({ language, grade, subject } = {}) {
  const { classroomContextFor } = require('./pedagogy/lp-localization.service');
  const context = classroomContextFor(language); // e.g. 'Pakistani', 'Indian', 'local'
  const framework = FRAMEWORKS[language] || FRAMEWORKS.default;
  const inputText = `${framework.lead(context)}

${framework.sections}

${framework.trailer}`;

  return {
    inputText,
    numCards: NUM_CARDS,
    additionalInstructions: framework.instructions(SECTION_COUNT),
    sectionCount: SECTION_COUNT,
  };
}

module.exports = {
  buildLessonPlanPrompt,
  SECTION_COUNT,
  NUM_CARDS,
};
