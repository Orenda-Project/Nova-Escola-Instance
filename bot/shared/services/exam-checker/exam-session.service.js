/**
 * Exam Session Service
 * Manages exam checking sessions in Supabase + Redis
 *
 * Created: 2026-01-24
 * Bead: (orchestrator dependency)
 */

const supabase = require('../../config/supabase');
const redisService = require('../cache/railway-redis.service');
const { logToFile } = require('../../utils/logger');

// Redis key prefix and TTL
const REDIS_PREFIX = 'exam_session:';
const REDIS_TTL = 60 * 60 * 24; // 24 hours

// A session untouched this long is abandoned: it is no longer the teacher's
// active session, so their later messages ("menu", chat, a new exam) are not
// read as exam input. A new exam then starts a fresh session.
const SESSION_MAX_IDLE_MS = 24 * 60 * 60 * 1000;

// addImage is a read-modify-write of original_images; photos sent together
// arrive as concurrent handlers, so each session's appends run one at a time.
const imageAppendQueues = new Map();

/**
 * Was this session touched within SESSION_MAX_IDLE_MS? A row with no
 * timestamp counts as fresh (nothing to judge it by).
 * @param {object} session
 * @returns {boolean}
 */
function isFresh(session) {
  const stamp = Date.parse(session?.updated_at || session?.created_at || '');
  if (Number.isNaN(stamp)) return true;
  return Date.now() - stamp <= SESSION_MAX_IDLE_MS;
}

class ExamSessionService {
  /**
   * Get or create an exam session for a user
   * @param {string} userId - User UUID
   * @param {string} [from] - The channel identifier this request came in on
   *   (a bare WhatsApp phone number, or "slack:<id>") — only used if a NEW
   *   session is created; an existing session already has its own stored
   *   value from when it was first created.
   * @returns {object} Session object
   */
  static async getOrCreate(userId, from) {
    // Check Redis first for active session
    const cachedSession = await this._getFreshFromRedis(userId);
    if (cachedSession) {
      return cachedSession;
    }

    // Check Supabase for active session
    const { data: existingSession, error } = await supabase
      .from('exam_check_sessions')
      .select('*')
      .eq('user_id', userId)
      .not('status', 'in', '("completed","cancelled","error")')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (existingSession && !error && isFresh(existingSession)) {
      await this._saveToRedis(userId, existingSession);
      return existingSession;
    }

    // Create new session
    return this._createSession(userId, from);
  }

  /**
   * Get active session for user (without creating new one)
   * @param {string} userId - User UUID
   * @returns {object|null} Session or null
   */
  static async getActive(userId) {
    // Check Redis first
    const cachedSession = await this._getFreshFromRedis(userId);
    if (cachedSession) {
      return cachedSession;
    }

    // Check Supabase
    const { data, error } = await supabase
      .from('exam_check_sessions')
      .select('*')
      .eq('user_id', userId)
      .not('status', 'in', '("completed","cancelled","error")')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    if (data && !error && isFresh(data)) {
      await this._saveToRedis(userId, data);
      return data;
    }

    return null;
  }

  /**
   * Get session by ID
   * @param {string} sessionId - Session UUID
   * @returns {object|null} Session or null
   */
  static async getById(sessionId) {
    const { data, error } = await supabase
      .from('exam_check_sessions')
      .select('*')
      .eq('id', sessionId)
      .single();

    if (error) {
      logToFile('❌ Failed to get session by ID', { sessionId, error: error.message });
      return null;
    }

    return data;
  }

  /**
   * Create a new exam session
   * @param {string} userId - User UUID
   * @param {string} [from] - The channel identifier this request came in on
   *   (a bare WhatsApp phone number, or "slack:<id>") — stored on the row so
   *   later delivery (grading results, progress updates) never has to
   *   re-derive it from users.phone_number, which is WhatsApp-only.
   * @returns {object} New session
   */
  static async _createSession(userId, from) {
    const { data, error } = await supabase
      .from('exam_check_sessions')
      .insert({
        user_id: userId,
        status: 'collecting_images',
        original_images: [],
        recipient_identifier: from || null
      })
      .select()
      .single();

    if (error) {
      logToFile('❌ Failed to create exam session', { userId, error: error.message });
      throw new Error('Failed to create exam session');
    }

    logToFile('✅ Created new exam session', { sessionId: data.id, userId });
    await this._saveToRedis(userId, data);
    return data;
  }

  /**
   * Add an image to the session. Appends for one session run one at a time,
   * so photos sent together are all kept.
   * @param {string} sessionId - Session UUID
   * @param {string} imageUrl - R2 URL of the image
   * @returns {Promise<number>} how many images the session now has
   */
  static async addImage(sessionId, imageUrl) {
    const previous = imageAppendQueues.get(sessionId) || Promise.resolve();
    const append = previous.catch(() => {}).then(() => this._appendImage(sessionId, imageUrl));
    imageAppendQueues.set(sessionId, append);
    try {
      return await append;
    } finally {
      if (imageAppendQueues.get(sessionId) === append) imageAppendQueues.delete(sessionId);
    }
  }

  static async _appendImage(sessionId, imageUrl) {
    // Get current session
    const session = await this.getById(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    const images = session.original_images || [];
    const newImage = {
      url: imageUrl,
      uploadedAt: new Date().toISOString(),
      pageNumber: images.length + 1
    };
    const updatedAt = new Date().toISOString();

    const { error } = await supabase
      .from('exam_check_sessions')
      .update({
        original_images: [...images, newImage],
        updated_at: updatedAt
      })
      .eq('id', sessionId);

    if (error) {
      logToFile('❌ Failed to add image to session', { sessionId, error: error.message });
      throw new Error('Failed to add image');
    }

    // Update Redis cache
    const updatedSession = { ...session, original_images: [...images, newImage], updated_at: updatedAt };
    await this._saveToRedis(session.user_id, updatedSession);

    logToFile('📷 Image added to session', { sessionId, imageCount: images.length + 1 });
    return images.length + 1;
  }

  /**
   * Update session status
   * @param {string} sessionId - Session UUID
   * @param {string} status - New status
   * @param {object} additionalUpdates - Additional fields to update
   */
  static async updateStatus(sessionId, status, additionalUpdates = {}) {
    const updates = {
      status,
      updated_at: new Date().toISOString(),
      ...additionalUpdates
    };

    // Set processing timestamps. Grading is stamped too: the stale sweep
    // (exam-grading.worker.js) reads processing_started_at, and the OCR stamp
    // is as old as the time the teacher spent typing the answer key.
    if (status === 'processing_ocr' || status === 'grading') {
      updates.processing_started_at = new Date().toISOString();
    }
    if (['completed', 'error', 'cancelled'].includes(status)) {
      updates.processing_completed_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from('exam_check_sessions')
      .update(updates)
      .eq('id', sessionId)
      .select()
      .single();

    if (error) {
      logToFile('❌ Failed to update session status', { sessionId, status, error: error.message });
      throw new Error('Failed to update session status');
    }

    // Update Redis cache
    if (data) {
      await this._saveToRedis(data.user_id, data);
    }

    // Clear Redis if session ended
    if (['completed', 'error', 'cancelled'].includes(status) && data) {
      await this._clearFromRedis(data.user_id);
    }

    logToFile('📝 Session status updated', { sessionId, status });
    return data;
  }

  /**
   * Update session with arbitrary fields
   * @param {string} sessionId - Session UUID
   * @param {object} updates - Fields to update
   */
  static async update(sessionId, updates) {
    const { data, error } = await supabase
      .from('exam_check_sessions')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', sessionId)
      .select()
      .single();

    if (error) {
      logToFile('❌ Failed to update session', { sessionId, error: error.message });
      throw new Error('Failed to update session');
    }

    // Update Redis cache
    if (data) {
      await this._saveToRedis(data.user_id, data);
    }

    return data;
  }

  /**
   * Add answer to marking scheme
   * @param {string} sessionId - Session UUID
   * @param {string} questionId - Question ID
   * @param {object} answer - Answer object
   */
  static async addAnswer(sessionId, questionId, answer) {
    const session = await this.getById(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }

    const markingScheme = session.marking_scheme || { questions: [], totalMarks: 0 };
    const existingIndex = markingScheme.questions.findIndex(q => q.id === questionId);

    const questionAnswer = {
      id: questionId,
      answer: answer.answer,
      marks: answer.marks || 1,
      type: answer.type || 'short',
      rubric: answer.rubric || null
    };

    if (existingIndex >= 0) {
      markingScheme.questions[existingIndex] = questionAnswer;
    } else {
      markingScheme.questions.push(questionAnswer);
    }

    // Recalculate total marks
    markingScheme.totalMarks = markingScheme.questions.reduce((sum, q) => sum + (q.marks || 0), 0);

    await this.update(sessionId, { marking_scheme: markingScheme });
    logToFile('📝 Answer added to marking scheme', { sessionId, questionId });
  }

  // ==================== REDIS HELPERS ====================

  // These go through railway-redis.service's own API (get/setex/delete), which
  // is already null-safe when REDIS_URL is unset. They previously called
  // `redisService.getClient()` — a method that does not exist — and then
  // `redis.setEx`, which is the node-redis spelling, not ioredis's `setex`. The
  // try/catch hid both, so every read and write here failed silently and the
  // cache never once worked; each call did a wasted round trip to nothing before
  // falling back to the database.

  /** The cached session, unless it has been idle past SESSION_MAX_IDLE_MS. */
  static async _getFreshFromRedis(userId) {
    const cached = await this._getFromRedis(userId);
    if (!cached) return null;
    if (isFresh(cached)) return cached;
    await this._clearFromRedis(userId);
    return null;
  }

  static async _getFromRedis(userId) {
    try {
      const data = await redisService.get(`${REDIS_PREFIX}${userId}`);
      if (!data) return null;
      return typeof data === 'string' ? JSON.parse(data) : data;
    } catch (error) {
      logToFile('⚠️ Redis get failed', { userId, error: error.message });
      return null;
    }
  }

  static async _saveToRedis(userId, session) {
    try {
      await redisService.setex(`${REDIS_PREFIX}${userId}`, REDIS_TTL, JSON.stringify(session));
    } catch (error) {
      logToFile('⚠️ Redis save failed', { userId, error: error.message });
    }
  }

  static async _clearFromRedis(userId) {
    try {
      await redisService.delete(`${REDIS_PREFIX}${userId}`);
    } catch (error) {
      logToFile('⚠️ Redis clear failed', { userId, error: error.message });
    }
  }
}

ExamSessionService.SESSION_MAX_IDLE_MS = SESSION_MAX_IDLE_MS;

module.exports = ExamSessionService;
