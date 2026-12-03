/**
 * Translated labels for values the API sends as codes (language, passage
 * type, grade, video status) or as English text (benchmark status, error
 * type). One place, so every screen names them the same way.
 */
import type { TFunction } from 'i18next';
import { Clock, CheckCircle, AlertCircle, Loader2, type LucideIcon } from 'lucide-react';
import { slugKey } from './i18n-format';

/** "Spanish" / "Espanhol" for "es"; an unknown code is shown as it came. */
export function languageName(t: TFunction, code: string): string {
  return t(`portal.languages.${code}`, { defaultValue: code });
}

/** "Story" / "História" for "story"; an unknown type is capitalised, as before. */
export function passageTypeLabel(t: TFunction, type: string): string {
  return t(`portal.passageType.${type}`, { defaultValue: type.charAt(0).toUpperCase() + type.slice(1) });
}

/** "Grade 2" / "2º ano"; grade 0 is the pre-primary year. */
export function gradeLabel(t: TFunction, grade: number): string {
  return grade === 0 ? t('portal.reading.gradeZero') : t('portal.reading.grade', { grade });
}

/**
 * A value the server sends as English text (e.g. "Below Benchmark",
 * "omission"): translated where the active language has it, otherwise the
 * server's text unchanged.
 */
export function serverLabel(t: TFunction, group: string, value: string): string {
  const key = slugKey(value);
  return key ? t(`${group}.${key}`, { defaultValue: value }) : value;
}

export type VideoStatus = 'pending' | 'processing' | 'completed' | 'failed';

export const VIDEO_STATUS_STYLE: Record<VideoStatus, { color: string; icon: LucideIcon }> = {
  pending: { color: 'bg-yellow-100 text-yellow-800', icon: Clock },
  processing: { color: 'bg-blue-100 text-blue-800', icon: Loader2 },
  completed: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
  failed: { color: 'bg-red-100 text-red-800', icon: AlertCircle },
};

/** Style and label for a video status; an unknown status reads as pending, as before. */
export function videoStatus(t: TFunction, status: string) {
  const known = (status in VIDEO_STATUS_STYLE ? status : 'pending') as VideoStatus;
  return { ...VIDEO_STATUS_STYLE[known], label: t(`portal.videoStatus.${known}`) };
}
