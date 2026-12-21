import React, { useState } from 'react';
import { 
  Mail, 
  Send, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  RotateCw, 
  Eye, 
  ShieldCheck, 
  Server, 
  Info,
  X
} from 'lucide-react';
import { BUSINESS_CONFIG } from '../../../config/business.ts';

interface EmailNotificationCenterProps {
  emailLogs: any[];
  emailProviderInfo: any;
  onSendTestEmail: () => Promise<any>;
  onRetryLeadEmail: (leadId: string) => Promise<any>;
  canManage: boolean;
}

export const EmailNotificationCenter: React.FC<EmailNotificationCenterProps> = ({
  emailLogs,
  emailProviderInfo,
  onSendTestEmail,
  onRetryLeadEmail,
  canManage
}) => {
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<any | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const handleTestClick = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await onSendTestEmail();
      setTestResult(res);
    } finally {
      setIsTesting(false);
    }
  };

  const handleRetryClick = async (leadId: string) => {
    setRetryingId(leadId);
    try {
      await onRetryLeadEmail(leadId);
    } finally {
      setRetryingId(null);
    }
  };

  const totalDispatches = emailLogs.length;
  const sentCount = emailLogs.filter(e => e.status === 'Sent').length;
  const failedCount = emailLogs.filter(e => e.status === 'Failed').length;
  const queuedCount = emailLogs.filter(e => e.status === 'Queued').length;
  const deliveryRate = totalDispatches > 0 ? Math.round((sentCount / totalDispatches) * 100) : 100;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>Transactional Messaging Desk</span>
            <span aria-hidden="true">·</span>
            <span>Lead Dispatch Outbox</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Email & Notifications Outbox</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Monitor real-time lead notification delivery to <span className="font-semibold text-slate-800">{BUSINESS_CONFIG.leadNotificationEmail}</span>.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 transition-colors shadow-xs"
          >
            <Eye className="w-4 h-4 text-slate-500" />
            <span>Preview Template</span>
          </button>

          {canManage && (
            <button
              onClick={handleTestClick}
              disabled={isTesting}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white transition-colors shadow-xs disabled:opacity-50"
            >
              <Send className={`w-3.5 h-3.5 ${isTesting ? 'animate-pulse' : ''}`} />
              <span>{isTesting ? 'Sending Probe...' : 'Trigger Test Notification'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Test Diagnostic Result Alert */}
      {testResult && (
        <div className={`p-4 rounded-xl border text-xs space-y-1 ${
          testResult.success ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'
        }`}>
          <div className="flex items-center gap-2 font-bold text-sm">
            {testResult.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-amber-600" />}
            <span>{testResult.success ? 'Diagnostic Test Dispatched Successfully' : 'Diagnostic Test Queued / Fallback Mode'}</span>
          </div>
          <p className="text-[11px] leading-relaxed">
            Provider: <span className="font-mono font-semibold">{testResult.provider}</span> · Recipient: <span className="font-mono">{testResult.recipient}</span>
            {testResult.messageId && <span> · Message ID: <span className="font-mono">{testResult.messageId}</span></span>}
            {testResult.errorMessage && <span className="block text-amber-800 mt-1">Details: {testResult.errorMessage}</span>}
          </p>
        </div>
      )}

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Destination Mailbox</p>
          <h3 className="text-sm font-bold text-slate-900 truncate mt-1">{BUSINESS_CONFIG.leadNotificationEmail}</h3>
          <p className="text-[11px] text-emerald-600 mt-2 font-medium">Head Office Counselor Pool</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Delivery Reliability</p>
          <h3 className="text-2xl font-extrabold text-slate-900 font-mono mt-1">{deliveryRate}%</h3>
          <p className="text-[11px] text-slate-500 mt-1">{sentCount} delivered successfully</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Queued / Local Fallback</p>
          <h3 className="text-2xl font-extrabold text-slate-900 font-mono mt-1">{queuedCount}</h3>
          <p className="text-[11px] text-slate-500 mt-1">Pending external SMTP key</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Active Email Provider</p>
          <h3 className="text-sm font-bold text-slate-900 truncate mt-1">
            {emailProviderInfo?.provider || 'Resend HTTP API / SMTP'}
          </h3>
          <p className="text-[11px] text-slate-500 mt-2">Zero credentials exposed to browser</p>
        </div>
      </div>

      {/* Outbox Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs">
          <span className="font-bold text-slate-900">Recent Notification Outbox History ({emailLogs.length})</span>
          <span className="text-slate-500 font-mono">Dispatches across all channels</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Subject & Lead ID</th>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Provider Engine</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {emailLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No outbound email records logged yet.
                  </td>
                </tr>
              ) : (
                emailLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900 truncate max-w-[260px]">{log.subject}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{log.leadId || 'Diagnostic'}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700">{log.recipient}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-600 text-[11px]">{log.provider || 'resend_api'}</td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1.5 font-medium ${
                        log.status === 'Sent' ? 'text-emerald-700' :
                        log.status === 'Failed' ? 'text-rose-700' : 'text-amber-700'
                      }`}>
                        <span className={`w-2 h-2 rounded-full ${
                          log.status === 'Sent' ? 'bg-emerald-500' :
                          log.status === 'Failed' ? 'bg-rose-500' : 'bg-amber-500'
                        }`} />
                        {log.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {log.leadId && log.status !== 'Sent' && canManage && (
                        <button
                          onClick={() => handleRetryClick(log.leadId)}
                          disabled={retryingId === log.leadId}
                          className="px-2.5 py-1 text-xs font-semibold rounded bg-amber-100 hover:bg-amber-200 text-amber-900 transition-colors disabled:opacity-40"
                        >
                          {retryingId === log.leadId ? 'Retrying...' : 'Retry'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Email Template Preview Modal */}
      {isPreviewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Counselor Email Template Preview</h3>
                <p className="text-xs text-slate-500">Delivered instantaneously to {BUSINESS_CONFIG.leadNotificationEmail}</p>
              </div>
              <button onClick={() => setIsPreviewOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 bg-slate-100/50 flex-1 text-xs">
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-3">
                <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
                  <span className="font-extrabold text-orange-600 text-base">UniKhoj</span>
                  <span className="text-slate-400 font-mono text-[11px]">LEAD-2026-PREVIEW</span>
                </div>

                <div className="space-y-1">
                  <h4 className="font-bold text-slate-900 text-sm">New Student Admission Lead Received</h4>
                  <p className="text-slate-500 text-xs">A Nepali student has requested counseling assistance.</p>
                </div>

                <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between"><span className="text-slate-500">Student Name:</span> <span className="font-bold text-slate-900">Aarav Subedi</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">WhatsApp / Phone:</span> <span className="font-mono text-slate-900">+977 9801234567</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Intended Course:</span> <span className="font-semibold text-slate-900">B.Tech Computer Science</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Preferred University:</span> <span className="font-semibold text-slate-900">Chandigarh University</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Permanent City:</span> <span className="text-slate-900">Kathmandu, Nepal</span></div>
                </div>

                <div className="p-3 bg-orange-50/60 rounded-lg border border-orange-100 text-orange-900 text-[11px] leading-relaxed">
                  "Seeking direct SAARC international quota admission and hostel reservation for 2026 batch."
                </div>

                <div className="pt-2 text-center">
                  <span className="inline-block px-4 py-2 bg-orange-600 text-white font-bold rounded-lg text-xs shadow-xs">
                    Open in UniKhoj CRM →
                  </span>
                </div>
              </div>
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setIsPreviewOpen(false)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 rounded-lg"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
