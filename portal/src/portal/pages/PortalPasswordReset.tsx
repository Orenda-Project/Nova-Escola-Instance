import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { auth } from '../services/api';
import rumiLogo from '@/assets/rumi-logo-white.jpg';
import { ArrowLeft } from 'lucide-react';
import { requestErrorText } from '../lib/i18n-format';

const PortalPasswordReset = () => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!phoneNumber.trim()) {
      toast({
        title: t('portal.reset.phoneRequiredTitle'),
        description: t('portal.reset.phoneRequiredDescription'),
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      await auth.requestReset(phoneNumber);
      toast({
        title: t('portal.reset.codeSentTitle'),
        description: t('portal.reset.codeSentDescription')
      });
      navigate('/portal/reset-password/verify', { state: { phoneNumber } });
    } catch (error: any) {
      toast({
        title: t('portal.common.error'),
        description: requestErrorText(i18n, 'portal.reset.sendFailed', error.response?.data?.error),
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-secondary flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <div className="mb-6 text-center">
            <img 
              src={rumiLogo} 
              alt={t('portal.common.logoAltTitle')} 
              className="h-12 mx-auto mb-4"
            />
            <h1 className="text-2xl font-bold text-foreground mb-2">
              {t('portal.reset.title')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t('portal.reset.subtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="phoneNumber">{t('portal.common.phoneLabel')}</Label>
              <Input
                id="phoneNumber"
                type="tel"
                placeholder={t('portal.common.phonePlaceholder')}
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                disabled={loading}
                className="mt-1"
              />
              <p className="text-xs text-muted-foreground mt-1">
                {t('portal.reset.countryHint')}
              </p>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loading}
            >
              {loading ? t('portal.reset.sending') : t('portal.reset.send')}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => navigate('/portal/login')}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t('portal.reset.backToLogin')}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PortalPasswordReset;
