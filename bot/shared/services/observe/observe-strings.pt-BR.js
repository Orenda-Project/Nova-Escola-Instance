'use strict';
/**
 * Brazilian Portuguese pack for observe-strings.js — the lines a TEACHER can
 * meet (the coach-only notice and account/capture errors), the coach welcome,
 * and the recording picker ("whose observation is this?"). The rest of the
 * coach workflow falls back to English key by key (registerLanguagePack
 * contract) until it is translated; on a FORCED_LANGUAGE deployment the
 * outbound language guard translates those lines as they are sent.
 */

module.exports = Object.freeze({
  no_account: 'Desculpe, não encontrei a sua conta. Envie qualquer mensagem primeiro e depois tente /observe de novo.',
  capture_failed: 'Desculpe — algo deu errado do meu lado ao salvar essa observação. A sua gravação não se perdeu. Envie /observe e mande de novo; se continuar acontecendo, avise a equipe do programa.',
  capture_duplicate_recording: 'Essa gravação de aula já foi analisada. Envie uma gravação nova, por favor.',
  role_denied:
    'O /observe é para quem visita salas de aula para acompanhar docentes. 💛\n\n'
    + 'Se você dá aula, estou aqui para te ajudar — envie "menu" para ver o que eu posso fazer.',
  leader_registered_welcome:
    'Seu cadastro de formador(a) está feito. 🌱 Quando for visitar a sala de um(a) professor(a), envie /observe — eu ajudo a observar a aula, preparar a conversa de acompanhamento e enviar o relatório para quem deu a aula.',

  // The recording picker: which observation a classroom recording belongs to.
  bind_prompt_body: 'Recebi a gravação. De quem é esta observação? Escolha abaixo — as visitas agendadas aparecem primeiro.',
  bind_button: '📋 Escolher docente',
  bind_section_title: 'De quem é esta gravação?',
  bind_row_visit_fallback: 'Observação agendada',
  bind_row_other: 'Outro(a) docente',
  bind_row_other_desc: 'Escolher a escola e quem deu a aula',
  bind_row_debrief: '🎙 É uma conversa de acompanhamento',
  bind_row_debrief_desc: 'Juntar a uma observação que está aguardando',
  bind_row_self_dc: 'Minha própria aula',
  bind_row_self_dc_desc: 'Receber retorno sobre a minha aula',
  bind_row_not_obs: 'Não é uma observação',
  bind_row_not_obs_desc: 'Seguir como uma mensagem normal',
  bind_ack: '✅ Juntei à observação de {name} — a análise já começou.',
  bind_expired: 'Essa gravação não está mais guardada. Envie de novo, por favor.',
  bind_not_obs_ack: 'Combinado — pode seguir normalmente.',
  bind_dupe_ack: 'Já recebi esta gravação ({name}) — ela está em andamento, não precisa enviar de novo.',
  bind_dupe_fallback_name: 'a mesma observação',
  bind_park_full: 'Responda primeiro à pergunta acima — depois envie a próxima gravação, para nada se perder.',
  bind_queued: 'Recebi esta gravação também. Responda primeiro à pergunta acima; depois eu pergunto sobre esta.',
  bind_debrief_pick_body: 'De qual observação é esta conversa de acompanhamento?',
  bind_debrief_pick_button: 'Escolher',
  bind_debrief_pick_section: 'Aguardando a conversa de acompanhamento',
});
