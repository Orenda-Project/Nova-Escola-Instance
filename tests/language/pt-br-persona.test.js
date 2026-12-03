/**
 * The pt-BR chat persona's capability section: Portuguese response templates.
 * Reading assessment runs in Portuguese on a pt-BR deployment, so the persona
 * offers it (through the menu) instead of carrying the "not available" exception.
 */

const ORIGINAL = process.env.FORCED_LANGUAGE;
afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.FORCED_LANGUAGE;
  else process.env.FORCED_LANGUAGE = ORIGINAL;
});

describe('pt-BR capability section', () => {
  const svc = require('../../bot/shared/services/openai.service');

  it('uses Portuguese response templates', () => {
    const section = svc._getCapabilitiesSection('pt-BR', false);
    expect(section).toMatch(/plano de aula/);
    expect(section).toMatch(/apresentação/);
  });

  it('offers the Portuguese reading assessment when forced to pt-BR, through the menu', () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const section = svc._getCapabilitiesSection('pt-BR', false);
    expect(section).not.toMatch(/EXCEPTION: reading assessments are NOT available/);
    expect(section).toMatch(/Avaliação de leitura/);
    expect(section).not.toMatch(/ainda não está disponível/);
  });

  it('leaves English deployments unchanged', () => {
    delete process.env.FORCED_LANGUAGE;
    const section = svc._getCapabilitiesSection('en', false);
    expect(section).not.toMatch(/EXCEPTION/);
    expect(section).toMatch(/Type \/reading test/);
  });

  it('uses the Portuguese persona for the format-aware system prompt', () => {
    const prompt = svc._getFormatAwareSystemPrompt('text', 'pt-BR', 'Ana');
    expect(prompt).toMatch(/BRAZILIAN PORTUGUESE/);
    expect(prompt).not.toMatch(/Always respond in Urdu/);
  });
});
