import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { auth, portal } from '../services/api';
import type { User } from '../types/portal';
import i18n from '@/i18n/config';
import { requestErrorText } from '../lib/i18n-format';

// The password was right but the session cookie was not kept (portal.auth.sessionNotKept).
const sessionNotKept = () => i18n.t('portal.auth.sessionNotKept');

export const useAuth = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    checkAuth();
  }, []);

  // Resolves true when a session exists.
  const checkAuth = async () => {
    try {
      // Try to get dashboard data - if successful, user is authenticated
      const data = await portal.getDashboard();
      setUser(data.user);
      return true;
    } catch (error) {
      setUser(null);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const login = async (phoneNumber: string, password: string) => {
    try {
      const response = await auth.login(phoneNumber, password);
      if (response.success) {
        // The password can be right while the session cookie is not kept (an
        // app on a server without PORTAL_APP_ENABLED, or a blocked cookie).
        if (!(await checkAuth())) return { success: false, error: sessionNotKept() };
        return { success: true };
      }
      return { success: false, error: requestErrorText(i18n, 'portal.auth.loginFailed', response.error) };
    } catch (error: any) {
      return { 
        success: false, 
        error: requestErrorText(i18n, 'portal.auth.loginFailedRetry', error.response?.data?.error)
      };
    }
  };

  const logout = async () => {
    try {
      await auth.logout();
      setUser(null);
      navigate('/portal/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const setupPortal = async (token: string, password: string) => {
    try {
      const response = await auth.setup(token, password);
      if (response.success) {
        // The password can be right while the session cookie is not kept (an
        // app on a server without PORTAL_APP_ENABLED, or a blocked cookie).
        if (!(await checkAuth())) return { success: false, error: sessionNotKept() };
        return { success: true };
      }
      return { success: false, error: requestErrorText(i18n, 'portal.auth.setupFailed', response.error) };
    } catch (error: any) {
      return { 
        success: false, 
        error: requestErrorText(i18n, 'portal.auth.setupFailedRetry', error.response?.data?.error)
      };
    }
  };

  return {
    user,
    loading,
    login,
    logout,
    setupPortal,
    checkAuth
  };
};
