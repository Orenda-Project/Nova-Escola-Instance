'use strict';
/**
 * The reading report's file name follows the Portuguese convention used for
 * lesson plans on a pt-BR assessment (ASCII-folded, Portuguese prefix), and is
 * unchanged for English and Urdu.
 */

const { readingReportFilename } = require('../../bot/shared/services/lesson-plan-filename');

const DATE = new Date(2026, 11, 3); // 3 Dec 2026, local time

describe('readingReportFilename', () => {
  test('pt-BR: Portuguese prefix, accents folded, date DDMMYYYY', () => {
    expect(readingReportFilename({ studentName: 'João Conceição', withComprehension: false, date: DATE }, 'pt-BR'))
      .toBe('Avaliacao_de_leitura_Fluencia_Joao_Conceicao_03122026.pdf');
    expect(readingReportFilename({ studentName: 'Ana Lúcia', withComprehension: true, date: DATE }, 'pt-BR'))
      .toBe('Avaliacao_de_leitura_Fluencia_e_compreensao_Ana_Lucia_03122026.pdf');
  });

  test('pt-BR without a name still reads as Portuguese', () => {
    expect(readingReportFilename({ studentName: '', withComprehension: false, date: DATE }, 'pt-BR'))
      .toBe('Avaliacao_de_leitura_Fluencia_Estudante_03122026.pdf');
  });

  test('English and Urdu keep the original name byte for byte', () => {
    expect(readingReportFilename({ studentName: 'Ali Khan', withComprehension: false, date: DATE }, 'en'))
      .toBe('Fluency_Only_Ali Khan_03122026.pdf');
    expect(readingReportFilename({ studentName: 'Ali Khan', withComprehension: true, date: DATE }, 'ur'))
      .toBe('Fluency_Comprehension_Ali Khan_03122026.pdf');
    expect(readingReportFilename({ studentName: '', withComprehension: false, date: DATE }, 'en'))
      .toBe('Fluency_Only_Student_03122026.pdf');
  });
});
