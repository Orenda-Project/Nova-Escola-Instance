'use strict';
/**
 * pt-BR transcription: the reading is transcribed with a Portuguese language
 * hint (Soniox wants the region-stripped "pt"), and Soniox reporting "pt" for a
 * "pt-BR" assessment is a match, not a language mismatch.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));

const AudioService = require('../../bot/shared/services/audio.service');
const TranscriptionService = require('../../bot/shared/services/reading/transcription.service');

afterEach(() => jest.restoreAllMocks());

describe('pt-BR transcription', () => {
  test('a pt-BR reading hints Soniox with "pt" only', () => {
    expect(AudioService.languageHintsFor('pt-BR')).toEqual(['pt']);
  });

  test('transcribeReading passes the assessment language to the provider', async () => {
    jest.spyOn(TranscriptionService, 'downloadAudio').mockResolvedValue({ filePath: '/tmp/none.ogg', dir: null });
    const transcribe = jest.spyOn(AudioService, 'transcribe').mockResolvedValue({
      text: 'a mãe de joão', language: 'pt', confidence: 0.9, tokens: [{ text: 'a', start_ms: 0, end_ms: 400 }],
    });
    const result = await TranscriptionService.transcribeReading('a-1', 'https://r2.example/x.ogg', 'pt-BR');
    expect(transcribe).toHaveBeenCalledWith('/tmp/none.ogg', true, 'pt-BR');
    expect(result.languageMismatch).toBe(false);
    expect(result.text).toBe('a mãe de joão');
  });

  test('a different language is still a mismatch, and English is unchanged', async () => {
    const pt = await TranscriptionService.processTranscription({ text: 'hello', language: 'en', tokens: [] }, 'pt-BR', 'a');
    expect(pt.languageMismatch).toBe(true);
    const en = await TranscriptionService.processTranscription({ text: 'hello', language: 'en', tokens: [] }, 'en', 'a');
    expect(en.languageMismatch).toBe(false);
  });
});
