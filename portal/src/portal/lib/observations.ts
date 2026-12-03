import type { ObservationStage } from '../types/portal';
import { dateLocale } from './i18n-format';

/**
 * "12 Mar 2026" from an ISO date or timestamp; "—" when missing. In another
 * language, the same date in that language's format ("12 de mar. de 2026").
 */
export function formatDay(iso: string | null, lang = 'en'): string {
  if (!iso) return '—';
  const d = new Date(iso.length > 10 ? iso : `${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(dateLocale(lang, 'en-GB'), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/**
 * What the coach does next for an observation at this stage, or what it is
 * waiting on (the i18n key; English: "Check the form", "Do the debrief",
 * "Send the report", "Invite sent, waiting for the teacher", "With the review
 * team", "Being prepared", "Done"). "Done" only once the report has reached
 * the teacher.
 */
export const STAGE_LABEL_KEY: Record<ObservationStage, string> = {
  form: 'portal.stage.form',
  debrief: 'portal.stage.debrief',
  report: 'portal.stage.report',
  awaitingTeacher: 'portal.stage.awaitingTeacher',
  withReview: 'portal.stage.withReview',
  inProgress: 'portal.stage.inProgress',
  completed: 'portal.stage.completed',
};
