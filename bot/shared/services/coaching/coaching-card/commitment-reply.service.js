'use strict';
/**
 * The teacher's answer to "Will you try this in your next class?" under the
 * commitment card (card_yes_ / card_later_ / card_no_ + session id, sent by
 * report-generator.service.js). Acknowledged in the teacher's language and
 * kept on the stored card (coaching_sessions.prioritized_action) as
 * `commitment_response`, so the next session can follow up on it.
 */
const supabase = require('../../../config/supabase');
const WhatsAppService = require('../../whatsapp.service');
const { logToFile } = require('../../../utils/logger');
const { getForcedLanguage } = require('../../../config/supported-languages');
const { ownCoaching } = require('../own-coaching');

const PREFIXES = Object.freeze({ card_yes_: 'yes', card_later_: 'later', card_no_: 'no' });

const REPLIES = Object.freeze({
  en: {
    yes: "That's great! 💪 Try it in your next class, then send me the recording and we'll look at how it went together.",
    later: 'No rush. The card stays here whenever you want to come back to it. 🙂',
    no: "That's fine! Next time we'll find something that fits your class better.",
  },
  'pt-BR': {
    yes: 'Que bom! 💪 Experimente na próxima aula e depois me mande a gravação para a gente ver juntos como foi.',
    later: 'Sem pressa. O cartão fica aqui para quando você quiser voltar a ele. 🙂',
    no: 'Tudo bem! Na próxima vez, a gente encontra algo que combine mais com a sua turma.',
  },
});

/**
 * @param {{id: string, preferred_language?: string}|null} user
 * @param {string} from
 * @param {string} buttonId
 * @returns {Promise<boolean>} true when the tap was a commitment answer
 */
async function handleCommitmentReply(user, from, buttonId) {
  const prefix = Object.keys(PREFIXES).find((p) => String(buttonId).startsWith(p));
  if (!prefix) return false;
  const choice = PREFIXES[prefix];
  const sessionId = buttonId.slice(prefix.length);
  const language = getForcedLanguage() || (user && user.preferred_language) || 'en';

  try {
    const { data: session } = await ownCoaching(supabase
      .from('coaching_sessions')
      .select('id, user_id, prioritized_action')
      .eq('id', sessionId)) // the card is only ever sent for the teacher's own coaching
      .maybeSingle();
    if (session && user && session.user_id === user.id) {
      const card = session.prioritized_action && typeof session.prioritized_action === 'object' ? session.prioritized_action : {};
      const { error } = await supabase
        .from('coaching_sessions')
        .update({ prioritized_action: { ...card, commitment_response: choice, commitment_response_at: new Date().toISOString() } })
        .eq('id', sessionId);
      if (error) logToFile('⚠️ Commitment answer not saved', { sessionId, error: error.message });
    } else {
      logToFile('⚠️ Commitment answer for a session that is not this teacher\'s — not saved', { sessionId });
    }
  } catch (error) {
    logToFile('⚠️ Commitment answer not saved', { sessionId, error: error.message });
  }

  await WhatsAppService.sendMessage(from, (REPLIES[language] || REPLIES.en)[choice]);
  return true;
}

module.exports = { handleCommitmentReply };
