/**
 * Delivery Service for Exam Checker
 * Sends graded results to users via WhatsApp
 *
 * Created: 2026-01-24
 * Bead: (annotation dependency)
 */

const whatsappService = require('../whatsapp.service');
const { logToFile } = require('../../utils/logger');
const { localized, isPtBr } = require('./exam-checker.copy');

class DeliveryService {
  /**
   * Send grading results to user
   * @param {object} session - Exam session with grading results
   * @param {string} userId - User ID (for logging only — delivery targets
   *   session.recipient_identifier, the exact channel this session
   *   originated on, never a users.phone_number re-derivation, which is
   *   WhatsApp-only and would misdeliver a Slack-originated session)
   */
  static async sendResults(session, userId) {
    logToFile('📤 Starting result delivery', {
      sessionId: session.id,
      userId
    });

    const gradingResults = session.grading_results || { successful: [], failed: [], summary: {} };
    const annotatedImages = session.annotated_images || [];

    const phoneNumber = session.recipient_identifier;
    if (!phoneNumber) {
      throw new Error('Session has no recipient_identifier — cannot deliver results');
    }

    // 1. Send summary message
    await this._sendSummaryMessage(phoneNumber, session, gradingResults);

    // 2. Send annotated images (up to 10)
    await this._sendAnnotatedImages(phoneNumber, annotatedImages);

    // 3. Send individual grade cards
    await this._sendGradeCards(phoneNumber, gradingResults.successful);

    // 4. Send portal link
    await this._sendPortalLink(phoneNumber, session);

    logToFile('✅ Result delivery complete', { sessionId: session.id });
  }

  /**
   * Send summary message with overall stats
   */
  static async _sendSummaryMessage(phoneNumber, session, gradingResults) {
    const { summary } = gradingResults;
    const studentCount = gradingResults.successful.length;
    const failedCount = gradingResults.failed.length;

    let message = localized('gradingComplete', `✅ *Exam Grading Complete!*\n\n`);
    message += localized('summary', `📊 *Summary:*\n`);
    message += localized('studentsGraded', `• Students graded: ${studentCount}\n`, studentCount);

    if (failedCount > 0) {
      message += localized('failedToGrade', `• Failed to grade: ${failedCount}\n`, failedCount);
    }

    if (summary) {
      message += localized('averageScore', `• Average score: ${summary.averagePercentage}%\n`, summary.averagePercentage);
      message += localized('highest', `• Highest: ${summary.highestScore}%\n`, summary.highestScore);
      message += localized('lowest', `• Lowest: ${summary.lowestScore}%\n\n`, summary.lowestScore);

      // Grade distribution (letter grades: not on a pt-BR deployment, which
      // grades 0-10 — the average, highest and lowest above already say it)
      if (summary.gradeDistribution && !isPtBr()) {
        message += localized('distribution', `📈 *Grade Distribution:*\n`);
        for (const [grade, count] of Object.entries(summary.gradeDistribution)) {
          message += localized('distributionLine', `${grade}: ${count} student${count !== 1 ? 's' : ''}\n`, grade, count);
        }
      }
    }

    await whatsappService.sendMessage(phoneNumber, message);
  }

  /**
   * Send annotated exam images
   */
  static async _sendAnnotatedImages(phoneNumber, annotatedImages) {
    let imagesSent = 0;
    const MAX_IMAGES = 10;

    for (const studentImages of annotatedImages) {
      if (imagesSent >= MAX_IMAGES) {
        await whatsappService.sendMessage(
          phoneNumber,
          localized('firstImages', `📷 Showing first ${MAX_IMAGES} annotated exams. View all in the portal.`, MAX_IMAGES)
        );
        break;
      }

      for (const imageUrl of studentImages.images || []) {
        if (imagesSent >= MAX_IMAGES) break;

        try {
          // A URL, not a file path: sendImageFromUrl lets the channel driver
          // fetch it (an R2 object, or a file:// page kept on local disk).
          await whatsappService.sendImageFromUrl(phoneNumber, imageUrl, localized('gradedExamCaption', `${studentImages.student}'s graded exam`, studentImages.student));
          imagesSent++;

          // Rate limiting
          await this._delay(500);
        } catch (error) {
          logToFile('⚠️ Failed to send image', { error: error.message });
        }
      }
    }
  }

  /**
   * Send individual grade cards for each student
   */
  static async _sendGradeCards(phoneNumber, successfulResults) {
    // Only send individual cards if <= 5 students
    if (successfulResults.length > 5) {
      return; // Summary is enough for larger batches
    }

    for (const result of successfulResults) {
      const { student, marksAwarded, totalMarks, percentage, grade, questionResults } = result;

      let card = `📝 *${student.name}*`;
      if (student.rollNumber) {
        card += ` (${student.rollNumber})`;
      }
      card += `\n\n`;

      card += localized('score', `🎯 Score: ${marksAwarded}/${totalMarks} (${percentage}%)\n`, marksAwarded, totalMarks, percentage);
      card += localized('grade', `📊 Grade: ${grade}\n\n`, grade, percentage);

      // Question breakdown (brief)
      if (questionResults && questionResults.length <= 10) {
        card += localized('breakdown', `*Question Breakdown:*\n`);
        for (const qr of questionResults) {
          const emoji = qr.marksAwarded === qr.maxMarks ? '✅' :
                       qr.marksAwarded > 0 ? '🟡' : '❌';
          card += `${emoji} ${qr.questionId}: ${qr.marksAwarded}/${qr.maxMarks}\n`;
        }
      }

      await whatsappService.sendMessage(phoneNumber, card);
      await this._delay(300);
    }
  }

  /**
   * Send portal link for detailed view. No-op when PORTAL_URL isn't
   * configured — the grades + annotated PDF have already been delivered;
   * this is just the optional follow-up.
   */
  static async _sendPortalLink(phoneNumber, session) {
    const portalBase = require('../../config/branding').portalUrl();
    if (!portalBase) {
      logToFile('⚠️ PORTAL_URL not configured — skipping portal-link follow-up', {
        sessionId: session.id,
      });
      return;
    }
    // The portal has no per-exam page (/portal/exams/:id is a 404); results
    // are on its dashboard.
    const examUrl = `${portalBase}/portal/dashboard`;

    const message = localized('portalMessage', `🔗 *View & Edit Results*\n\n` +
      `See detailed grades, edit marks, and download reports:\n${examUrl}\n\n` +
      `💡 You can adjust any grades and add comments in the portal.`, examUrl);

    await whatsappService.sendMessage(phoneNumber, message, {
      preview_url: true
    });
  }

  /**
   * Delay helper for rate limiting
   */
  static _delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Send error notification to user
   */
  static async sendErrorNotification(phoneNumber, sessionId, errorMessage) {
    const message = localized('errorNotification', `❌ *Exam Grading Error*\n\n` +
      `Something went wrong while grading your exams.\n\n` +
      `Error: ${errorMessage}\n\n` +
      `Please try again by sending "check exams" and uploading the images again.\n\n` +
      `If the problem persists, contact support.`, errorMessage);

    await whatsappService.sendMessage(phoneNumber, message);
  }

  /**
   * Send progress update during long grading sessions
   */
  static async sendProgressUpdate(phoneNumber, progress) {
    const { completed, total, percentage } = progress;

    // Only send updates at 25%, 50%, 75%
    if (![25, 50, 75].includes(percentage)) return;

    const message = localized('progress', `⏳ Grading progress: ${completed}/${total} exams (${percentage}%)...`, completed, total, percentage);
    await whatsappService.sendMessage(phoneNumber, message);
  }
}

module.exports = DeliveryService;
