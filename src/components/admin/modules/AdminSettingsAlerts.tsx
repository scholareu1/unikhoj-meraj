import React, { useCallback, useEffect, useState } from 'react';
import { BellRing, Mail, MessageCircle, Save, Send, Loader2, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import {
  formatExactDateTime,
  type AdminAlertSettings,
  type NotificationDeliveryLog
} from '../../../utils/adminV2.ts';
import { SystemSettings } from './SystemSettings.tsx';

interface AdminSettingsAlertsProps {
  adminToken: string | null;
  currency: 'NPR' | 'INR';
  onSetCurrency: (c: 'NPR' | 'INR') => void;
  onResetData: () => Promise<boolean>;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export const AdminSettingsAlerts: React.FC<AdminSettingsAlertsProps> = ({
  adminToken,
  currency,
  onSetCurrency,
  onResetData,
  onToast
}) => {
  const [settings, setSettings] = useState<AdminAlertSettings>({
    admin_whatsapp_number: '',
    admin_email: '',
    alerts_enabled: true,
    whatsapp_alerts_enabled: true,
    email_alerts_enabled: true,
    student_email_alerts_enabled: true,
    whatsapp_provider: 'meta',
    compare_featured_pairs: [],
    compare_attributes: []
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const [logs, setLogs] = useState<NotificationDeliveryLog[]>([]);
  const [logPage, setLogPage] = useState(1);
  const [logTotalPages, setLogTotalPages] = useState(1);
  const [logTotalItems, setLogTotalItems] = useState(0);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = {};
    if (adminToken) h['x-admin-token'] = adminToken;
    return h;
  }, [adminToken]);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/settings', {
        credentials: 'include',
        cache: 'no-store',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.settings) {
        setSettings((prev) => ({ ...prev, ...data.settings }));
      }
    } finally {
      setLoading(false);
    }
  }, [authHeaders]);

  const loadLogs = useCallback(
    async (pageNum = logPage) => {
      const res = await fetch(`/api/admin/notification-logs?page=${pageNum}&limit=20`, {
        credentials: 'include',
        cache: 'no-store',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setLogs(Array.isArray(data.logs) ? data.logs : []);
        setLogPage(data.page || 1);
        setLogTotalPages(data.totalPages || 1);
        setLogTotalItems(data.totalItems || 0);
      }
    },
    [authHeaders, logPage]
  );

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    void loadLogs(logPage);
  }, [loadLogs, logPage]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(settings)
      });
      if (res.ok) {
        onToast('Alert settings saved');
      } else {
        onToast('Could not save settings', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestAlert = async () => {
    setTesting(true);
    try {
      const res = await fetch('/api/admin/alerts/test', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          admin_whatsapp_number: settings.admin_whatsapp_number,
          admin_email: settings.admin_email,
          whatsapp_provider: settings.whatsapp_provider
        })
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.results) {
        const sentCount = data.results.filter((r: any) => r.status === 'sent').length;
        onToast(
          sentCount > 0
            ? `Test dispatched (${sentCount}/2 succeeded). Check Delivery Logs below.`
            : 'Test logged. Configure WhatsApp/Email API keys in server secrets to deliver.',
          sentCount > 0 ? 'success' : 'error'
        );
        void loadLogs(1);
      }
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Settings & Alerts</h2>
        <p className="text-xs text-slate-500">
          Configure automated WhatsApp and Email verification alerts, review delivery logs, and manage platform defaults.
        </p>
      </div>

      {/* Alert Routing Card */}
      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">Document Verification Alerts</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSendTestAlert()}
              disabled={testing || loading}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-800 transition disabled:opacity-50 cursor-pointer"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Send Test WhatsApp & Email Alert
            </button>
            <button
              type="submit"
              disabled={saving || loading}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition disabled:opacity-50 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Save Settings
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 flex items-center gap-1">
              <MessageCircle className="w-3 h-3 text-emerald-600" />
              Admin WhatsApp Number
            </label>
            <input
              type="text"
              value={settings.admin_whatsapp_number}
              onChange={(e) => setSettings((s) => ({ ...s, admin_whatsapp_number: e.target.value }))}
              placeholder="+97798XXXXXXXX"
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600 flex items-center gap-1">
              <Mail className="w-3 h-3 text-indigo-600" />
              Admin Alert Email
            </label>
            <input
              type="email"
              value={settings.admin_email}
              onChange={(e) => setSettings((s) => ({ ...s, admin_email: e.target.value }))}
              placeholder="alerts@uniquekhoj.com"
              className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[11px] font-medium text-slate-600">WhatsApp Provider</label>
            <select
              value={settings.whatsapp_provider}
              onChange={(e) =>
                setSettings((s) => ({ ...s, whatsapp_provider: e.target.value as 'meta' | 'twilio' | 'callmebot' }))
              }
              className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs"
            >
              <option value="meta">Meta WhatsApp Cloud API</option>
              <option value="twilio">Twilio WhatsApp API</option>
              <option value="callmebot">CallMeBot Webhook</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {[
            { key: 'alerts_enabled', label: 'Master Alerts Switch' },
            { key: 'whatsapp_alerts_enabled', label: 'WhatsApp Alerts' },
            { key: 'email_alerts_enabled', label: 'Admin Email Alerts' },
            { key: 'student_email_alerts_enabled', label: 'Student Status Emails' }
          ].map((item) => {
            const k = item.key as keyof Pick<
              AdminAlertSettings,
              'alerts_enabled' | 'whatsapp_alerts_enabled' | 'email_alerts_enabled' | 'student_email_alerts_enabled'
            >;
            const checked = Boolean(settings[k]);
            return (
              <label
                key={item.key}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs cursor-pointer hover:bg-slate-50"
              >
                <span className="font-medium text-slate-700">{item.label}</span>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setSettings((s) => ({ ...s, [k]: e.target.checked }))}
                  className="rounded border-slate-300"
                />
              </label>
            );
          })}
        </div>
      </form>

      {/* Delivery Logs Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800">Notification Delivery Logs ({logTotalItems})</span>
          <button
            type="button"
            onClick={() => void loadLogs(logPage)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Refresh
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2 px-4 font-medium">Timestamp</th>
                <th className="py-2 px-3 font-medium">Event</th>
                <th className="py-2 px-3 font-medium">Channel</th>
                <th className="py-2 px-3 font-medium">Recipient</th>
                <th className="py-2 px-3 font-medium">Status</th>
                <th className="py-2 px-4 font-medium">Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No alert deliveries logged yet. Click &quot;Send Test WhatsApp &amp; Email Alert&quot; to test.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60">
                    <td className="py-2.5 px-4 whitespace-nowrap text-slate-700 tabular-nums">
                      {formatExactDateTime(log.created_at)}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">{log.event_type}</td>
                    <td className="py-2.5 px-3 uppercase text-[10px] font-semibold text-slate-700">{log.channel}</td>
                    <td className="py-2.5 px-3 text-slate-700">{log.recipient}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-semibold uppercase ${
                          log.status === 'sent'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {log.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-[11px] text-rose-600 max-w-[220px] truncate">
                      {log.error_message || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {logTotalPages > 1 && (
          <div className="px-4 py-2 border-t border-slate-200 bg-slate-50/60 flex items-center justify-end gap-2 text-[11px]">
            <button
              type="button"
              disabled={logPage <= 1}
              onClick={() => setLogPage((p) => Math.max(1, p - 1))}
              className="p-1 rounded border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="tabular-nums">
              {logPage} / {logTotalPages}
            </span>
            <button
              type="button"
              disabled={logPage >= logTotalPages}
              onClick={() => setLogPage((p) => Math.min(logTotalPages, p + 1))}
              className="p-1 rounded border border-slate-200 bg-white disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Preserved Platform Defaults (Currency, JSON Backup, Reset) */}
      <SystemSettings
        currency={currency}
        onSetCurrency={onSetCurrency}
        onResetData={onResetData}
        canManage={true}
      />
    </div>
  );
};
