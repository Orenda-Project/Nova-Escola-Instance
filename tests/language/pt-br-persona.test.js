/**
 * The pt-BR chat persona's capability section: Portuguese response templates,
 * and — on a deployment forced to pt-BR, where reading assessment is not
 * available — an explicit exception so Rumi never promises a reading test.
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

  it('tells the model reading is unavailable when forced to pt-BR', () => {
    process.env.FORCED_LANGUAGE = 'pt-BR';
    const section = svc._getCapabilitiesSection('pt-BR', false);
    expect(section).toMatch(/EXCEPTION: reading assessments are NOT available/);
    expect(section).toMatch(/ainda não está disponível/);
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
