import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {
  CHUNK_RELOAD_STORAGE_KEY,
  isChunkOrRateLimitError,
  shouldAttemptSingleShotReload
} from './utils/resilience.ts';

/**
 * Synchronous pre-boot storage sanitizer:
 * Inspects all localStorage and sessionStorage keys before React mounts.
 * If any saved JSON is corrupted, null, has the wrong shape (e.g. non-array where array is expected),
 * or contains legacy tab/route/match state, resets that key cleanly so initial boot never crashes.
 */
function sanitizeStorageOnBoot(): void {
  if (typeof window === 'undefined') return;
  try {
    const arrayKeys = [
      'unikhoj_universities_v2',
      'unikhoj_deleted_universities_v1',
      'unikhoj_scholarships_v3',
      'unikhoj_deleted_scholarships_v1',
      'unikhoj_admin_audit_v1',
      'unikhoj_mentors_v1',
      'unikhoj_questions_v1',
      'unikhoj_all_inquiries_v3',
      'unikhoj_stories_v3'
    ];
    for (const key of arrayKeys) {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        try {
          const parsed = JSON.parse(raw);
          if (!Array.isArray(parsed)) {
            localStorage.removeItem(key);
          } else if (key === 'unikhoj_mentors_v1') {
            const cleanedMentors = parsed.filter(
              (m: any) => m && typeof m.id === 'string' && !/^mentor-(?:[1-9]|1[0-2])$/.test(m.id.trim())
            );
            if (cleanedMentors.length === 0) {
              localStorage.removeItem(key);
            } else if (cleanedMentors.length !== parsed.length) {
              localStorage.setItem(key, JSON.stringify(cleanedMentors));
            }
          }
        } catch {
          localStorage.removeItem(key);
        }
      }
    }
    localStorage.removeItem('unikhoj_admin_token');

    const objectKeys = [
      'unikhoj_featured_universities_v1',
      'unikhoj_unimatch_config_v1',
      'unikhoj_website_content_v1',
      'unikhoj_whatsapp_config_v1',
      'unikhoj_auth_user_v2'
    ];
    for (const key of objectKeys) {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        try {
          const parsed = JSON.parse(raw);
          if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            localStorage.removeItem(key);
          } else if (key === 'unikhoj_auth_user_v2' && parsed.savedMatchProfile) {
            const smp = parsed.savedMatchProfile;
            if (typeof smp !== 'object' || smp === null) {
              delete parsed.savedMatchProfile;
              localStorage.setItem(key, JSON.stringify(parsed));
            } else {
              // Ensure array fields inside savedMatchProfile are valid arrays
              smp.preferredStates = Array.isArray(smp.preferredStates) ? smp.preferredStates : ['All India'];
              smp.priorities = Array.isArray(smp.priorities) ? smp.priorities : ['All'];
              localStorage.setItem(key, JSON.stringify(parsed));
            }
          }
        } catch {
          localStorage.removeItem(key);
        }
      }
    }

    // Validate sessionStorage catalog cache
    const sessionRaw = sessionStorage.getItem('unikhoj_merged_catalog_session_v3');
    if (sessionRaw !== null) {
      try {
        const parsedSession = JSON.parse(sessionRaw);
        if (!Array.isArray(parsedSession)) {
          sessionStorage.removeItem('unikhoj_merged_catalog_session_v3');
        }
      } catch {
        sessionStorage.removeItem('unikhoj_merged_catalog_session_v3');
      }
    }
  } catch {
    // Ignore storage access errors in restricted iframe modes
  }
}

sanitizeStorageOnBoot();

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: ''
    };
  }

  static getDerivedStateFromError(error: unknown): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    };
  }

  componentDidCatch(error: unknown) {
    console.error('[UniKhoj AppErrorBoundary]', error);
  }

  handleResetAndReload = () => {
    try {
      sessionStorage.clear();
      localStorage.clear();
    } catch {
      // ignore storage errors
    }
    if (typeof window !== 'undefined') {
      window.location.href = '/';
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          data-testid="app-error-boundary-fallback"
          className="min-h-screen flex items-center justify-center bg-[#EEF2F7] px-4 py-8"
        >
          <div className="glass-card max-w-md w-full rounded-2xl p-6 text-center space-y-4 border border-white/80 shadow-xl">
            <h1 className="text-lg font-extrabold text-[#0B2545]">
              {isChunkOrRateLimitError(this.state.errorMessage)
                ? 'Connection Busy — Quick Retry Needed'
                : 'UniKhoj Session Recovery'}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isChunkOrRateLimitError(this.state.errorMessage)
                ? 'A temporary rate limit or stale app file interrupted loading. Retry cleanly below without losing your saved account.'
                : 'An unexpected runtime issue was detected. You can reload or reset local storage below:'}
            </p>
            {this.state.errorMessage && (
              <div
                data-testid="error-boundary-message"
                className="p-3 rounded-xl bg-red-50/90 border border-red-200 text-[11px] font-mono text-red-700 text-left break-words max-h-36 overflow-y-auto"
              >
                {this.state.errorMessage}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <button
                type="button"
                data-testid="error-boundary-reload-btn"
                onClick={() => window.location.reload()}
                className="flex-1 px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0B2545] to-[#0D9488] hover:opacity-95 text-white text-xs font-extrabold shadow-md cursor-pointer transition-all"
              >
                Reload Page
              </button>
              <button
                type="button"
                data-testid="error-boundary-reset-btn"
                onClick={this.handleResetAndReload}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 cursor-pointer transition-all"
              >
                Reset Session
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      const lastReload = window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY);
      if (shouldAttemptSingleShotReload(lastReload)) {
        window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(Date.now()));
        window.location.reload();
      }
    } catch {
      // ignore storage errors
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);

if (typeof window !== 'undefined' && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Ignore service worker registration errors in unsupported contexts.
    });
  });
}
