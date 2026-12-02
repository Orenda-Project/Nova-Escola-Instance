/**
 * Coaching System Messages — i18n catalog
 *
 * Centralises every system message the coaching pipeline sends to teachers
 * over WhatsApp, so translations can be added per-locale without hunting
 * across the pipeline's service files. The same multi-language shape used
 * elsewhere in the bot (`config/system-messages.js` and `config/branding.js`)
 * applies: eleven supported language codes, English-fallback when a locale's
 * translation is absent.
 *
 * Supported language codes (canonical):
 *   en, ur, ar, es, sw, 'bal-PK', 'sd-PK', 'ps-PK', 'pa-PK', 'ta-LK', 'pt-BR'
 *
 * Brazilian Portuguese ('pt-BR') is fully translated: each entry passes
 * its copy as the second argument to `en()`.
 *
 * Adding a translation:
 *   1. Find the message key below
 *   2. Replace the `// TODO: translate to <lang>` placeholder with the
 *      localised string. Keep the SAME emoji placement and `${var}`
 *      template positions.
 *   3. Run `node tests/run.js tests/setup/coaching-i18n-catalog.test.js`
 *      — the ratchet asserts every message has all 10 language keys.
 *
 * Adding a new message:
 *   1. Add a new key here with the full 10-language object (the others
 *      can start as English placeholders carrying the same TODO marker).
 *   2. Call `getCoachingMessage('<your.key>', languageCode)` at the
 *      emit site. The ratchet test below catches any
 *      `WhatsAppService.sendMessage(..., '<English literal>')` in
 *      `bot/shared/services/coaching/` so this catalog stays the
 *      single source of truth.
 *
 * Why placeholders are English (not empty):
 *   We never want a missing translation to silently send a blank
 *   message. Falling back to English keeps the feature working until
 *   the translation lands.
 */

const SUPPORTED_LANGUAGES = ['en', 'ur', 'ar', 'es', 'sw', 'bal-PK', 'sd-PK', 'ps-PK', 'pa-PK', 'ta-LK', 'pt-BR'];

// Sentinel — every non-`en` value below without its own translation starts
// here as a placeholder.
// Translations replace these in-place; the helper falls back to `en`
// for any value that still equals the sentinel string.
const TODO = '__TODO_TRANSLATE__';

// `translations` maps a language code to its finished copy (e.g.
// `{ 'pt-BR': '...' }`); every code it leaves out stays on the sentinel.
function en(text, translations = {}) {
  return Object.fromEntries(SUPPORTED_LANGUAGES.map((code) => {
    if (code === 'en') return [code, text];
    return [code, translations[code] || TODO];
  }));
}

const COACHING_MESSAGES = {
  // The uploaded lesson-plan file could not be read ({name} filled in by the caller; may be empty)
  lessonPlan_unreadable: en("⚠️ {name}, I got your lesson plan but couldn’t read the file. It looks like the document was saved under the wrong format (for example, a Word file renamed as PDF). Please resend it as the original Word/DOCX file, a proper PDF export, or clear page photos so I can include it in your report.", {
    'pt-BR': '⚠️ {name}, recebi o seu plano de aula, mas não consegui abrir o arquivo. Parece que ele foi salvo no formato errado (por exemplo, um arquivo do Word renomeado como PDF). Envie de novo o arquivo original do Word (DOCX), um PDF exportado corretamente ou fotos nítidas das páginas para eu incluir no seu relatório.',
  }),
  // After the report: offer a quiz on the lesson to the class ({topic} filled in by the caller)
  quizOffer: en('Would you like to send a quiz on "{topic}" to your students? 📝', {
    'pt-BR': 'Quer enviar um quiz sobre "{topic}" para a sua turma? 📝',
  }),
  quizOffer_yes: en('Yes, send quiz ✓', { 'pt-BR': 'Sim, enviar quiz ✓' }),
  quizOffer_no: en('Not right now', { 'pt-BR': 'Agora não' }),
  // A document arrived with no coaching session waiting for a lesson plan ({minutes} filled in by the caller)
  document_noSession: en("I received your document. If you're trying to submit a lesson plan for classroom coaching, please send me a classroom audio recording first ({minutes}+ minutes).", {
    'pt-BR': 'Recebi o seu documento. Se ele é o plano de aula para o retorno sobre a aula, envie primeiro a gravação em áudio da aula (com pelo menos {minutes} min).',
  }),
  document_error: en('Sorry, I encountered an error processing your document.', {
    'pt-BR': 'Desculpe, tive um problema ao processar o seu documento.',
  }),
  // Failure notices (the English entry is the original Urdu + English pair).
  error_transcriptionTimeout: en("معذرت، آڈیو کو ٹرانسکرائب کرنے میں بہت زیادہ وقت لگ رہا ہے۔ براہ کرم تھوڑی دیر بعد دوبارہ کوشش کریں۔\n\nSorry, the audio transcription is taking longer than expected. This might be due to high server load. Please try again in a few minutes.", { 'pt-BR': 'Desculpe, a transcrição do áudio está demorando mais do que o esperado. Tente de novo daqui a alguns minutos.' }),
  error_transcriptionNetwork: en("معذرت، نیٹ ورک کی خرابی کی وجہ سے ٹرانسکرپشن ناکام ہو گیا۔ براہ کرم دوبارہ کوشش کریں۔\n\nSorry, transcription failed due to a network issue. Please try again.", { 'pt-BR': 'Desculpe, a transcrição falhou por um problema de conexão. Tente de novo, por favor.' }),
  error_transcription: en("معذرت، آپ کی کلاس کی آڈیو کو ٹرانسکرائب کرتے وقت خرابی آ گئی۔ براہ کرم دوبارہ کوشش کریں۔\n\nSorry, there was an error transcribing your classroom audio. Please try again.", { 'pt-BR': 'Desculpe, tive um problema ao transcrever o áudio da sua aula. Envie de novo, por favor.' }),
  error_analysis: en("معذرت، آپ کی کلاس کا تجزیہ کرتے وقت خرابی آ گئی۔ براہ کرم دوبارہ کوشش کریں۔\n\nSorry, there was an error analyzing your classroom. Please try again.", { 'pt-BR': 'Desculpe, tive um problema ao analisar a sua aula. Tente de novo, por favor.' }),
  error_report: en("معذرت، آپ کی رپورٹ بناتے وقت خرابی آ گئی۔ براہ کرم دوبارہ کوشش کریں۔\n\nSorry, there was an error generating your report. Please try again.", { 'pt-BR': 'Desculpe, tive um problema ao gerar o seu relatório. Tente de novo, por favor.' }),
  // Classroom recording received: "is this a lesson to analyse?" ({minutes} filled in by the caller)
  audioConfirm: en("I detected a {minutes}-minute audio recording.\n\nIs this classroom audio you'd like me to analyze using research-based pedagogical frameworks?", {
    'pt-BR': 'Recebi uma gravação de áudio de {minutes} min.\n\nÉ o áudio de uma aula que você quer que eu analise com base em referenciais pedagógicos fundamentados em pesquisa?',
  }),
  audioConfirm_yes: en('Yes, Analyze', { 'pt-BR': 'Sim, analisar' }),
  audioConfirm_no: en('No', { 'pt-BR': 'Não' }),
  // Lesson-plan branch: teacher said NO lesson plan
  lessonPlan_skip: en("No problem! I'll analyze your classroom audio without the lesson plan.", {
    'pt-BR': "Sem problema! Vou analisar o áudio da sua aula sem o plano de aula.",
  }),
  // Lesson-plan branch: teacher said yes but didn't send the document
  lessonPlan_request: en("Great! Please send your lesson plan as a document (PDF, Word, or image).\n\nTap 📎 → Document to upload it.", {
    'pt-BR': "Ótimo! Envie seu plano de aula como documento (PDF, Word ou imagem).\n\nToque em 📎 → Documento para enviar.",
  }),
  // Lesson-plan branch: document received, queued for processing
  lessonPlan_received: en("📄 Lesson plan received! I'm processing it in the background and will weave it into your analysis.", {
    'pt-BR': "📄 Plano de aula recebido! Estou processando em segundo plano e vou incorporá-lo à sua análise.",
  }),
  // Lesson-plan branch: legacy ack
  lessonPlan_included: en("✅ Lesson plan received! I'll include this in my analysis.", {
    'pt-BR': "✅ Plano de aula recebido! Vou incluí-lo na minha análise.",
  }),
  // Recovery: teacher exited the coaching flow without sending audio
  exitedNoAudio: en("No problem! If you'd like to analyze classroom audio in the future, just send me a recording.", {
    'pt-BR': "Sem problema! Se quiser analisar o áudio de uma aula no futuro, é só me enviar uma gravação.",
  }),
  // Step 1/5 — transcription kickoff
  step1_transcribing: en("🔄 Step 1/5: Transcribing your classroom audio. This may take 30-60 seconds...hang in there!", {
    'pt-BR': "🔄 Etapa 1/5: Transcrevendo o áudio da sua aula. Isso pode levar de 30 a 60 segundos... só um instante!",
  }),
  // Step 2/5 — pedagogy analysis kickoff (templated; `${step}` resolved by caller via interpolation OR by passing the number 2 when constant)
  step2_analyzing: en("🔄 Step 2/5: Analyzing your teaching using research-based pedagogical frameworks...", {
    'pt-BR': "🔄 Etapa 2/5: Analisando sua prática com base em referenciais pedagógicos fundamentados em pesquisa...",
  }),
  // Step 3/5 — reflective conversation kickoff
  step3_reflecting: en("🔄 Step 3/5: Let's reflect on your teaching together...", {
    'pt-BR': "🔄 Etapa 3/5: Vamos refletir sobre a sua aula em conjunto...",
  }),
  // Step 4/5 — report generation kickoff
  step4_generatingReport: en("🔄 Step 4/5: Generating your comprehensive observation report with visualizations...", {
    'pt-BR': "🔄 Etapa 4/5: Gerando seu relatório completo de observação de aula, com gráficos...",
  }),
  // Step 5/5 — voice debrief generation kickoff
  step5_voiceDebrief: en("🔄 Step 5/5: Creating your personalized voice debrief...", {
    'pt-BR': "🔄 Etapa 5/5: Criando sua devolutiva personalizada em áudio...",
  }),
  // Final report delivery
  reportReady: en("✅ Your Classroom Observation Report is ready! 📄", {
    'pt-BR': "✅ Seu Relatório de Observação de Aula está pronto! 📄",
  }),
  // Voice summary delivery prefix
  voiceSummaryReady: en("🎤 Here's your personalized voice summary:", {
    'pt-BR': "🎤 Aqui está seu resumo personalizado em áudio:",
  }),
  // Reflective conversation graceful close
  reflectionsThanks: en("Thank you for your thoughtful reflections! 🙏", {
    'pt-BR': "Agradeço por compartilhar reflexões tão cuidadosas! 🙏",
  }),
  // Retry path: analysis still running when report is requested
  reportInProgress: en("🔄 I'm still processing your classroom analysis. I'll share your report as soon as it's ready.", {
    'pt-BR': "🔄 Ainda estou processando a análise da sua aula. Vou compartilhar seu relatório assim que ele estiver pronto.",
  }),
  // Voice debrief fallback when generation fails post-PDF
  voiceSummaryFallback: en("Note: Voice summary could not be generated, but your written report is complete! You can review it in the PDF above. 📄", {
    'pt-BR': "Observação: não foi possível gerar o resumo em áudio, mas seu relatório escrito está completo! Você pode conferi-lo no PDF acima. 📄",
  }),
  // Long transcript warning (transcription pipeline)
  longLessonDetected: en("⚠️ *Long Lesson Detected*\n\nYour lesson transcript is quite lengthy. The analysis may take a bit longer, but I'll make sure to provide comprehensive feedback!", {
    'pt-BR': "⚠️ *Aula longa detectada*\n\nA transcrição da sua aula ficou bem extensa. A análise pode demorar um pouco mais, mas vou garantir uma devolutiva completa!",
  }),
  // Agency follow-up: remind the teacher of their prior commitment.
  // {{action}} is substituted at the call site (kept distinct from
  // ${} JS interpolation so this string can be translated 1:1).
  priorActionReminder: en('💡 *Quick reminder:* Last time, you committed to:\n\n_"{{action}}"_\n\nLet\'s see how it went in this session!', {
    'pt-BR': '💡 *Lembrete rápido:* Da última vez, você se comprometeu a:\n\n_"{{action}}"_\n\nVamos ver como foi nesta aula!',
  }),
  // Classroom-photo question: the teacher tapped "Yes" or "Add another"
  photo_sendNow: en("📸 Send your classroom photo now.", {
    'pt-BR': "📸 Envie agora a foto da sua sala de aula.",
  }),
  // ── Lesson-plan fidelity (LP_FIDELITY_ENABLED) ──────────────────────
  // The lesson-plan step after a recording, when fidelity is on: a plan can
  // also be pasted as text.
  lessonPlan_request_or_paste: en("Great! Send your lesson plan as a document (PDF or Word), or paste its text here as one message.", {
    'pt-BR': "Ótimo! Envie seu plano de aula como documento (PDF ou Word) ou cole o texto dele aqui em uma única mensagem.",
  }),
  lessonPlan_linked: en("✅ Got it — I'll compare your lesson with that plan.", {
    'pt-BR': "✅ Entendi — vou comparar sua aula com esse plano.",
  }),
  lessonPlan_pasted: en("📄 Thanks — I've got your lesson plan. I'll compare your lesson with it.", {
    'pt-BR': "📄 Pronto — recebi seu plano de aula. Vou comparar sua aula com ele.",
  }),
  // One line per fidelity outcome, sent after the report and printed in it.
  // Each state has its OWN words: the teacher should never have to guess
  // whether the plan, the recording or our system was the problem.
  // {{delivered}}, {{total}} and {{band}} are filled at the call site.
  fidelity_measured: en("📋 *Did the lesson follow the plan?* {{delivered}} of {{total}} planned moves were seen in your recording — {{band}}. Your report lists each move with the moment it happened.", {
    'pt-BR': "📋 *A aula seguiu o plano?* {{delivered}} de {{total}} ações planejadas foram identificadas na sua gravação — {{band}}. Seu relatório lista cada ação e o momento em que ela aconteceu.",
  }),
  fidelity_lesson_mismatch: en("📋 *Did the lesson follow the plan?* This recording doesn't seem to match the lesson plan you linked, so the planned moves weren't seen. If you taught a different lesson, link that lesson's plan next time.", {
    'pt-BR': "📋 *A aula seguiu o plano?* Esta gravação não parece corresponder ao plano de aula vinculado, então as ações planejadas não foram identificadas. Se você deu outra aula, vincule o plano dessa aula da próxima vez.",
  }),
  fidelity_no_timings: en("📋 Your lesson wasn't compared with your plan this time: the recording came back without speech timings, so moves couldn't be matched to moments. That's a recording problem, not a teaching one.", {
    'pt-BR': "📋 Desta vez, sua aula não foi comparada com o plano: a gravação chegou sem as marcações de tempo da fala, então não deu para associar as ações aos momentos da aula. É um problema da gravação, não da sua prática.",
  }),
  fidelity_recording_unusable: en("📋 Your lesson wasn't compared with your plan this time: the recording was too unclear to judge the planned moves. That's a recording problem, not a teaching one.", {
    'pt-BR': "📋 Desta vez, sua aula não foi comparada com o plano: a gravação não estava clara o suficiente para avaliar as ações planejadas. É um problema da gravação, não da sua prática.",
  }),
  fidelity_no_plan: en("📋 No lesson plan was linked, so this lesson wasn't compared with a plan. Next time, pick or send the plan you meant to teach.", {
    'pt-BR': "📋 Nenhum plano de aula foi vinculado, então esta aula não foi comparada com um plano. Da próxima vez, escolha ou envie o plano que você pretendia usar.",
  }),
  fidelity_plan_unreadable: en("📋 I couldn't read your lesson plan, so this lesson wasn't compared with it. Next time, send it as a Word file or paste the text (photos and scanned pages can't be read yet).", {
    'pt-BR': "📋 Não consegui ler seu plano de aula, então esta aula não foi comparada com ele. Da próxima vez, envie como arquivo Word ou cole o texto (fotos e páginas digitalizadas ainda não podem ser lidas).",
  }),
  fidelity_grader_failed: en("📋 The lesson-plan check couldn't run this time because of a problem on our side. The rest of your report is complete.", {
    'pt-BR': "📋 A verificação do plano de aula não pôde ser feita desta vez por um problema do nosso lado. O restante do seu relatório está completo.",
  }),
  fidelity_band_high: en("you followed your plan closely", {
    'pt-BR': "você seguiu o plano de perto",
  }),
  fidelity_band_partial: en("you followed part of your plan", {
    'pt-BR': "você seguiu parte do plano",
  }),
  fidelity_band_low: en("most of your plan wasn't seen", {
    'pt-BR': "a maior parte do plano não apareceu",
  }),
};

/**
 * Return the localised message for `key` in `languageCode`. Falls back
 * to English if the key isn't translated for that language (the
 * placeholder sentinel) or the language isn't supported.
 *
 * @param {string} key — one of the keys in COACHING_MESSAGES
 * @param {string} languageCode — e.g. 'en', 'ur', 'sw'
 * @returns {string}
 */
function getCoachingMessage(key, languageCode = 'en') {
  const entry = COACHING_MESSAGES[key];
  if (!entry) {
    throw new Error(`Unknown coaching message key: ${key}`);
  }
  const candidate = entry[languageCode];
  if (candidate && candidate !== TODO) return candidate;
  return entry.en;
}

module.exports = {
  COACHING_MESSAGES,
  SUPPORTED_LANGUAGES,
  TODO,
  getCoachingMessage,
};
