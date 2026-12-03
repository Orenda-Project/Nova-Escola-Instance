'use strict';
/**
 * The PDFKit fallback renderer is English-only and benchmark-based. A pt-BR
 * report never falls back to it: a failed HTML render fails the report, and
 * the teacher gets the Portuguese "could not analyse" message instead of an
 * English PDF. English and Urdu keep the fallback.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
jest.mock('../../bot/shared/services/llm-client', () => ({ getClient: () => ({}) }));
jest.mock('../../bot/shared/utils/html-to-pdf', () => ({ htmlToPdf: jest.fn(async () => { throw new Error('Chromium not installed'); }) }));

const ReportService = require('../../bot/shared/services/reading/report.service');

const DATA = { studentIdentifier: 'Ana', language: 'pt-BR', passageType: 'story', passageText: 'A avó.', wcpm: 50, accuracy: 90, errors: [] };

afterEach(() => jest.restoreAllMocks());

describe('reading report fallback', () => {
  test('pt-BR does not fall back to the English PDFKit renderer', async () => {
    const pdfkit = jest.spyOn(ReportService, '_generateReadingReportPdfKit').mockResolvedValue(Buffer.from('en'));
    await expect(ReportService.generateReadingAssessmentReport(DATA)).rejects.toThrow('Chromium not installed');
    expect(pdfkit).not.toHaveBeenCalled();
  });

  test('English still falls back', async () => {
    const pdfkit = jest.spyOn(ReportService, '_generateReadingReportPdfKit').mockResolvedValue(Buffer.from('en'));
    await expect(ReportService.generateReadingAssessmentReport({ ...DATA, language: 'en' })).resolves.toEqual(Buffer.from('en'));
    expect(pdfkit).toHaveBeenCalled();
  });
});
