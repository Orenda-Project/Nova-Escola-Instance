/**
 * Coaching Helpers Service
 * Utility functions for coaching workflow
 *
 * Responsibilities:
 * - Generate encouraging messages
 * - Determine output language
 * - Record quality metrics
 * - Calculate costs
 *
 * Extracted from coaching.service.js as part of Phase 2 refactoring
 */

const supabase = require('../../config/supabase');
const { logToFile } = require('../../utils/logger');
const { getForcedLanguage } = require('../../config/supported-languages');

// The line after a recording is transcribed: the model's instructions and the
// fallback when the model can't be reached, per language (English otherwise).
const ENCOURAGEMENT = Object.freeze({
  en: {
    system: 'You are a supportive teaching coach in Pakistan. Generate a brief, warm, encouraging message (1-2 sentences max) acknowledging a teacher after they complete a classroom recording. Be authentic and specific, using their name and the lesson duration.',
    fallback: (name, minutes) => `✅ Transcription complete${name ? `, ${name}` : ''}! You taught for ${minutes} minutes - that's great stamina! 💪`,
  },
  'pt-BR': {
    system: 'You are a warm teaching coach for Brazilian public-school teachers. Write ONLY in Brazilian Portuguese (never English or European Portuguese): a brief, warm, encouraging message (1-2 sentences max) for a teacher who just sent a classroom recording. Address the teacher as "você", use their name and the lesson length, and stay gender-neutral (no adjective or participle that refers to the teacher, such as "pronto/pronta").',
    fallback: (name, minutes) => `✅ Transcrição concluída${name ? `, ${name}` : ''}! Você deu ${minutes} minutos de aula — que fôlego! 💪`,
  },
});

class CoachingHelpersService {
  /**
   * Generate encouraging message after transcription
   * @param {string|null} firstName - Teacher's first name (may be missing)
   * @param {number} durationSeconds - Audio duration in seconds
   * @param {string} [language] - coaching language; a forced deployment's wins
   * @returns {Promise<string>} Encouraging message
   */
  static async generateEncouragingMessage(firstName, durationSeconds, language) {
    const copy = ENCOURAGEMENT[getForcedLanguage() || language] || ENCOURAGEMENT.en;
    const durationMinutes = Math.round(durationSeconds / 60);
    try {
      // See the note in pic-to-lp/classifier.service.js: llm-client is the single
      // LLM entry point, and a direct OpenAI client breaks an OpenRouter deployment.
      const openai = require('../llm-client').getClient();

      const response = await openai.chat.completions.create({
        model: 'gpt-4o',
        messages: [
          { role: 'system', content: copy.system },
          {
            role: 'user',
            content: `Teacher's name: ${firstName || '(unknown — use no name)'}\nLesson duration: ${durationMinutes} minutes\n\nGenerate an encouraging message.`
          }
        ],
        max_tokens: 100,
        temperature: 0.8
      });

      return `✅ ${response.choices[0].message.content.trim()}`;
    } catch (error) {
      logToFile('Warning: Failed to generate encouraging message, using fallback', {
        error: error.message
      });
      return copy.fallback(firstName, durationMinutes);
    }
  }

  /**
   * Determine output language for voice debrief
   * @param {string} userId - User ID
   * @param {string} sessionId - Session ID
   * @param {string} transcriptLanguage - Language detected in transcript
   * @returns {Promise<string>} Language code ('ur', 'en', etc.)
   */
  static async determineOutputLanguage(userId, sessionId, transcriptLanguage) {
    // Single-language deployment: the debrief is always in that language.
    const forced = getForcedLanguage();
    if (forced) return forced;

    try {
      // Get recent conversation messages to detect user's communication language
      const { data: recentMessages } = await supabase
        .from('conversations')
        .select('input_language, output_language')
        .eq('user_id', userId)
        .eq('session_id', sessionId)
        .order('created_at', { ascending: false })
        .limit(5);

      if (recentMessages && recentMessages.length > 0) {
        // Find most recent user message language
        for (const msg of recentMessages) {
          if (msg.input_language && msg.input_language !== 'mixed') {
            return msg.input_language;
          }
        }
      }

      // Fallback to transcript language
      return transcriptLanguage || 'ur';
    } catch (error) {
      logToFile('Warning: Could not determine output language, defaulting to Urdu', {
        error: error.message
      });
      return 'ur';
    }
  }

  /**
   * Record quality metrics for coaching session
   * @param {object} session - Coaching session object
   * @returns {Promise<void>}
   */
  static async recordQualityMetrics(session) {
    try {
      const processingTime = new Date(session.completed_at) - new Date(session.created_at);
      const transcriptionTime = new Date(session.transcription_completed_at) - new Date(session.transcription_started_at);
      const analysisTime = new Date(session.analysis_completed_at) - new Date(session.analysis_started_at);

      await supabase
        .from('coaching_quality_metrics')
        .insert({
          coaching_session_id: session.id,
          diarization_confidence: session.diarization_confidence,
          processing_time_seconds: Math.round(processingTime / 1000),
          transcription_time_seconds: Math.round(transcriptionTime / 1000),
          analysis_time_seconds: Math.round(analysisTime / 1000),
          session_cost: session.total_cost,
          had_errors: false,
          retry_count: 0,
          created_at: new Date().toISOString()
        });

      logToFile('Quality metrics recorded', { coachingSessionId: session.id });
    } catch (error) {
      logToFile('Warning: Failed to record quality metrics (non-critical)', {
        error: error.message,
        coachingSessionId: session.id
      });
    }
  }

  /**
   * Calculate total cost for coaching session
   * @param {number} transcriptionCost - Cost of transcription
   * @param {number} analysisCost - Cost of analysis
   * @param {number} reportCost - Cost of report generation
   * @param {number} voiceCost - Cost of voice debrief
   * @returns {number} Total cost
   */
  static calculateTotalCost(transcriptionCost = 0, analysisCost = 0, reportCost = 0, voiceCost = 0) {
    return transcriptionCost + analysisCost + reportCost + voiceCost;
  }
}

module.exports = CoachingHelpersService;
