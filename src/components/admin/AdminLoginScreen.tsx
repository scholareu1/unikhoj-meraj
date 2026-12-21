import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldCheck, AlertCircle, Loader2, ArrowRight } from 'lucide-react';

interface AdminLoginScreenProps {
  needsSetup: boolean;
  onAuthenticated: (token: string, user: { name: string; email: string; role: string }) => void;
}

export const AdminLoginScreen: React.FC<AdminLoginScreenProps> = ({
  needsSetup,
  onAuthenticated
}) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState<number>(0);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSeconds > 0 || submitting) return;

    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setErrorMessage(needsSetup ? 'Please enter an Admin ID and Password.' : 'Invalid Admin ID or Password');
      return;
    }

    if (needsSetup) {
      if (cleanUser.length < 3) {
        setErrorMessage('Admin ID must be at least 3 characters.');
        return;
      }
      if (password.length < 8) {
        setErrorMessage('Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMessage('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    setErrorMessage(null);

    try {
      const endpoint = needsSetup ? '/api/admin/auth/bootstrap' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password })
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data?.token) {
        onAuthenticated(data.token, data.user || { name: cleanUser, email: '', role: 'owner' });
        return;
      }

      if (res.status === 429 && Number(data?.retryAfterSeconds) > 0) {
        setCooldownSeconds(Math.ceil(Number(data.retryAfterSeconds)));
        setErrorMessage('Invalid Admin ID or Password');
        return;
      }

      setErrorMessage(needsSetup ? (data?.error || 'Could not initialize Admin account.') : 'Invalid Admin ID or Password');
    } catch {
      setErrorMessage('Unable to reach authentication server.');
    } finally {
      setSubmitting(false);
    }
  };

  const isLocked = cooldownSeconds > 0;

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Subtle architectural grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.06]"
        style={{
          backgroundImage:
            'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
          backgroundSize: '40px 40px'
        }}
      />
      <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[560px] h-[320px] rounded-full bg-indigo-500/15 blur-3xl" />

      <div className="relative w-full max-w-[380px]">
        <div className="flex flex-col items-center text-center mb-7">
          <div className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shadow-lg mb-4">
            <ShieldCheck className="w-5 h-5 text-indigo-400" />
          </div>
          <h1 className="text-lg font-semibold tracking-tight text-white">
            {needsSetup ? 'Initialize Admin Access' : 'UniKhoj Admin Console'}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {needsSetup
              ? 'One-time setup to secure this workspace.'
              : 'Restricted access. Authorized personnel only.'}
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          autoComplete="off"
          className="rounded-2xl bg-slate-900/90 border border-slate-800/90 backdrop-blur-xl p-6 shadow-2xl space-y-4"
        >
          {errorMessage && (
            <div
              role="alert"
              data-testid="admin-login-error"
              className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-200"
            >
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium">{errorMessage}</p>
                {isLocked && (
                  <p className="text-[11px] text-rose-300/90 mt-0.5">
                    Too many failed attempts. Retry in {cooldownSeconds}s.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="admin-id-input" className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Admin ID
            </label>
            <input
              id="admin-id-input"
              name="username"
              type="text"
              autoComplete="username"
              required
              disabled={submitting || isLocked}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-10 rounded-lg bg-slate-950/90 border border-slate-800 px-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition disabled:opacity-50"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-password-input" className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password-input"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                required
                disabled={submitting || isLocked}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-10 rounded-lg bg-slate-950/90 border border-slate-800 pl-3 pr-10 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition disabled:opacity-50"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-200 transition p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {needsSetup && (
            <div className="space-y-1.5">
              <label htmlFor="admin-confirm-password-input" className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Confirm Password
              </label>
              <input
                id="admin-confirm-password-input"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                disabled={submitting}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full h-10 rounded-lg bg-slate-950/90 border border-slate-800 px-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition disabled:opacity-50"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || isLocked}
            data-testid="admin-login-submit"
            className="w-full h-10 rounded-lg bg-white text-slate-950 hover:bg-slate-200 text-sm font-semibold flex items-center justify-center gap-2 transition disabled:opacity-50 disabled:cursor-not-allowed mt-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{needsSetup ? 'Securing Console...' : 'Verifying...'}</span>
              </>
            ) : isLocked ? (
              <>
                <Lock className="w-4 h-4" />
                <span>Locked ({cooldownSeconds}s)</span>
              </>
            ) : (
              <>
                <span>{needsSetup ? 'Create Admin & Enter' : 'Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-5 flex items-center justify-between text-[11px] text-slate-500 px-1">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3 h-3" />
            Protected session
          </span>
          <a href="/" className="hover:text-slate-300 transition">
            Return to site
          </a>
        </div>
      </div>
    </div>
  );
};
