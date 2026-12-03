import { Link } from 'react-router-dom';
import { Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { VideoRequest } from '../types/portal';
import { formatDate } from '../lib/i18n-format';
import { languageName, videoStatus } from '../lib/labels';

interface VideoCardProps {
  video: VideoRequest;
}

const VideoCard = ({ video }: VideoCardProps) => {
  const { t, i18n } = useTranslation();
  const status = videoStatus(t, video.status);
  const StatusIcon = status.icon;
  const formattedDate = formatDate(video.created_at, i18n.language, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <Link to={`/portal/video/${video.id}`}>
      <Card className="hover:shadow-md transition-shadow cursor-pointer">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <div className="bg-accent/10 p-2 rounded-lg">
              <Video className="w-5 h-5 text-accent" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-medium text-foreground truncate">{video.topic}</h3>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs text-muted-foreground">
                  {languageName(t, video.language)}
                </span>
                <span className="text-xs text-muted-foreground">|</span>
                <span className="text-xs text-muted-foreground">{formattedDate}</span>
              </div>
              {video.generation_time_seconds && (
                <p className="text-xs text-muted-foreground mt-1">
                  {t('portal.videos.generatedIn', { minutes: Math.round(video.generation_time_seconds / 60) })}
                </p>
              )}
            </div>
            <Badge className={status.color}>
              <StatusIcon className={`w-3 h-3 mr-1 ${video.status === 'processing' ? 'animate-spin' : ''}`} />
              {status.label}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
};

export default VideoCard;
