'use strict';
/**
 * Brazilian Portuguese pack for observe-strings.js — the lines a TEACHER can
 * meet (the coach-only notice and account/capture errors) plus the coach
 * welcome. The rest of the coach workflow falls back to English key by key
 * (registerLanguagePack contract) until it is translated.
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
});
