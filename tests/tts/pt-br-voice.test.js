'use strict';
/**
 * Soniox voice for Brazilian Portuguese. Soniox speaks Portuguese (`pt`); the
 * default voice is Thiago (chosen for Nova Escola), and SONIOX_TTS_VOICE_PT_BR
 * still overrides it.
 * Symbol words are Portuguese, never English, inside a Portuguese sentence.
 */

const L = require('../../bot/shared/services/tts/languages');

describe('Soniox voice table: pt-BR', () => {
  it('knows Soniox speaks Portuguese as pt', () => {
    expect(L.sonioxCodeFor('pt-BR')).toBe('pt');
    expect(L.nativeScript('pt-BR')).toBe('Latin');
  });

  it('speaks with Thiago by default (chosen for Nova Escola)', () => {
    expect(L.sonioxVoiceFor('pt-BR', {})).toBe('Thiago');
    expect(L.sonioxSkipReason('pt-BR', {})).toBeNull();
  });

  it('lets SONIOX_TTS_VOICE_PT_BR override the default', () => {
    const env = { SONIOX_TTS_VOICE_PT_BR: 'SomeVoice' };
    expect(L.sonioxVoiceFor('pt-BR', env)).toBe('SomeVoice');
    expect(L.sonioxSkipReason('pt-BR', env)).toBeNull();
  });

  it('uses Portuguese symbol words', () => {
    const row = L.symbolRowFor('pt-BR');
    expect(row.or).toBe('ou');
    expect(row.plus).toBe('mais');
    expect(row.keycaps[3]).toBe('três');
  });
});
