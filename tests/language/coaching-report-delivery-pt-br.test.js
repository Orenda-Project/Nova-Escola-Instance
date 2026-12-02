'use strict';
/**
 * Delivering the coaching report to a pt-BR teacher. The "report is ready"
 * line was always English (the language was never passed), the report IMAGE
 * went out named "Classroom Observation_….pdf" (Element showed a broken PDF and
 * dropped it as a file), and the report stage read the language from the
 * transcript ('pt'), which no copy table has.
 */
const fs = require('fs');
const path = require('path');

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn(), logWarn: jest.fn(), logError: jest.fn() }));
jest.mock('../../bot/shared/config/supabase', () => ({ from: jest.fn() }));
jest.mock('../../bot/shared/services/whatsapp.service', () => ({
  sendMessage: jest.fn(async () => true),
  sendDocument: jest.fn(async () => true),
  sendImage: jest.fn(async () => true),
}));

const WhatsAppService = require('../../bot/shared/services/whatsapp.service');
const ReportGenerator = require('../../bot/shared/services/coaching/report-generator.service');

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('fake image')]);
const PDF = Buffer.from('%PDF-1.4 fake');

beforeEach(() => jest.clearAllMocks());

describe('sendPDFReport', () => {
  test('pt-BR: the ready line is Portuguese and the report image goes out as an image', async () => {
    await ReportGenerator.sendPDFReport('mtx:1', 'cs1', PNG, 'Musha', '2026-12-02T10:00:00Z', 'pt-BR');
    expect(WhatsAppService.sendMessage.mock.calls[0][1]).toMatch(/Seu Relatório de Observação de Aula está pronto/);
    expect(WhatsAppService.sendDocument).not.toHaveBeenCalled();
    expect(WhatsAppService.sendImage).toHaveBeenCalledTimes(1);
    expect(path.extname(WhatsAppService.sendImage.mock.calls[0][1])).toBe('.png');
  });

  test('pt-BR: a real PDF is named in Portuguese', async () => {
    await ReportGenerator.sendPDFReport('mtx:1', 'cs1', PDF, 'Musha', '2026-12-02T10:00:00Z', 'pt-BR');
    const filename = WhatsAppService.sendDocument.mock.calls[0][2];
    expect(filename).toBe('Relatorio_de_observacao_de_aula_Musha_02122026.pdf');
  });

  test('English keeps its name', async () => {
    await ReportGenerator.sendPDFReport('15550100', 'cs1', PDF, 'Sam', '2026-12-02T10:00:00Z', 'en');
    expect(WhatsAppService.sendDocument.mock.calls[0][2]).toBe('Classroom Observation_Sam_02122026.pdf');
  });
});

describe('report stage language', () => {
  const src = fs.readFileSync(path.resolve(__dirname, '../../bot/shared/services/coaching/report-generator.service.js'), 'utf8');

  test("loads the teacher's language with the session", () => {
    expect(src).toMatch(/users!inner\(phone_number, first_name, last_name, preferred_language\)/);
  });

  test('never reads the transcript language directly', () => {
    expect(src).not.toMatch(/\|\| session\.transcript_language/);
    expect(src).toMatch(/coachingLanguageFor/);
  });
});
