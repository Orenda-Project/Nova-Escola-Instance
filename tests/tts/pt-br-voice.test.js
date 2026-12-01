'use strict';
/**
 * Soniox voice for Brazilian Portuguese. Soniox speaks Portuguese (`pt`), but no
 * voice is shipped as the default until one is verified with native listeners —
 * the same rule as Spanish — so pt-BR speaks with Soniox only once an operator
 * names a voice in SONIOX_TTS_VOICE_PT_BR; until then today's voice speaks.
 * Symbol words are Portuguese, never English, inside a Portuguese sentence.
 */

const L = require('../../bot/shared/services/tts/languages');

describe('Soniox voice table: pt-BR', () => {
  it('knows Soniox speaks Portuguese as pt', () => {
    expect(L.sonioxCodeFor('pt-BR')).toBe('pt');
    expect(L.nativeScript('pt-BR')).toBe('Latin');
  });

  it('holds pt-BR back until an operator names a voice', () => {
    expect(L.sonioxVoiceFor('pt-BR', {})).toBeNull();
    expect(L.sonioxSkipReason('pt-BR', {})).toBe('no_voice');
  });

  it('speaks with the voice named in SONIOX_TTS_VOICE_PT_BR', () => {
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
