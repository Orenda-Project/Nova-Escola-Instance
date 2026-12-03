'use strict';
/**
 * A voice note sent while a reading assessment waits for the student's
 * recording (or a comprehension answer) belongs to the assessment — not to the
 * pending "what is your name?" registration question, which used to swallow
 * the student's reading as the teacher's name.
 */

jest.mock('../../bot/shared/utils/logger', () => ({ logToFile: jest.fn() }));
jest.mock('../../bot/shared/services/llm-client', () => ({ getClient: () => ({}) }));
jest.mock('../../bot/shared/services/whatsapp.service', () => ({}));
jest.mock('../../bot/shared/services/cache/railway-redis.service', () => ({}));
let mockRows = [];
const mockGte = jest.fn();
jest.mock('../../bot/shared/config/supabase', () => {
  const b = {
    select: () => b, eq: () => b, order: () => b,
    gte: (...a) => { mockGte(...a); return b; },
    limit: async () => ({ data: mockRows, error: null }),
  };
  return { from: () => b };
});
const mockFindFlow = jest.fn(async () => null);
jest.mock('../../bot/shared/services/redis-comprehension.service', () => ({ findActiveFlowByUser: (...a) => mockFindFlow(...a) }));

const ReadingAssessmentService = require('../../bot/shared/services/reading-assessment.service');

beforeEach(() => { mockRows = []; mockFindFlow.mockResolvedValue(null); });

describe('ReadingAssessmentService.awaitsStudentVoice', () => {
  test('true while a passage waits for its recording (last 30 minutes)', async () => {
    mockRows = [{ id: 'a-1' }];
    await expect(ReadingAssessmentService.awaitsStudentVoice('u-1')).resolves.toBe(true);
    expect(mockGte).toHaveBeenCalledWith('created_at', expect.any(String));
  });

  test('true during a comprehension flow', async () => {
    mockFindFlow.mockResolvedValue({ assessment_id: 'a-1' });
    await expect(ReadingAssessmentService.awaitsStudentVoice('u-1')).resolves.toBe(true);
  });

  test('false otherwise, and false (never throws) when a lookup fails', async () => {
    await expect(ReadingAssessmentService.awaitsStudentVoice('u-1')).resolves.toBe(false);
    mockFindFlow.mockRejectedValue(new Error('redis down'));
    await expect(ReadingAssessmentService.awaitsStudentVoice('u-1')).resolves.toBe(false);
  });
});
