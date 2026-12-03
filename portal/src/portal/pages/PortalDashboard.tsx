import { useState, useEffect } from 'react';
import { BookOpen, MessageSquare, TrendingUp, ExternalLink } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Chart from 'react-apexcharts';
import { ApexOptions } from 'apexcharts';
import { useAuth } from '../hooks/useAuth';
import { portal } from '../services/api';
import PortalLayout from '../components/PortalLayout';
import StatCard from '../components/StatCard';
import LessonPlanCard from '../components/LessonPlanCard';
import ScoreIndicator from '../components/ScoreIndicator';
import LoadingState from '../components/LoadingState';
import EmptyState from '../components/EmptyState';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { useChatChannel } from '@/hooks/useChatChannel';
import { welcomeBack } from '@/lib/greeting';
import { formatDate } from '../lib/i18n-format';
import type { DashboardStats, LessonPlan, CoachingSession } from '../types/portal';

const PortalDashboard = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const channel = useChatChannel();
  const { t, i18n } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<DashboardStats>({ totalLessonPlans: 0, totalCoachingSessions: 0 });
  const [recentLessonPlans, setRecentLessonPlans] = useState<LessonPlan[]>([]);
  const [recentSession, setRecentSession] = useState<CoachingSession | null>(null);
  const [scoreTrend, setScoreTrend] = useState<Array<{ date: string; score: number; percentage: number }>>([]);

  // Fetch dashboard data
  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const data = await portal.getDashboard();
        setStats(data.stats);
        setRecentLessonPlans(data.recentLessonPlans);
        setRecentSession(data.recentCoachingSession || null);
        
        // Fetch analytics for score trend
        try {
          const analyticsData = await portal.getCoachingAnalytics();
          setScoreTrend(analyticsData.analytics.overallScoreTrend);
        } catch (error) {
          console.log('Analytics not available');
        }
      } catch (error: any) {
        console.error('Dashboard fetch error:', error);
        toast({
          title: t('portal.common.errorLoadingData'),
          description: t('portal.dashboard.loadError'),
          variant: "destructive"
        });
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, [toast]);

  // Chart configuration for score trend
  const chartOptions: ApexOptions = {
    chart: {
      type: 'line',
      toolbar: { show: false },
      zoom: { enabled: false },
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto',
    },
    stroke: {
      curve: 'smooth',
      width: 3,
    },
    colors: ['hsl(15, 85%, 60%)'],
    grid: {
      borderColor: 'hsl(220, 13%, 91%)',
      strokeDashArray: 4,
    },
    xaxis: {
      categories: scoreTrend.map(item => {
        return formatDate(item.date, i18n.language, { month: 'short', day: 'numeric' });
      }),
      labels: {
        style: {
          colors: 'hsl(220, 9%, 46%)',
          fontSize: '12px',
        },
      },
    },
    yaxis: {
      min: 0,
      max: 100,
      labels: {
        style: {
          colors: 'hsl(220, 9%, 46%)',
          fontSize: '12px',
        },
        formatter: (value) => `${value}%`,
      },
    },
    tooltip: {
      y: {
        formatter: (value) => `${value}%`,
      },
    },
    dataLabels: {
      enabled: false,
    },
  };

  const chartSeries = [{
    name: t('portal.common.score'),
    data: scoreTrend.map(item => item.percentage)
  }];

  if (loading) {
    return (
      <PortalLayout>
        <LoadingState type="full" />
      </PortalLayout>
    );
  }

  return (
    <PortalLayout>
      <div className="container mx-auto px-4 sm:px-6 py-6 sm:py-8 max-w-7xl">
        {/* Welcome Header */}
        <div className="mb-8">
          <h1 className="text-3xl sm:text-4xl font-light mb-2">
            {welcomeBack(user?.firstName, t)} 👋
          </h1>
          <p className="text-muted-foreground">
            {t('portal.dashboard.overview')}
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6 mb-8">
          <StatCard
            title={t('portal.dashboard.lessonPlans')}
            value={stats.totalLessonPlans}
            icon={BookOpen}
          />
          <StatCard
            title={t('portal.dashboard.coachingSessions')}
            value={stats.totalCoachingSessions}
            icon={MessageSquare}
          />
          <StatCard
            title={t('portal.common.latestScore')}
            value={recentSession ? `${recentSession.percentage.toFixed(0)}%` : t('portal.common.notAvailable')}
            icon={TrendingUp}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
          {/* Recent Lesson Plans */}
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-light">{t('portal.dashboard.recentLessonPlans')}</h2>
              <Button asChild variant="ghost" size="sm">
                <Link to="/portal/lesson-plans" className="flex items-center gap-2">
                  {t('portal.dashboard.viewAll')}
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </Button>
            </div>

            {recentLessonPlans.length > 0 ? (
              <div className="grid grid-cols-1 gap-4">
                {recentLessonPlans.map((plan) => (
                  <LessonPlanCard key={plan.id} lessonPlan={plan} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={BookOpen}
                title={t('portal.dashboard.noLessonPlans')}
                description={channel.whatsapp
                  ? t('portal.dashboard.firstPlanWhatsApp')
                  : t('portal.dashboard.firstPlanChat')}
                actionLabel={channel.whatsapp ? t('portal.common.openWhatsApp') : t('portal.common.chatWithRumi')}
                actionHref={channel.chatUrl ?? undefined}
              />
            )}
          </div>

          {/* Coaching Score Trend */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-light">{t('portal.dashboard.scoreTrend')}</h2>
              <Button asChild variant="ghost" size="sm">
                <Link to="/portal/coaching/analytics" className="flex items-center gap-2">
                  {t('portal.common.details')}
                  <ExternalLink className="w-4 h-4" />
                </Link>
              </Button>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm border border-border">
              <Chart
                options={chartOptions}
                series={chartSeries}
                type="line"
                height={250}
              />
            </div>

            {/* Recent Coaching Session */}
            {recentSession && (
              <div className="bg-white rounded-lg p-6 shadow-sm border border-border">
                <h3 className="text-lg font-semibold mb-4">{t('portal.dashboard.latestSession')}</h3>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">
                      {formatDate(recentSession.date, i18n.language, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric'
                      })}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t('portal.common.minutes', { count: Math.floor(recentSession.duration / 60) })}
                    </p>
                  </div>
                  <ScoreIndicator 
                    percentage={recentSession.percentage} 
                    size="medium"
                  />
                </div>
                <Button asChild variant="outline" size="sm" className="w-full">
                  <Link to={`/portal/coaching/session/${recentSession.id}`}>
                    {t('portal.dashboard.viewFullReport')}
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8 bg-gradient-to-r from-accent/10 to-primary/10 rounded-lg p-6 border border-accent/20">
          <h3 className="text-xl font-semibold mb-2">{t('portal.dashboard.ctaTitle')}</h3>
          <p className="text-muted-foreground mb-4">
            {channel.whatsapp
              ? t('portal.dashboard.ctaWhatsApp')
              : t('portal.dashboard.ctaChat')}
          </p>
          {channel.chatUrl && (
            <Button asChild className="bg-accent hover:bg-accent/90">
              <a
                href={channel.chatUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {channel.whatsapp ? t('portal.common.openWhatsApp') : t('portal.common.chatWithRumi')}
              </a>
            </Button>
          )}
        </div>
      </div>
    </PortalLayout>
  );
};

export default PortalDashboard;
