import React from 'react';
import { Compass, Home, Search, BookOpen, Award } from 'lucide-react';
import { useUniKhoj } from '../context/UniKhojContext.tsx';

interface NotFoundViewProps {
  attemptedPath?: string;
  onGoHome?: () => void;
}

export const NotFoundView: React.FC<NotFoundViewProps> = ({ 
  attemptedPath = '', 
  onGoHome 
}) => {
  const { navigateToHome, setActiveTab } = useUniKhoj();

  const handleHomeClick = () => {
    if (onGoHome) {
      onGoHome();
    } else {
      navigateToHome();
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-16 sm:py-24 text-center space-y-6 animate-fadeIn">
      {/* 404 Visual Mark */}
      <div className="relative inline-flex items-center justify-center">
        <div className="text-8xl sm:text-9xl font-black font-display text-slate-200 tracking-tight select-none">
          404
        </div>
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-[#0B2545] to-[#1E3A8A] text-orange-400 flex items-center justify-center shadow-xl ring-4 ring-white">
            <Compass className="w-8 h-8 sm:w-10 sm:h-10 animate-spin" style={{ animationDuration: '10s' }} />
          </div>
        </div>
      </div>

      {/* Heading & Explanation */}
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 font-display">
          Page Not Found
        </h1>
        <p className="text-slate-600 text-sm sm:text-base max-w-md mx-auto leading-relaxed">
          {attemptedPath ? (
            <>The requested route <code className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-mono text-xs">{attemptedPath}</code> doesn't exist or may have been moved.</>
          ) : (
            <>The page you are looking for doesn't exist or has moved.</>
          )}
        </p>
      </div>

      {/* Primary Home Action */}
      <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={handleHomeClick}
          aria-label="UniKhoj Home"
          className="px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-extrabold text-sm flex items-center gap-2 shadow-lg shadow-orange-500/25 transition-all cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Return to UniKhoj Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('universities')}
          className="px-5 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-700 font-bold text-sm border border-slate-200 shadow-xs flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Search className="w-4 h-4 text-blue-600" />
          <span>Browse Universities</span>
        </button>
      </div>

      {/* Quick Links */}
      <div className="pt-8 border-t border-slate-200">
        <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
          Or explore key destinations
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('universities')}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-medium transition-colors"
          >
            Indian Universities Directory
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('scholarships')}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-medium transition-colors"
          >
            COMPEX & ICCR Scholarships
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('unimatch')}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-medium transition-colors"
          >
            Smart UniMatch
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('connect')}
            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 font-medium transition-colors"
          >
            Nepali Student Connect
          </button>
        </div>
      </div>
    </div>
  );
};
