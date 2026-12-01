/**
 * Feedback Service for Exam Checker
 * Generates structured pedagogical feedback using Hattie's Feed Up/Back/Forward framework
 *
 * Created: 2026-01-25
 *
 * Framework:
 * - Feed Up: What was the learning goal?
 * - Feed Back: How did you do?
 * - Feed Forward: What's next?
 *
 * References:
 * - Hattie & Timperley (2007) "The Power of Feedback"
 * - Visible Learning research
 */

const { logToFile } = require('../../utils/logger');

class FeedbackService {
  // Feedback templates by performance tier and language
  static templates = {
    en: {
      high: {
        feedBack: [
          'Excellent work!',
          'Outstanding!',
          'Well done!',
          'Perfect answer!',
          'Great job!'
        ],
        feedForward: [
          'Challenge yourself with harder problems',
          'Try teaching this to a classmate',
          'Explore advanced concepts',
          'Create your own practice questions',
          'Help others understand this topic'
        ]
      },
      mid: {
        feedBack: [
          'Good effort!',
          'Nice try!',
          'You\'re on the right track!',
          'Good thinking!',
          'Shows understanding!'
        ],
        feedForward: [
          'Review the key concepts',
          'Practice similar problems',
          'Focus on the details',
          'Compare with model answers',
          'Ask questions about unclear parts'
        ]
      },
      low: {
        feedBack: [
          'Keep trying!',
          'Don\'t give up!',
          'You can improve!',
          'Learning is a journey!',
          'Every attempt teaches something!'
        ],
        feedForward: [
          'Start with the basics',
          'Review your notes',
          'Ask your teacher for help',
          'Watch tutorial videos',
          'Practice step by step'
        ]
      }
    },
    ur: {
      high: {
        feedBack: [
          'بہت عمدہ!',
          'شاباش!',
          'بالکل صحیح!',
          'زبردست کام!',
          'بہترین!'
        ],
        feedForward: [
          'مزید مشکل سوالات حل کریں',
          'اپنے ساتھیوں کو سکھائیں',
          'نئے موضوعات سیکھیں',
          'خود سوالات بنائیں',
          'دوسروں کی مدد کریں'
        ]
      },
      mid: {
        feedBack: [
          'اچھی کوشش!',
          'صحیح سمت میں ہیں!',
          'سمجھ بوجھ ہے!',
          'بہتر ہو رہے ہیں!',
          'کوشش جاری رکھیں!'
        ],
        feedForward: [
          'بنیادی باتیں دہرائیں',
          'مشق کریں',
          'تفصیلات پر توجہ دیں',
          'نمونے کے جوابات دیکھیں',
          'سوالات پوچھیں'
        ]
      },
      low: {
        feedBack: [
          'ہمت نہ ہاریں!',
          'کوشش جاری رکھیں!',
          'سیکھنا جاری ہے!',
          'ہر کوشش سکھاتی ہے!',
          'آپ کر سکتے ہیں!'
        ],
        feedForward: [
          'بنیادی باتوں سے شروع کریں',
          'استاد سے مدد لیں',
          'نوٹس دوبارہ پڑھیں',
          'ویڈیوز دیکھیں',
          'قدم بہ قدم سیکھیں'
        ]
      }
    },
    'pt-BR': {
      high: {
        feedBack: [
          'Excelente trabalho!',
          'Incrível!',
          'Muito bem!',
          'Resposta perfeita!',
          'Ótimo trabalho!'
        ],
        feedForward: [
          'Desafie-se com problemas mais difíceis',
          'Tente explicar isso para alguém da turma',
          'Explore conceitos mais avançados',
          'Crie as suas próprias questões de prática',
          'Ajude outras pessoas a entender este tema'
        ]
      },
      mid: {
        feedBack: [
          'Bom esforço!',
          'Boa tentativa!',
          'Você está no caminho certo!',
          'Bom raciocínio!',
          'Mostra compreensão!'
        ],
        feedForward: [
          'Revise os conceitos principais',
          'Pratique problemas parecidos',
          'Preste atenção aos detalhes',
          'Compare com as respostas-modelo',
          'Pergunte sobre o que não ficou claro'
        ]
      },
      low: {
        feedBack: [
          'Continue tentando!',
          'Não desista!',
          'Você pode melhorar!',
          'Aprender é uma jornada!',
          'Toda tentativa ensina alguma coisa!'
        ],
        feedForward: [
          'Comece pelo básico',
          'Revise as suas anotações',
          'Peça ajuda em sala de aula',
          'Assista a vídeos explicativos',
          'Pratique passo a passo'
        ]
      }
    }
  };

  // Fixed sentences around the templates. 'en' and 'ur' reproduce the
  // original inline strings exactly; any other language falls back to 'en'.
  static phrases = {
    en: {
      emptyFeedUp: 'Exam assessment complete.',
      emptyFeedBack: 'No questions were graded.',
      emptyFeedForward: 'Please check the exam setup.',
      overallFeedUp: (n) => `This exam assessed your knowledge across ${n} questions.`,
      overallFeedBack: (c, p, i) => `You got ${c} correct, ${p} partially correct, and ${i} incorrect.`,
      learningGoal: (o) => `Learning goal: ${o}`,
      testsTopic: (t) => `This question tests your understanding of ${t}.`,
      correct: (praise) => `${praise} Your answer is correct.`,
      incorrectWithAnswer: (a) => `Incorrect. The correct answer is: ${a}`,
      incorrect: 'Incorrect. Please review and try again.',
      partial: (a, m) => `Partial credit: ${a}/${m}. Your answer shows understanding but needs improvement.`,
      overallHigh: 'Keep up the excellent work! Challenge yourself with advanced topics.',
      overallMid: (n) => `Focus on the ${n} questions you missed and practice similar problems.`,
      overallLow: 'Review the basic concepts and seek help from your teacher.',
      headingGoal: '📚 *Learning Goal*',
      headingPerformance: '📝 *Your Performance*',
      headingNext: '🎯 *Next Steps*'
    },
    ur: {
      overallFeedUp: (n) => `اس امتحان میں ${n} سوالات تھے۔`,
      overallFeedBack: (c, p, i) => `آپ نے ${c} سوال مکمل درست، ${p} جزوی درست، اور ${i} غلط کیے۔`,
      learningGoal: (o) => `مقصد: ${o}`,
      testsTopic: (t) => `یہ سوال آپ کی ${t} کی سمجھ کو جانچتا ہے۔`,
      correct: (praise) => `${praise} آپ کا جواب درست ہے۔`,
      incorrectWithAnswer: (a) => `جواب غلط ہے۔ درست جواب: ${a}`,
      incorrect: `جواب غلط ہے۔ دوبارہ کوشش کریں۔`,
      partial: (a, m) => `جزوی نمبر: ${a}/${m}۔ آپ کے جواب میں کچھ درست نکات ہیں۔`,
      overallHigh: 'شاباش! اپنی محنت جاری رکھیں اور نئے موضوعات سیکھیں۔',
      overallMid: (n) => `${n} سوالات پر توجہ دیں اور دوبارہ مشق کریں۔`,
      overallLow: 'بنیادی تصورات دہرائیں اور استاد سے مدد لیں۔'
    },
    'pt-BR': {
      emptyFeedUp: 'Correção da prova concluída.',
      emptyFeedBack: 'Nenhuma questão foi corrigida.',
      emptyFeedForward: 'Confira a configuração da prova.',
      overallFeedUp: (n) => `Esta prova avaliou o seu conhecimento em ${n} questões.`,
      overallFeedBack: (c, p, i) => `Você acertou ${c}, acertou em parte ${p} e errou ${i}.`,
      learningGoal: (o) => `Objetivo de aprendizagem: ${o}`,
      testsTopic: (t) => `Esta questão avalia a sua compreensão de ${t}.`,
      correct: (praise) => `${praise} Sua resposta está correta.`,
      incorrectWithAnswer: (a) => `Resposta incorreta. A resposta correta é: ${a}`,
      incorrect: 'Resposta incorreta. Revise e tente de novo.',
      partial: (a, m) => `Nota parcial: ${a}/${m}. Sua resposta mostra compreensão, mas precisa melhorar.`,
      overallHigh: 'Continue com o excelente trabalho! Desafie-se com temas mais avançados.',
      overallMid: (n) => `Concentre-se nas ${n} questões que você errou e pratique problemas parecidos.`,
      overallLow: 'Revise os conceitos básicos e peça ajuda em sala de aula.',
      headingGoal: '📚 *Objetivo de aprendizagem*',
      headingPerformance: '📝 *Seu desempenho*',
      headingNext: '🎯 *Próximos passos*'
    }
  };

  // Subject names used inside "tests your understanding of …".
  static topicNames = {
    en: {
      math: 'mathematics',
      science: 'science',
      english: 'English language',
      islamiat: 'Islamic studies',
      pak_studies: 'Pakistan studies',
      urdu: 'Urdu language',
      _none: 'this subject',
      _unknown: 'this concept'
    },
    'pt-BR': {
      math: 'matemática',
      science: 'ciências',
      english: 'língua inglesa',
      islamiat: 'estudos islâmicos',
      pak_studies: 'estudos sobre o Paquistão',
      urdu: 'língua urdu',
      _none: 'esta matéria',
      _unknown: 'este conceito'
    }
  };

  /** Supported feedback language for `language` ('en' when not supported). */
  static _lang(language) {
    return language === 'ur' || language === 'pt-BR' ? language : 'en';
  }

  /** Fixed phrase `key` in `lang`, falling back to English. */
  static _phrase(lang, key) {
    const own = this.phrases[lang];
    return own && own[key] !== undefined ? own[key] : this.phrases.en[key];
  }

  // Topic inference patterns
  static topicPatterns = {
    math: /solve|calculate|find.*value|equation|algebra|geometry|number|sum|multiply|divide|fraction/i,
    science: /experiment|hypothesis|atom|molecule|cell|energy|force|reaction|organism/i,
    english: /grammar|sentence|noun|verb|adjective|paragraph|essay|reading|comprehension/i,
    islamiat: /surah|ayat|hadith|prayer|prophet|allah|islam|quran/i,
    pak_studies: /pakistan|history|geography|government|constitution|founder/i,
    urdu: /نثر|نظم|محاورہ|ضرب|قواعد|خلاصہ|مرکزی خیال/
  };

  /**
   * Generate structured feedback for a single question result
   * @param {object} input - Grading input
   * @returns {object} Structured feedback { feedUp, feedBack, feedForward, tier }
   */
  static generate(input) {
    const {
      question,
      learningObjective,
      studentAnswer,
      correctAnswer,
      awarded,
      maxMarks,
      language = 'en'
    } = input;

    const percentage = maxMarks > 0 ? (awarded / maxMarks) * 100 : 0;
    const tier = this._getTier(percentage);
    const lang = this._lang(language);

    // Feed Up: What was the learning goal?
    const feedUp = this._generateFeedUp(question, learningObjective, lang);

    // Feed Back: How did you do?
    const feedBack = this._generateFeedBack(
      studentAnswer, correctAnswer, awarded, maxMarks, tier, lang
    );

    // Feed Forward: What's next?
    const feedForward = this._generateFeedForward(tier, lang);

    return { feedUp, feedBack, feedForward, tier, percentage };
  }

  /**
   * Generate overall session feedback
   * @param {Array} questionResults - All question results
   * @param {string} language - Language code
   * @returns {object} Overall feedback
   */
  static generateOverall(questionResults, language = 'en') {
    // The empty case was English for every language; only pt-BR gets its own.
    const emptyLang = language === 'pt-BR' ? 'pt-BR' : 'en';
    if (!questionResults || questionResults.length === 0) {
      return {
        feedUp: this._phrase(emptyLang, 'emptyFeedUp'),
        feedBack: this._phrase(emptyLang, 'emptyFeedBack'),
        feedForward: this._phrase(emptyLang, 'emptyFeedForward'),
        summary: { correct: 0, partial: 0, incorrect: 0 }
      };
    }

    const lang = this._lang(language);

    const totalAwarded = questionResults.reduce((sum, r) => sum + (r.marksAwarded || r.awarded || 0), 0);
    const totalMax = questionResults.reduce((sum, r) => sum + (r.maxMarks || r.max || 0), 0);
    const percentage = totalMax > 0 ? (totalAwarded / totalMax) * 100 : 0;
    const tier = this._getTier(percentage);

    const correct = questionResults.filter(r => (r.marksAwarded || r.awarded) === (r.maxMarks || r.max)).length;
    const partial = questionResults.filter(r => {
      const awarded = r.marksAwarded || r.awarded || 0;
      const max = r.maxMarks || r.max || 0;
      return awarded > 0 && awarded < max;
    }).length;
    const incorrect = questionResults.filter(r => (r.marksAwarded || r.awarded) === 0).length;

    const feedUp = this._phrase(lang, 'overallFeedUp')(questionResults.length);
    const feedBack = this._phrase(lang, 'overallFeedBack')(correct, partial, incorrect);

    const feedForward = this._generateOverallFeedForward(percentage, tier, incorrect, lang);

    return {
      feedUp,
      feedBack,
      feedForward,
      tier,
      summary: { correct, partial, incorrect, percentage: Math.round(percentage) }
    };
  }

  /**
   * Get performance tier from percentage
   * @param {number} percentage
   * @returns {string} 'high', 'mid', or 'low'
   */
  static _getTier(percentage) {
    if (percentage >= 80) return 'high';
    if (percentage >= 50) return 'mid';
    return 'low';
  }

  /**
   * Generate Feed Up message (learning goal)
   * @param {string} question - Question text
   * @param {string} learningObjective - Explicit objective if available
   * @param {string} lang - Language code
   * @returns {string}
   */
  static _generateFeedUp(question, learningObjective, lang) {
    if (learningObjective) {
      return this._phrase(lang, 'learningGoal')(learningObjective);
    }

    const topic = this._inferTopic(question, lang);
    return this._phrase(lang, 'testsTopic')(topic);
  }

  /**
   * Generate Feed Back message (performance feedback)
   * @param {string} studentAnswer
   * @param {string} correctAnswer
   * @param {number} awarded
   * @param {number} maxMarks
   * @param {string} tier
   * @param {string} lang
   * @returns {string}
   */
  static _generateFeedBack(studentAnswer, correctAnswer, awarded, maxMarks, tier, lang) {
    const templates = this.templates[lang] || this.templates.en;

    if (awarded === maxMarks) {
      const praise = this._randomChoice(templates[tier].feedBack);
      return this._phrase(lang, 'correct')(praise);
    }

    if (awarded === 0) {
      return correctAnswer
        ? this._phrase(lang, 'incorrectWithAnswer')(correctAnswer)
        : this._phrase(lang, 'incorrect');
    }

    // Partial credit
    return this._phrase(lang, 'partial')(awarded, maxMarks);
  }

  /**
   * Generate Feed Forward message (next steps)
   * @param {string} tier
   * @param {string} lang
   * @returns {string}
   */
  static _generateFeedForward(tier, lang) {
    const templates = this.templates[lang] || this.templates.en;
    return this._randomChoice(templates[tier].feedForward);
  }

  /**
   * Generate overall Feed Forward based on performance
   * @param {number} percentage
   * @param {string} tier
   * @param {number} incorrectCount
   * @param {string} lang
   * @returns {string}
   */
  static _generateOverallFeedForward(percentage, tier, incorrectCount, lang) {
    if (tier === 'high') return this._phrase(lang, 'overallHigh');
    if (tier === 'mid') return this._phrase(lang, 'overallMid')(incorrectCount);
    return this._phrase(lang, 'overallLow');
  }

  /**
   * Infer topic from question text
   * @param {string} question
   * @param {string} [lang='en'] - names are English except for pt-BR (Urdu
   *   sentences have always embedded the English subject name)
   * @returns {string}
   */
  static _inferTopic(question, lang = 'en') {
    const names = this.topicNames[lang] || this.topicNames.en;
    if (!question) return names._none;

    for (const [topic, pattern] of Object.entries(this.topicPatterns)) {
      if (pattern.test(question)) {
        return names[topic] || topic;
      }
    }

    return names._unknown;
  }

  /**
   * Pick random element from array
   * @param {Array} arr
   * @returns {*}
   */
  static _randomChoice(arr) {
    if (!arr || arr.length === 0) return '';
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /**
   * Format feedback for WhatsApp display
   * @param {object} feedback - Structured feedback object
   * @param {string} [language='en'] - headings are English except for pt-BR
   * @returns {string} Formatted message
   */
  static formatForWhatsApp(feedback, language = 'en') {
    const { feedUp, feedBack, feedForward } = feedback;
    const lang = language === 'pt-BR' ? 'pt-BR' : 'en';

    return `${this._phrase(lang, 'headingGoal')}
${feedUp}

${this._phrase(lang, 'headingPerformance')}
${feedBack}

${this._phrase(lang, 'headingNext')}
${feedForward}`;
  }
}

module.exports = FeedbackService;
