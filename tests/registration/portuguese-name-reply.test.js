'use strict';
/**
 * Registration by name in Brazilian Portuguese (Matrix offers the name question
 * unasked, so a Portuguese introduction must register and Portuguese chat must
 * not). Pure parsing helpers; nothing is mocked beyond the logger.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
const Svc = require('../../bot/shared/services/feature-registration.service');

describe('Portuguese introductions', () => {
  test.each([
    ['meu nome é Ana', 'Ana'],
    ['Meu nome é Ana Souza', 'Ana'],
    ['me chamo João', 'João'],
    ['eu me chamo Beatriz', 'Beatriz'],
    ['sou a Fernanda', 'Fernanda'],
    ['eu sou o Paulo', 'Paulo'],
    ['Oi, eu sou a Ana', 'Ana'],
    ['Olá, meu nome é Luís', 'Luís'],
    ['Bom dia, me chamo Rita', 'Rita'],
    ['pode me chamar de Bia', 'Bia'],
  ])('"%s" gives the name %s', (text, name) => {
    expect(Svc.looksLikeNameReply(text)).toBe(true);
    expect(Svc.introducesName(text)).toBe(true);
    expect(Svc.parseNameReply(text).name).toBe(name);
  });

  test.each(['Oi', 'Olá', 'Bom dia', 'Boa tarde'])('a lone greeting "%s" is never taken as a name outright', (text) => {
    expect(Svc.parseNameReply(text).name).toBeUndefined();
  });
});

describe('Portuguese chat is not a name', () => {
  test.each([
    'Como ensino frações?',
    'Quero um plano de aula sobre plantas',
    'preciso de ajuda',
    'obrigada',
    'valeu',
    'tudo bem',
    'pode fazer um quiz',
    'plano de aula',
  ])('"%s" does not read as a name reply', (text) => {
    expect(Svc.looksLikeNameReply(text)).toBe(false);
  });
});

describe('names that are also Portuguese words stay names', () => {
  test.each(['Faz', 'Bem', 'Ta'])('"%s" is still a name reply', (text) => {
    expect(Svc.looksLikeNameReply(text)).toBe(true);
  });
});

describe('Portuguese yes / not now', () => {
  test.each(['não', 'nao', 'agora não', 'depois', 'mais tarde', 'não, obrigado', 'não obrigada', 'pular'])(
    '"%s" declines the name offer', (text) => {
      expect(Svc.isDeclineReply(text)).toBe(true);
    });

  test('a sentence starting with "não" is not a decline', () => {
    expect(Svc.isDeclineReply('não sei ensinar frações')).toBe(false);
  });
});
