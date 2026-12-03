'use strict';
/**
 * What the photo -> lesson plan pipeline tells the teacher while it works —
 * one table for both backends (lp-handoff for Gamma, kieai-handoff + its
 * worker for Kie.ai). A language not listed gets the English lines.
 */
const COPY = Object.freeze({
  en: {
    detailedWait: '⏳ Generating your detailed lesson plan now. This usually takes ~5 minutes.',
    failed: '⚠️ Sorry, I had trouble generating that lesson plan. Please try again.',
    ready: '📄 Your lesson plan is ready.',
    deliveryFailed: (url) => `⚠️ The lesson plan is ready but I couldn't deliver it via WhatsApp. You can open it here:\n${url}`,
    crashed: "⚠️ Something went wrong on our side. We've logged it for the team.",
    enqueueFailed: '⚠️ Sorry, I had trouble queueing your lesson plan. Please try again.',
  },
  ur: {
    detailedWait: '⏳ آپ کا تفصیلی لیسن پلان تیار کیا جا رہا ہے۔ اس میں تقریباً 5 منٹ لگ سکتے ہیں۔',
    failed: '⚠️ معذرت، لیسن پلان بنانے میں مسئلہ آیا۔ براہ کرم دوبارہ کوشش کریں۔',
    ready: '📄 آپ کا لیسن پلان تیار ہے۔',
    deliveryFailed: (url) => `⚠️ لیسن پلان تیار ہے لیکن واٹس ایپ پر بھیجنے میں مسئلہ آیا۔ یہ لنک کھول کر دیکھیں:\n${url}`,
    crashed: '⚠️ کچھ غلط ہو گیا۔ ٹیم کو اطلاع دے دی گئی ہے۔',
    enqueueFailed: '⚠️ معذرت، لیسن پلان بنانے میں مسئلہ آیا۔ براہ کرم دوبارہ کوشش کریں۔',
  },
  sw: {
    detailedWait: '⏳ Mpango wako wa somo wa kina unatengenezwa. Inaweza kuchukua ~dakika 5.',
  },
  'pt-BR': {
    detailedWait: '⏳ Estou preparando o seu plano de aula detalhado. Isso costuma levar uns 5 minutos.',
    failed: '⚠️ Desculpe, tive um problema ao gerar esse plano de aula. Tente de novo, por favor.',
    ready: '📄 Seu plano de aula está pronto.',
    deliveryFailed: (url) => `⚠️ O plano de aula ficou pronto, mas não consegui enviar o arquivo por aqui. Você pode abrir neste link:\n${url}`,
    crashed: '⚠️ Algo deu errado do meu lado. Já registrei para a equipe.',
    enqueueFailed: '⚠️ Desculpe, tive um problema ao começar o seu plano de aula. Tente de novo, por favor.',
  },
});

// Sindhi and Punjabi teachers have always been answered in Urdu here.
const ALIASES = Object.freeze({ sd: 'ur', pa: 'ur' });

/**
 * @param {string} language
 * @returns {{detailedWait: string, failed: string, ready: string, deliveryFailed: (url: string) => string,
 *   crashed: string, enqueueFailed: string}}
 */
function picLpCopy(language) {
  const lang = ALIASES[language] || language;
  return { ...COPY.en, ...(COPY[lang] || {}) };
}

module.exports = { picLpCopy };
