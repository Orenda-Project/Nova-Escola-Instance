'use strict';
/**
 * The coaching report is drawn by the renderer its framework is registered to
 * (report-renderers/renderer-registry.js): OECD/HOTS/TEACH/FICO/MEWAKA all use
 * the hero image. Only the MEWAKA transformer stamped `framework` on its
 * reportData, so an OECD report reached the registry as "undefined" and was
 * always drawn by the English PDFKit fallback — even with Chromium installed.
 */
jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn(), logError: jest.fn() }));
const mockQuery = new Proxy({}, { get: (_, k) => (k === 'then' ? (res) => res({ count: 0, data: null, error: null }) : () => mockQuery) });
jest.mock("../../bot/shared/config/supabase", () => ({ from: () => mockQuery }));
jest.mock('../../bot/shared/services/coaching/report-transformers/report-transformer-dispatch', () => ({
  getReportTransformer: () => () => ({ teacherName: 'Musha', goals: [] }), // like the OECD transformer: no `framework`
}));
const mockGenerateReport = jest.fn(async () => Buffer.from([0x89, 0x50, 0x4e, 0x47]));
jest.mock('../../bot/shared/services/pdf-report.service', () => ({ generateClassroomObservationReport: mockGenerateReport }));

const ReportGenerator = require('../../bot/shared/services/coaching/report-generator.service');

test('the report data carries its framework, so the hero renderer is chosen', async () => {
  const session = { id: 'cs1', user_id: 'u1', users: { first_name: 'Musha', preferred_language: 'pt-BR' }, analysis_data: { framework: 'oecd' } };
  await ReportGenerator.generatePDFReport(session, 'Musha', { framework: 'oecd', scores: {} });
  const reportData = mockGenerateReport.mock.calls[0][0];
  expect(reportData.framework).toBe('oecd');
  expect(require('../../bot/shared/services/coaching/report-renderers/renderer-registry').getReportRenderer(reportData.framework).key).toBe('hero');
});
