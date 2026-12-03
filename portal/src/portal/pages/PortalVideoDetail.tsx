import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Video, Download, FileText, AlertCircle, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { portal } from '../services/api';
import PortalLayout from '../components/PortalLayout';
import LoadingState from '../components/LoadingState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { VideoDetail } from '../types/portal';
import { formatDate } from '../lib/i18n-format';
import { languageName, videoStatus } from '../lib/labels';

const PortalVideoDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const [video, setVideo] = useState<VideoDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  useEffect(() => {
    const fetchVideo = async () => {
      if (!id) return;
      try {
        setLoading(true);
        const response = await portal.getVideo(id);
        setVideo(response.video);
        setError(null);
      } catch (err) {
        setError(t('portal.video.loadFailed'));
        console.error('Error fetching video:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchVideo();
  }, [id]);

  if (loading) {
    return (
      <PortalLayout>
        <LoadingState message={t('portal.video.loading')} />
      </PortalLayout>
    );
  }

  if (error || !video) {
    return (
      <PortalLayout>
        <div className="text-center py-12">
          <p className="text-destructive">{error || t('portal.video.notFound')}</p>
          <Link to="/portal/videos">
            <Button className="mt-4">{t('portal.video.backToVideos')}</Button>
          </Link>
        </div>
      </PortalLayout>
    );
  }

  const status = videoStatus(t, video.status);
  const StatusIcon = status.icon;
  const formattedDate = formatDate(video.created_at, i18n.language, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  return (
    <PortalLayout>
      <div className="space-y-6">
        {/* Header - Issue #19: Improved title padding and spacing */}
        <div className="flex items-center gap-4 bg-white rounded-lg p-4 shadow-sm">
          <Link to="/portal/videos">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <div className="flex-1 min-w-0 pl-2">
            <h1 className="text-xl md:text-2xl font-bold text-foreground leading-tight truncate">{video.topic}</h1>
            <p className="text-muted-foreground text-sm mt-1">{formattedDate}</p>
          </div>
          <Badge className={status.color}>
            <StatusIcon className={`w-3 h-3 mr-1 ${video.status === 'processing' ? 'animate-spin' : ''}`} />
            {status.label}
          </Badge>
        </div>

        {/* Video Player */}
        {video.video_url && video.status === 'completed' && (
          <Card>
            <CardContent className="p-0">
              <video
                controls
                className="w-full rounded-lg"
                src={video.video_url}
                poster={video.slide_urls?.[0]}
              >
                {t('portal.video.unsupported')}
              </video>
            </CardContent>
          </Card>
        )}

        {/* Processing Status */}
        {video.status === 'processing' && (
          <Card className="border-blue-200 bg-blue-50">
            <CardContent className="p-6 text-center">
              <Loader2 className="w-12 h-12 text-blue-500 animate-spin mx-auto mb-4" />
              <h3 className="text-lg font-medium text-blue-800">{t('portal.video.generating')}</h3>
              <p className="text-blue-600 mt-2">
                {t('portal.video.step', { step: video.current_step || 1 })}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Error Status */}
        {video.status === 'failed' && (
          <Card className="border-red-200 bg-red-50">
            <CardContent className="p-6 text-center">
              <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-red-800">{t('portal.video.failed')}</h3>
              {video.error_message && (
                <p className="text-red-600 mt-2">{video.error_message}</p>
              )}
            </CardContent>
          </Card>
        )}

        {/* Details */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Video className="w-5 h-5" />
                {t('portal.video.details')}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t('portal.video.language')}</span>
                <span className="font-medium">{languageName(t, video.language)}</span>
              </div>
              {video.generation_time_seconds && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('portal.video.generationTime')}</span>
                  <span className="font-medium">{t('portal.common.minutes', { count: Math.round(video.generation_time_seconds / 60) })}</span>
                </div>
              )}
              {video.script_data?.slides && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('portal.video.slides')}</span>
                  <span className="font-medium">{video.script_data.slides.length}</span>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Downloads */}
          {(video.video_url || video.pdf_url) && (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Download className="w-5 h-5" />
                  {t('portal.video.downloads')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {video.video_url && (
                  <a
                    href={video.video_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    download
                  >
                    <Button variant="outline" className="w-full justify-start gap-2">
                      <Video className="w-4 h-4" />
                      {t('portal.video.downloadVideo')}
                    </Button>
                  </a>
                )}
                {video.pdf_url && (
                  <a
                    href={video.pdf_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button variant="outline" className="w-full justify-start gap-2 mt-2">
                      <FileText className="w-4 h-4" />
                      {t('portal.video.viewPdfSlides')}
                    </Button>
                  </a>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Slide Images Gallery (spec 7.2 - clickable to view full size) */}
        {video.slide_urls && video.slide_urls.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t('portal.video.slideImages')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {video.slide_urls.map((url, index) => (
                  typeof url === 'string' && (
                    <button
                      key={index}
                      onClick={() => setLightboxImage(url)}
                      className="aspect-video bg-gray-100 rounded-lg overflow-hidden hover:ring-2 hover:ring-accent transition-all cursor-pointer"
                    >
                      <img
                        src={url}
                        alt={t('portal.video.slideAlt', { number: index + 1 })}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  )
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Lightbox for full-size slide viewing */}
        {lightboxImage && (
          <div
            className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-4"
            onClick={() => setLightboxImage(null)}
          >
            <button
              className="absolute top-4 right-4 text-white hover:text-gray-300"
              onClick={() => setLightboxImage(null)}
            >
              <X className="w-8 h-8" />
            </button>
            <img
              src={lightboxImage}
              alt={t('portal.video.fullSizeAlt')}
              className="max-w-full max-h-full object-contain rounded-lg"
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        )}
      </div>
    </PortalLayout>
  );
};

export default PortalVideoDetail;
