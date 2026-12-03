/**
 * Question Detector Service for Exam Checker
 * Analyzes OCR results to detect students and question types
 *
 * Created: 2026-01-24
 * Bead: (OCR dependency)
 */

const { logToFile } = require('../../utils/logger');
const { localized } = require('./exam-checker.copy');

/**
 * A question number as grading compares it: "Q1", "q.1", "Question 1", "1)"
 * and "1" all become "1"; "1(a)" becomes "1a". Same rule as
 * GradingService._normalizeQuestionId, so a scheme id "Q<n>" finds question n
 * on every student's page.
 * @param {*} value
 * @returns {string}
 */
function normalizeQuestionNumber(value) {
  return String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^(question|q)(?=\d)/, '');
}

/** Numbers first in numeric order (2 before 10), then anything else. */
function compareQuestionNumbers(a, b) {
  return String(a).localeCompare(String(b), undefined, { numeric: true });
}

// Question type patterns
const QUESTION_TYPE_PATTERNS = {
  mcq: [
    /\([A-D]\)/i,
    /\b[A-D]\.\s/,
    /circle.*correct/i,
    /choose.*correct/i,
    /tick.*correct/i
  ],
  true_false: [
    /true\s*\/\s*false/i,
    /T\s*\/\s*F/,
    /mark.*true.*false/i
  ],
  fill_blank: [
    /_+/,
    /fill.*blank/i,
    /complete.*sentence/i
  ],
  short_answer: [
    /answer.*briefly/i,
    /write.*short/i,
    /in.*words/i,
    /\(\d+\s*marks?\)/i
  ],
  essay: [
    /explain.*detail/i,
    /discuss/i,
    /describe.*length/i,
    /write.*essay/i,
    /\(10\+?\s*marks?\)/i
  ],
  math: [
    /solve/i,
    /calculate/i,
    /find.*value/i,
    /simplify/i,
    /evaluate/i,
    /\d+\s*[+\-×÷=]\s*\d+/
  ]
};

class QuestionDetectorService {
  /**
   * Analyze OCR results to extract students and questions
   * @param {object} ocrResults - Batch OCR results from OCRService
   * @returns {object} { students, questions }
   */
  static async analyze(ocrResults) {
    logToFile('🔍 Analyzing OCR results', {
      pageCount: ocrResults.totalPages,
      successRate: ocrResults.successRate
    });

    const students = this._detectStudents(ocrResults.pages);
    const questions = this._detectQuestions(ocrResults.pages);

    logToFile('✅ Analysis complete', {
      studentsFound: students.length,
      questionsFound: questions.length
    });

    return { students, questions };
  }

  /**
   * Detect students from OCR pages.
   *
   * A page with a readable name belongs to that student. A page without one
   * still belongs to someone: it is the previous page's student when it
   * carries on that student's question numbering (Q6-Q10 after Q1-Q5, or a
   * page with no questions read), otherwise a new student labelled
   * "Student 1", "Student 2"… ("Estudante 1"… in pt-BR). Without this, a class
   * set photographed with no names graded nobody.
   * @param {Array} pages - OCR page results
   * @returns {Array} Detected students
   */
  static _detectStudents(pages) {
    const studentMap = new Map();
    let previous = null; // { student, numbers:Set }
    let unnamedCount = 0;

    const addPage = (key, makeStudent, page) => {
      if (!studentMap.has(key)) {
        studentMap.set(key, { student: { ...makeStudent(), pageNumbers: [page.pageNumber] }, numbers: new Set() });
      } else {
        studentMap.get(key).student.pageNumbers.push(page.pageNumber);
      }
      const entry = studentMap.get(key);
      this._pageQuestionNumbers(page).forEach((n) => entry.numbers.add(n));
      previous = entry;
    };

    for (const page of pages) {
      if (!page.success) continue;

      // Try to find student name from structured data
      if (page.studentName) {
        addPage(`name:${page.studentName.toLowerCase().trim()}`, () => ({
          name: page.studentName,
          rollNumber: page.rollNumber,
          confidence: page.confidence || 0.7
        }), page);
        continue;
      }

      // Try to extract from raw text
      const extracted = this._extractStudentFromText(page.rawText);
      if (extracted) {
        addPage(`name:${extracted.name.toLowerCase().trim()}`, () => ({ ...extracted, confidence: 0.6 }), page);
        continue;
      }

      // No name: the previous student's next page, or a new unnamed student
      const numbers = this._pageQuestionNumbers(page);
      if (previous && numbers.every((n) => !previous.numbers.has(n))) {
        previous.student.pageNumbers.push(page.pageNumber);
        numbers.forEach((n) => previous.numbers.add(n));
        continue;
      }
      unnamedCount += 1;
      const label = localized('unnamedStudent', `Student ${unnamedCount}`, unnamedCount);
      addPage(`unnamed:${unnamedCount}`, () => ({ name: label, rollNumber: null, confidence: 0.5, unnamed: true }), page);
    }

    return Array.from(studentMap.values()).map((entry) => entry.student);
  }

  /** The normalized question numbers read on a page. */
  static _pageQuestionNumbers(page) {
    return (page.questions || [])
      .map((q) => normalizeQuestionNumber(q.number))
      .filter(Boolean);
  }

  /**
   * Extract student info from raw text
   * @param {string} text - Raw OCR text
   * @returns {object|null} Student info or null
   */
  static _extractStudentFromText(text) {
    if (!text) return null;

    // Common patterns for student names
    const namePatterns = [
      /name[:\s]+([A-Za-z\s]+?)(?:\n|roll|class|date)/i,
      /nome[:\s]+([\p{L}\s'.-]+?)\s*(?:\n|turma|s[ée]rie|data|escola|$)/iu,  // Portuguese
      /student[:\s]+([A-Za-z\s]+?)(?:\n|roll|class)/i,
      /نام[:\s]+([^\n]+)/,  // Urdu
    ];

    const rollPatterns = [
      /roll\s*(?:no\.?|number)?[:\s]+(\d+)/i,
      /id[:\s]+(\d+)/i,
      /رول\s*نمبر[:\s]+(\d+)/
    ];

    let name = null;
    let rollNumber = null;

    for (const pattern of namePatterns) {
      const match = text.match(pattern);
      if (match) {
        name = match[1].trim();
        break;
      }
    }

    for (const pattern of rollPatterns) {
      const match = text.match(pattern);
      if (match) {
        rollNumber = match[1].trim();
        break;
      }
    }

    return name ? { name, rollNumber } : null;
  }

  /**
   * Detect questions from OCR pages
   * @param {Array} pages - OCR page results
   * @returns {Array} Detected questions with types
   */
  static _detectQuestions(pages) {
    // Each question's id is its own number ("Q3" for question 3), never a
    // count across pages: with two students a running count made the second
    // student's Q1 "Q4", and grading filed answers under the wrong questions.
    const allQuestions = [];

    for (const page of pages) {
      if (!page.success) continue;

      // Use pre-parsed questions if available
      if (page.questions && page.questions.length > 0) {
        page.questions.forEach((q, index) => {
          const number = normalizeQuestionNumber(q.number) || String(index + 1);
          allQuestions.push({
            id: `Q${number}`,
            number,
            text: q.questionText || '',
            type: this._detectQuestionType(q.questionText || ''),
            studentAnswer: q.studentAnswer || '',
            pageNumber: page.pageNumber,
            confidence: q.confidence || 0.7
          });
        });
        continue;
      }

      // Parse questions from raw text
      const parsedQuestions = this._parseQuestionsFromRawText(page.rawText, page.pageNumber);
      for (const q of parsedQuestions) {
        allQuestions.push({ ...q, id: `Q${q.number}`, number: String(q.number) });
      }
    }

    // Deduplicate similar questions
    return this._deduplicateQuestions(allQuestions);
  }

  /**
   * Parse questions from raw text
   * @param {string} text - Raw OCR text
   * @param {number} pageNumber - Page number
   * @returns {Array} Parsed questions
   */
  static _parseQuestionsFromRawText(text, pageNumber) {
    if (!text) return [];

    const questions = [];
    const lines = text.split('\n');

    let currentQuestion = null;
    let currentAnswer = [];

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Check if this is a new question
      const qMatch = trimmed.match(/^(?:Q\.?\s*)?(\d+)[.):\s]/i);
      if (qMatch) {
        // Save previous question
        if (currentQuestion) {
          currentQuestion.studentAnswer = currentAnswer.join('\n').trim();
          questions.push(currentQuestion);
        }

        // Start new question
        currentQuestion = {
          number: parseInt(qMatch[1]),
          text: trimmed.substring(qMatch[0].length).trim(),
          type: this._detectQuestionType(trimmed),
          pageNumber,
          confidence: 0.7
        };
        currentAnswer = [];
      } else if (currentQuestion) {
        // Add to current answer
        currentAnswer.push(trimmed);
      }
    }

    // Don't forget the last question
    if (currentQuestion) {
      currentQuestion.studentAnswer = currentAnswer.join('\n').trim();
      questions.push(currentQuestion);
    }

    return questions;
  }

  /**
   * Detect question type from text
   * @param {string} text - Question text
   * @returns {string} Question type
   */
  static _detectQuestionType(text) {
    if (!text) return 'short_answer';

    for (const [type, patterns] of Object.entries(QUESTION_TYPE_PATTERNS)) {
      for (const pattern of patterns) {
        if (pattern.test(text)) {
          return type;
        }
      }
    }

    // Default based on text length
    if (text.length < 50) return 'short_answer';
    return 'essay';
  }

  /**
   * One entry per question number: every student's page repeats the same
   * questions. The reading with text wins over one without, then the more
   * confident one.
   * @param {Array} questions - All detected questions
   * @returns {Array} Deduplicated questions, in question order
   */
  static _deduplicateQuestions(questions) {
    const seen = new Map();
    const better = (q, current) => {
      if (Boolean(q.text) !== Boolean(current.text)) return Boolean(q.text);
      return q.confidence > current.confidence;
    };

    for (const q of questions) {
      const current = seen.get(q.id);
      if (!current || better(q, current)) {
        seen.set(q.id, q);
      }
    }

    return Array.from(seen.values()).sort((a, b) => compareQuestionNumbers(a.number, b.number));
  }
}

module.exports = QuestionDetectorService;
