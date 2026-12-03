'use strict';
/**
 * The Brazilian Portuguese (pt-BR) body of the reading-assessment report.
 *
 * Same cards and stylesheet as the English report (reading-report.template.js
 * owns the document and the CSS), with every label in Portuguese and the
 * verdict changed: instead of the English/Urdu benchmark range, percentile and
 * "on track", the closest CAEd-style reader profile, labelled as a reference
 * (config/caed-reader-profiles.js). Text is NFC so the bundled Lexend font
 * (Latin-1: á ã â à ç é ê í ó ô õ ú) draws each accented letter as one glyph.
 *
 * Pure: the caller passes the shared helpers in, so there is no require cycle.
 */

const { caedProfileFor, PROFILE_ORDER } = require('../config/caed-reader-profiles');
const { PASSAGE_TYPE_LABELS, QUESTION_TYPE_LABELS, gradeLabel } = require('../services/reading/pt-br-reading-copy');

const MAX_ERROR_EXAMPLES = 4;
const MAX_ANSWERS = 5;

/** Profile colour by rank: pré-leitor 1–2 red, 3–4 amber, iniciante blue, fluente green. */
const PROFILE_COLORS = Object.freeze(['var(--emerging)', 'var(--emerging)', 'var(--developing)', 'var(--developing)',
  'var(--proficient)', 'var(--excellent)']);

function fmtDatePt(iso) {
  const d = iso ? new Date(iso) : new Date();
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function profileFor(data) {
  return data.caedProfile || caedProfileFor({
    passageType: data.passageType, wcpm: data.wcpm, wordsCorrect: data.wordsCorrect, accuracy: data.accuracy,
  });
}

function makeEsc(escapeHtml) {
  return (value) => escapeHtml(value == null ? value : String(value).normalize('NFC'));
}

function metricOf(data) {
  return data.passageType === 'letters'
    ? { short: 'LCPM', long: 'Letras corretas por minuto (LCPM)', unit: 'letras' }
    : { short: 'PCPM', long: 'Palavras corretas por minuto (PCPM)', unit: 'palavras' };
}

function renderHeader(data, profile, { logoB64 }) {
  const subtitle = data.comprehension
    ? 'Avaliação da fluência leitora e da compreensão, feita com o Rumi'
    : 'Avaliação da fluência leitora, feita com o Rumi';
  const color = PROFILE_COLORS[PROFILE_ORDER.indexOf(profile.id)] || 'var(--secondary)';
  return `
<div class="header">
  <div class="header-left">
    ${logoB64 ? `<img src="data:image/png;base64,${logoB64}" alt="Rumi" class="header-logo">` : ''}
    <div class="header-text-block">
      <div class="header-title">Avaliação de leitura</div>
      <div class="header-subtitle">${subtitle}</div>
    </div>
  </div>
  <div class="header-right">
    <div class="header-wcpm-num">${Math.round(data.wcpm || 0)}</div>
    <div class="header-wcpm-label">${metricOf(data).short}</div>
    <div class="header-perf" style="color: ${color}">${profile.displayLabel}</div>
  </div>
</div>
<hr class="header-rule">`;
}

function renderStudentInfo(data, esc) {
  return `
<div class="card">
  <div class="grid-3">
    <div><div class="label">Estudante</div><div class="value">${esc(data.studentIdentifier || '—')}</div></div>
    <div><div class="label">Data</div><div class="value">${fmtDatePt(data.completedAt)}</div></div>
    <div></div>
    <div><div class="label">Ano de referência</div><div class="value">${gradeLabel(data.gradeLevel)}</div></div>
    <div><div class="label">Idioma</div><div class="value">Português</div></div>
    <div><div class="label">Tipo de texto</div><div class="value">${PASSAGE_TYPE_LABELS[data.passageType] || PASSAGE_TYPE_LABELS.story}</div></div>
    <div><div class="label">Professor(a)</div><div class="value">${esc(data.teacherName || '—')}</div></div>
  </div>
</div>`;
}

function renderPassage(data, esc) {
  if (data.passageType === 'words') {
    const words = String(data.passageText || '').split(/[\s\n,]+/).filter(Boolean);
    return `
<div class="section-heading">Texto lido</div>
<div class="card">
  <div class="passage passage-words" lang="pt-BR">
    ${words.map((w) => `<span class="passage-word">${esc(w)}</span>`).join('')}
  </div>
</div>`;
  }
  return `
<div class="section-heading">Texto lido</div>
<div class="card">
  <div class="passage" lang="pt-BR">${esc(data.passageText || '')}</div>
</div>`;
}

function renderFluency(data, { fmtTime }) {
  const metric = metricOf(data);
  const accuracyPct = Math.round(data.accuracy || 0);
  return `
<div class="section-heading">Fluência</div>
<div class="card">
  <div class="grid-3">
    <div><div class="label">${metric.long}</div><div class="fluency-bignum">${(data.wcpm || 0).toFixed(1).replace('.', ',')}</div></div>
    <div><div class="label">Precisão</div><div class="fluency-pct">${accuracyPct}%</div></div>
    <div><div class="label">Tempo de leitura</div><div class="fluency-time">${fmtTime(data.timeElapsed)}</div></div>
  </div>
  <div class="bar-wrap"><div class="bar-fill" style="width:${accuracyPct}%"></div></div>
  <div class="fluency-foot">${data.wordsCorrect || 0} corretas / ${data.totalWords || 0} ${metric.unit} no total</div>
</div>`;
}

function renderProfile(data, profile) {
  const metric = metricOf(data);
  const basis = `${Math.round(data.wcpm || 0)} ${metric.short} · ${Math.round(data.accuracy || 0)}% de precisão · `
    + `${(PASSAGE_TYPE_LABELS[data.passageType] || PASSAGE_TYPE_LABELS.story).toLowerCase()}`;
  const color = PROFILE_COLORS[PROFILE_ORDER.indexOf(profile.id)] || 'var(--secondary)';
  return `
<div class="section-heading">${profile.referenceLabel}</div>
<div class="card">
  <div class="grid-2" style="margin-bottom:8px">
    <div><div class="label">Perfil mais próximo</div><div class="benchmark-status" style="color:${color}">${profile.displayLabel}</div>
      <div class="comp-status-sub">${profile.description}</div></div>
    <div><div class="label">Base da estimativa</div><div class="benchmark-pct">${basis}</div></div>
  </div>
  ${profile.ceilingNote ? `<div class="comp-status-sub">${profile.ceilingNote}</div>` : ''}
  <div class="benchmark-foot">* Referência: ${profile.caveat}</div>
</div>`;
}

function errorLine(e, esc) {
  if (e.type === 'substitution') return `Trocou: leu "${esc(e.actual)}" em vez de "${esc(e.expected)}"`;
  if (e.type === 'insertion') return `Acrescentou: "${esc(e.word)}"`;
  return `Omitiu: "${esc(e.word)}"`;
}

function renderErrors(data, esc) {
  const errors = data.errors || [];
  const count = (type) => errors.filter((e) => e.type === type).length;
  const examples = errors.slice(0, MAX_ERROR_EXAMPLES);
  return `
<div class="section-heading">Análise de erros</div>
<div class="card">
  <div class="grid-4">
    <div><div class="label">Total de erros</div><div class="errors-bignum">${errors.length}</div></div>
    <div><div class="label">Omissões</div><div class="errors-num">${count('omission')}</div></div>
    <div><div class="label">Acréscimos</div><div class="errors-num">${count('insertion')}</div></div>
    <div><div class="label">Trocas</div><div class="errors-num">${count('substitution')}</div></div>
  </div>
  ${examples.length ? `<div class="label" style="margin-top:14px">Exemplos de erros</div>
  <ul class="errors-list">
    ${examples.map((e) => `<li>${errorLine(e, esc)}</li>`).join('')}
  </ul>` : ''}
</div>`;
}

function renderComprehension(data, esc) {
  const comp = data.comprehension;
  if (!comp) return '';
  const answers = comp.answers || [];
  const questions = comp.questions || [];
  const correct = comp.correctAnswers != null ? comp.correctAnswers : answers.filter((a) => a.correct).length;
  const total = comp.totalQuestions != null ? comp.totalQuestions : answers.length;
  const status = comp.benchmarkStatus || { label: '—', color: 'var(--secondary)', description: '' };
  return `
<div class="section-heading">Avaliação de compreensão</div>
<div class="card">
  <div class="grid-2 comp-header" style="margin-bottom:14px">
    <div>
      <div class="label">Respostas corretas</div>
      <div class="comp-bignum">${correct}/${total}</div>
      <div class="comp-pct">${Math.round(comp.score || 0)}%</div>
    </div>
    <div>
      <div class="label">Situação</div>
      <div class="comp-status" style="color:${status.color}">${esc(status.label)}</div>
      <div class="comp-status-sub">${esc(status.description || '')}</div>
    </div>
  </div>
  <div class="comp-breakdown-heading">Detalhamento das perguntas:</div>
  ${answers.slice(0, MAX_ANSWERS).map((ans, i) => {
    const q = questions[i] || {};
    const type = q.type || ans.questionType || 'literal';
    const ok = ans.correct;
    const expected = q.expected_answer || '';
    return `
      <div class="comp-q-row">
        <div class="comp-q-line">
          <span class="comp-icon" style="color:${ok ? 'var(--excellent)' : 'var(--emerging)'}">${ok ? '✓' : '✗'}</span>
          <span class="comp-q-num">P${i + 1}</span>
          <span class="comp-q-type">(${esc(QUESTION_TYPE_LABELS[type] || type)})</span>:
          <span class="comp-q-text">${esc(q.question || ans.question || '')}</span>
        </div>
        <div class="comp-student" style="color:${ok ? 'var(--excellent)' : 'var(--emerging)'}">Resposta: ${esc(ans.studentAnswer || ans.answer || '—')}</div>
        ${expected ? `<div class="comp-expected">Esperado: ${esc(expected)}</div>` : ''}
      </div>`;
  }).join('')}
</div>`;
}

function renderDiagnostic(data, esc) {
  return `
<div class="section-heading">Resumo diagnóstico e recomendações</div>
<div class="card">
  <div class="diag">${esc(data.diagnosticSummary || '—')}</div>
</div>`;
}

/**
 * @param {object} data report data (language 'pt-BR')
 * @param {{escapeHtml: Function, fmtTime: Function, logoB64: (string|null)}} helpers
 * @returns {string} the report body
 */
function renderPtBrReadingReportBody(data, helpers) {
  const esc = makeEsc(helpers.escapeHtml);
  const profile = profileFor(data);
  return [
    renderHeader(data, profile, helpers),
    renderStudentInfo(data, esc),
    renderPassage(data, esc),
    renderFluency(data, helpers),
    renderProfile(data, profile),
    renderErrors(data, esc),
    renderComprehension(data, esc),
    renderDiagnostic(data, esc),
    `<div class="footer">Gerado pelo Rumi • Apoio a professores • ${fmtDatePt(data.completedAt)}</div>`,
  ].join('\n');
}

module.exports = { renderPtBrReadingReportBody, fmtDatePt };
