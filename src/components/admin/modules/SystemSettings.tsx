import React, { useState } from 'react';
import { 
  Settings, 
  Building2, 
  Phone, 
  Mail, 
  MapPin, 
  Save, 
  RotateCcw, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  DollarSign, 
  ShieldCheck,
  Server
} from 'lucide-react';
import { BUSINESS_CONFIG } from '../../../config/business.ts';
import { useUniKhoj } from '../../../context/UniKhojContext.tsx';

interface SystemSettingsProps {
  currency: 'INR' | 'NPR';
  onSetCurrency: (curr: 'INR' | 'NPR') => void;
  onResetData: () => Promise<boolean>;
  canManage: boolean;
}

export const SystemSettings: React.FC<SystemSettingsProps> = ({
  currency,
  onSetCurrency,
  onResetData,
  canManage
}) => {
  const { ensureOwnerSession } = useUniKhoj();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  const handleResetClick = async () => {
    setIsResetting(true);
    try {
      const ok = await onResetData();
      if (ok) {
        setFeedback('Database successfully reset to verified initial sample data.');
        setShowResetConfirm(false);
      }
    } finally {
      setIsResetting(false);
    }
  };

  const handleExportDatabaseJson = async () => {
    try {
      const token = await ensureOwnerSession();
      if (!token) {
        setFeedback('Owner session unavailable. Please refresh and try again.');
        return;
      }
      const res = await fetch('/api/admin/leads', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `unikhoj-database-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setFeedback('Database backup exported successfully.');
    } catch {
      setFeedback('Failed to export database backup.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>Global Configuration</span>
            <span aria-hidden="true">·</span>
            <span>Platform Constants</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">System Settings & Operations</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Configure institutional business metadata, lead dispatch destination, currency defaults, and database backups.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExportDatabaseJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 transition-colors shadow-xs"
          >
            <Download className="w-4 h-4 text-slate-500" />
            <span>Download Database JSON</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Business Identity Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <Building2 className="w-4 h-4 text-orange-600" />
          <h3 className="text-sm font-bold text-slate-900">Institutional Identity & Location</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Platform Brand Name</label>
            <input
              type="text"
              disabled
              value={BUSINESS_CONFIG.brand}
              className="w-full p-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-semibold"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Brand Tagline</label>
            <input
              type="text"
              disabled
              value={BUSINESS_CONFIG.tagline}
              className="w-full p-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-medium"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Head Office Location</label>
            <input
              type="text"
              disabled
              value={BUSINESS_CONFIG.office}
              className="w-full p-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-800"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Primary Counseling Hotline</label>
            <input
              type="text"
              disabled
              value={BUSINESS_CONFIG.businessPhone}
              className="w-full p-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">WhatsApp Student Helpline</label>
            <input
              type="text"
              disabled
              value={BUSINESS_CONFIG.whatsappDisplay}
              className="w-full p-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Counselor Notification Mailbox</label>
            <input
              type="text"
              disabled
              value={BUSINESS_CONFIG.leadNotificationEmail}
              className="w-full p-2.5 border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-mono"
            />
          </div>
        </div>
      </div>

      {/* Currency & Presentation Settings */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
          <DollarSign className="w-4 h-4 text-emerald-600" />
          <h3 className="text-sm font-bold text-slate-900">Currency & Financial Peg</h3>
        </div>

        <div className="text-xs space-y-3">
          <p className="text-slate-600">
            Select the default currency displayed to students across tuition tables, scholarship awards, and hostel packages.
          </p>

          <div className="flex items-center gap-3">
            <button
              onClick={() => onSetCurrency('INR')}
              className={`px-4 py-2 rounded-lg font-bold text-xs transition-colors border ${
                currency === 'INR' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              Indian Rupee (INR ₹)
            </button>
            <button
              onClick={() => onSetCurrency('NPR')}
              className={`px-4 py-2 rounded-lg font-bold text-xs transition-colors border ${
                currency === 'NPR' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              Nepalese Rupee (NPR रू)
            </button>
          </div>
        </div>
      </div>

      {/* Danger Zone: Database Reset */}
      {canManage && (
        <div className="bg-rose-50/60 border border-rose-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-rose-900 font-bold text-sm">
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>Database Maintenance & Sample Reset</span>
          </div>
          <p className="text-xs text-rose-800 leading-relaxed">
            Resetting the database re-seeds initial verified sample records for student leads, admission cases, and audit logs.
          </p>

          <div>
            <button
              onClick={() => setShowResetConfirm(true)}
              className="px-3.5 py-2 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-700 text-white transition-colors shadow-xs"
            >
              Reset Database to Initial Verified State
            </button>
          </div>
        </div>
      )}

      {/* Reset Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <AlertCircle className="w-6 h-6" />
              <h3 className="text-base font-bold text-slate-900">Confirm Database Reset</h3>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Are you sure you want to restore the database to its pristine initial verified state?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetClick}
                disabled={isResetting}
                className="px-3.5 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-xs"
              >
                {isResetting ? 'Resetting...' : 'Yes, Reset Database'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
