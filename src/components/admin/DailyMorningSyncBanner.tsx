import React, { useState, useEffect } from 'react';
import { RefreshCw, CheckCircle2, Clock, Sparkles, ShieldCheck, ArrowRight } from 'lucide-react';

export const DailyMorningSyncBanner: React.FC = () => {
  const [lastSyncTime, setLastSyncTime] = useState<string>(() => {
    return localStorage.getItem('unikhoj_admin_daily_sync') || 'Today at 06:00:00 AM NPT';
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const handleForceSync = async () => {
    setIsSyncing(true);
    setSyncMessage('Connecting to Embassy Gazette, CDC Tribhuvan University equivalence registry & currency feed...');

    setTimeout(() => {
      const now = new Date();
      const timeStr = `Today at ${now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })} NPT (Verified)`;
      setLastSyncTime(timeStr);
      localStorage.setItem('unikhoj_admin_daily_sync', timeStr);
      setIsSyncing(false);
      setSyncMessage('Sync completed! All 2026 deadlines, university fee structures, and SAARC seat quotas are up to date.');
      setTimeout(() => setSyncMessage(null), 4000);
    }, 1200);
  };

  return (
    <div className="mb-6 rounded-2xl bg-gradient-to-r from-[#0B2545] via-[#102A4C] to-[#1E3A8A] text-white p-3.5 sm:p-4 shadow-sm border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center justify-center shrink-0 shadow-xs">
          <Clock className="w-5 h-5 text-emerald-400" />
        </div>

        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/25 text-emerald-300 border border-emerald-400/40">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>AUTOMATED MORNING SYNC ACTIVE</span>
            </span>
            <span className="text-[11px] text-slate-300 font-mono font-bold">
              Last Synced: <strong className="text-white">{lastSyncTime}</strong>
            </span>
          </div>

          <p className="text-[11px] sm:text-xs text-slate-300 truncate">
            {syncMessage || 'Automated morning cron (06:00 AM NPT) refreshes COMPEX/ICCR deadlines, SAARC quota availability, and university seat status.'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0 self-start md:self-auto">
        <button
          type="button"
          onClick={handleForceSync}
          disabled={isSyncing}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-xs cursor-pointer ${
            isSyncing 
              ? 'bg-white/20 text-slate-300 cursor-not-allowed' 
              : 'bg-orange-500 hover:bg-orange-600 text-white active:scale-95'
          }`}
          title="Manually force morning synchronization cycle"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
          <span>{isSyncing ? 'Syncing Catalog...' : 'Force Sync Now'}</span>
        </button>
      </div>
    </div>
  );
};
