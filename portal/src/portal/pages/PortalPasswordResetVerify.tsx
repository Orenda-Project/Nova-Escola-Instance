import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { auth } from '../services/api';
import rumiLogo from '@/assets/rumi-logo-white.jpg';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { requestErrorText } from '../lib/i18n-format';

const PortalPasswordResetVerify = () => {
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();

  const phoneNumber = location.state?.phoneNumber;

  if (!phoneNumber) {
    navigate('/portal/reset-password');
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!code.trim() || !newPassword.trim() || !confirmPassword.trim()) {
      toast({
        title: t('portal.verify.allRequiredTitle'),
        description: t('portal.verify.allRequiredDescription'),
        variant: "destructive"
      });
      return;
    }

    if (code.length !== 6) {
      toast({
        title: t('portal.verify.invalidCodeTitle'),
        description: t('portal.verify.invalidCodeDescription'),
        variant: "destructive"
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: t('portal.verify.mismatchTitle'),
        description: t('portal.verify.mismatchDescription'),
        variant: "destructive"
      });
      return;
    }

    if (newPassword.length < 8) {
      toast({
        title: t('portal.verify.tooShortTitle'),
        description: t('portal.common.passwordTooShort'),
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      // First verify the code
      await auth.verifyResetCode(phoneNumber, code);
      
      // Then reset the password
      await auth.resetPassword(newPassword);
      
      toast({
        title: t('portal.verify.successTitle'),
        description: t('portal.verify.successDescription')
      });
      
      navigate('/portal/login');
    } catch (error: any) {
      toast({
        title: t('portal.common.error'),
        description: requestErrorText(i18n, 'portal.verify.resetFailed', error.response?.data?.error),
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
              {t('portal.verify.title')}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t('portal.verify.subtitle')}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="code">{t('portal.verify.codeLabel')}</Label>
              <Input
                id="code"
                type="text"
                placeholder="123456"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={loading}
                className="mt-1 text-center text-lg tracking-widest"
                maxLength={6}
              />
            </div>

            <div>
              <Label htmlFor="newPassword">{t('portal.verify.newPasswordLabel')}</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={t('portal.verify.newPasswordPlaceholder')}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={loading}
                  className="mt-1 pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <Label htmlFor="confirmPassword">{t('portal.common.confirmPasswordLabel')}</Label>
              <Input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                placeholder={t('portal.verify.confirmPlaceholder')}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={loading}
                className="mt-1"
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={loading}
            >
              {loading ? t('portal.verify.submitting') : t('portal.verify.submit')}
            </Button>

            <Button
              type="button"
              variant="ghost"
              className="w-full"
              onClick={() => navigate('/portal/reset-password')}
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              {t('portal.common.back')}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default PortalPasswordResetVerify;
