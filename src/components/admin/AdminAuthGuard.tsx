import React, { useCallback, useEffect, useState } from 'react';
import { AdminLoginScreen } from './AdminLoginScreen.tsx';
import { useUniKhoj } from '../../context/UniKhojContext.tsx';
import { ADMIN_SECTION_ROUTES } from '../../utils/adminV2.ts';

export interface AdminUserSummary {
  name: string;
  email: string;
  role: string;
}

interface AdminAuthGuardProps {
  children: (ctx: {
    adminUser: AdminUserSummary;
    onLogout: () => Promise<void>;
  }) => React.ReactNode;
}

export const AdminAuthGuard: React.FC<AdminAuthGuardProps> = ({ children }) => {
  const { ensureOwnerSession, adminLogout } = useUniKhoj();
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [adminUser, setAdminUser] = useState<AdminUserSummary>({
    name: 'UniKhoj Admin',
    email: '',
    role: 'owner'
  });

  const redirectToAdminGate = useCallback(() => {
    if (typeof window === 'undefined') return;
    const path = window.location.pathname.replace(/\/+$/, '');
    if (path !== '/admin') {
      window.history.replaceState({}, '', '/admin');
    }
  }, []);

  const checkSession = useCallback(async () => {
    setChecking(true);
    try {
      const res = await fetch('/api/admin/auth/status', {
        credentials: 'include',
        cache: 'no-store'
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.authenticated) {
        setAuthenticated(true);
        setNeedsSetup(false);
        setAdminUser(data.user || { name: 'UniKhoj Admin', email: '', role: 'owner' });
        void ensureOwnerSession();
        // Move bare /admin to /admin/overview
        if (typeof window !== 'undefined' && window.location.pathname.replace(/\/+$/, '') === '/admin') {
          window.history.replaceState({}, '', ADMIN_SECTION_ROUTES.overview);
        }
      } else {
        setAuthenticated(false);
        setNeedsSetup(Boolean(data?.needsSetup));
        redirectToAdminGate();
      }
    } catch {
      setAuthenticated(false);
      redirectToAdminGate();
    } finally {
      setChecking(false);
    }
  }, [ensureOwnerSession, redirectToAdminGate]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  const handleAuthenticated = useCallback(
    (_token: string, user: AdminUserSummary) => {
      setAdminUser(user);
      setNeedsSetup(false);
      setAuthenticated(true);
      void ensureOwnerSession();
      if (typeof window !== 'undefined') {
        const current = window.location.pathname.replace(/\/+$/, '');
        if (current === '/admin' || !current.startsWith('/admin/')) {
          window.history.replaceState({}, '', ADMIN_SECTION_ROUTES.overview);
        }
      }
    },
    [ensureOwnerSession]
  );

  const handleLogout = useCallback(async () => {
    try {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store'
      });
    } catch {
      // ignore network errors during logout
    }
    setAuthenticated(false);
    adminLogout();
    redirectToAdminGate();
  }, [adminLogout, redirectToAdminGate]);

  if (checking) {
    return (
      <div className="min-h-screen w-full bg-slate-950 flex items-center justify-center">
        <div className="w-[340px] rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4 animate-pulse">
          <div className="w-10 h-10 rounded-xl bg-slate-800 mx-auto" />
          <div className="h-4 w-40 rounded bg-slate-800 mx-auto" />
          <div className="h-9 w-full rounded-lg bg-slate-800/80" />
          <div className="h-9 w-full rounded-lg bg-slate-800/80" />
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return <AdminLoginScreen needsSetup={needsSetup} onAuthenticated={handleAuthenticated} />;
  }

  return <>{children({ adminUser, onLogout: handleLogout })}</>;
};
