import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';
import { formatDay, STAGE_LABEL_KEY } from '../lib/observations';
import SectionBBlock from './SectionBBlock';
import type { CoachObservation } from '../types/portal';

interface ObservationRowProps {
  observation: CoachObservation;
  /** Hide the teacher name (already the page's subject). */
  hideTeacher?: boolean;
}

/** One observation as a list row, with its Section B block when it has one. Never shows a score. */
const ObservationRow = ({ observation: o, hideTeacher }: ObservationRowProps) => {
  const { t, i18n } = useTranslation();
  const day = (iso: string | null) => formatDay(iso, i18n.language);
  const bits = [t('portal.observations.observed', { date: day(o.createdAt) })];
  if (o.schoolName) bits.push(o.schoolName);
  if (o.stage === 'completed' && o.reportSentAt) bits.push(t('portal.observations.reportSent', { date: day(o.reportSentAt) }));

  return (
    <li className="px-6 py-4">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="font-medium truncate">
            {hideTeacher ? t('portal.observations.observationOn', { date: day(o.createdAt) }) : (o.teacherName || t('portal.observations.teacherUnnamed'))}
          </div>
          <div className="text-sm text-muted-foreground truncate">{bits.join(' · ')}</div>
        </div>
        <Badge variant={o.stage === 'completed' ? 'secondary' : 'outline'} className="shrink-0">
          {STAGE_LABEL_KEY[o.stage] ? t(STAGE_LABEL_KEY[o.stage]) : o.stage}
        </Badge>
      </div>
      {o.sectionB && <SectionBBlock sectionB={o.sectionB} teacherName={o.teacherName} />}
    </li>
  );
};

export default ObservationRow;
