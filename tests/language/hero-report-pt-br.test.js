'use strict';
/**
 * The coaching report image a pt-BR teacher receives. Its headings, goal
 * names, "marks" word and trend dates were drawn in English (text inside an
 * image — the outbound guard cannot reach it), and the OECD headline read a
 * field the OECD scorer never writes, so it showed 0%.
 */
const { buildScoreViewModel } = require('../../bot/shared/services/coaching/report-v2/score-adapter.service');
const { buildHeroReportHtml, buildReportCaption } = require('../../bot/shared/services/coaching/report-v2/hero-report.template');

const OECD = {
  framework: 'oecd',
  scores: { goal1_total: 10, goal2_total: 8, goal3_total: 9, goal4_total: 7, goal5_total: 6, overall_marks: 40, max_marks: 60, percentage: 66.7 },
};

describe('OECD score view model', () => {
  test('the headline comes from what the OECD scorer writes', () => {
    const vm = buildScoreViewModel(OECD, { language: 'en' });
    expect(vm.overall).toBe(67);
    expect(vm.marks).toBe(40);
    expect(vm.max).toBe(60);
  });

  test('pt-BR: goal names are Portuguese', () => {
    const names = buildScoreViewModel(OECD, { language: 'pt-BR' }).groups.map((g) => g.name);
    expect(names).toEqual(['Avaliação formativa e feedback', 'Engajamento dos estudantes', 'Qualidade do conteúdo', 'Interação em sala de aula', 'Gestão da sala de aula']);
  });

  test('English names are unchanged', () => {
    expect(buildScoreViewModel(OECD, { language: 'en' }).groups[0].name).toBe('Formative Assessment & Feedback');
  });
});

describe('hero report chrome', () => {
  const vm = {
    language: 'pt-BR', teacherName: 'Musha', date: '02/12/2026', topic: 'Frações',
    score: { overall: 67, marks: 40, max: 60 }, groups: buildScoreViewModel(OECD, { language: 'pt-BR' }).groups,
    narrative: {}, moments: [], trend: [{ date: '2026-11-02', pct: 50 }, { date: '2026-12-02', pct: 67 }],
  };

  test('pt-BR: headings, marks word and trend months are Portuguese', () => {
    const html = buildHeroReportHtml(vm);
    expect(html).toMatch(/Suas pontuações · esta aula/);
    expect(html).toMatch(/40\/60 pontos/);
    expect(html).toMatch(/2 dez/);
    expect(html).not.toMatch(/Your scores|A celebration|Made just for you| marks|\bDec\b/);
  });

  test('pt-BR: the caption is Portuguese', () => {
    expect(buildReportCaption(vm)).toMatch(/^📋 Seu relatório de coaching · Frações/);
  });
});
