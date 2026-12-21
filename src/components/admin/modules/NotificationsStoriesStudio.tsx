import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Film,
  Plus,
  Trash2,
  Edit3,
  ArrowUp,
  ArrowDown,
  Upload,
  Loader2,
  Check,
  X,
  Link2,
  ExternalLink
} from 'lucide-react';
import {
  formatExactDateTime,
  sanitizeAdminRedirectUrl,
  type NotificationAudience,
  type NotificationPriority,
  type PlatformNotificationRecord
} from '../../../utils/adminV2.ts';
import { supabase } from '../../../services/supabaseClient.ts';

interface StoryRow {
  id: string;
  title: string;
  subtitle?: string;
  caption?: string;
  description?: string;
  imageUrl?: string;
  media_type?: 'image' | 'video';
  ctaText?: string;
  ctaLink?: string;
  isActive?: boolean;
  expires_at?: string | null;
  displayOrder?: number;
  tag?: string;
}

interface NotificationsStoriesStudioProps {
  adminToken: string | null;
  onToast: (message: string, type?: 'success' | 'error') => void;
  onStatsChanged?: () => void;
}

export const NotificationsStoriesStudio: React.FC<NotificationsStoriesStudioProps> = ({
  adminToken,
  onToast,
  onStatsChanged
}) => {
  const [studioTab, setStudioTab] = useState<'notifications' | 'stories'>('notifications');

  // Notifications state
  const [notifications, setNotifications] = useState<PlatformNotificationRecord[]>([]);
  const [loadingNotifs, setLoadingNotifs] = useState(true);
  const [editingNotifId, setEditingNotifId] = useState<string | null>(null);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');
  const [notifActionUrl, setNotifActionUrl] = useState('');
  const [notifPriority, setNotifPriority] = useState<NotificationPriority>('normal');
  const [notifAudience, setNotifAudience] = useState<NotificationAudience>('all');
  const [notifActive, setNotifActive] = useState(true);
  const [notifExpires, setNotifExpires] = useState('');
  const [savingNotif, setSavingNotif] = useState(false);
  const [confirmDeleteNotifId, setConfirmDeleteNotifId] = useState<string | null>(null);
  const [confirmClearAllNotifs, setConfirmClearAllNotifs] = useState(false);
  const [clearingAllNotifs, setClearingAllNotifs] = useState(false);

  // Stories state
  const [stories, setStories] = useState<StoryRow[]>([]);
  const [loadingStories, setLoadingStories] = useState(true);
  const [editingStoryId, setEditingStoryId] = useState<string | null>(null);
  const [storyTitle, setStoryTitle] = useState('');
  const [storyCaption, setStoryCaption] = useState('');
  const [storyMediaUrl, setStoryMediaUrl] = useState('');
  const [storyMediaType, setStoryMediaType] = useState<'image' | 'video'>('image');
  const [storyCtaLabel, setStoryCtaLabel] = useState('');
  const [storyCtaUrl, setStoryCtaUrl] = useState('');
  const [storyActive, setStoryActive] = useState(true);
  const [storyExpires, setStoryExpires] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [savingStory, setSavingStory] = useState(false);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = {};
    if (adminToken) h['x-admin-token'] = adminToken;
    return h;
  }, [adminToken]);

  const loadNotifications = useCallback(async () => {
    setLoadingNotifs(true);
    try {
      const res = await fetch('/api/admin/notifications?page=1&limit=50', {
        credentials: 'include',
        cache: 'no-store',
        headers: authHeaders()
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setNotifications(Array.isArray(data.notifications) ? data.notifications : []);
      }
    } finally {
      setLoadingNotifs(false);
    }
  }, [authHeaders]);

  const loadStories = useCallback(async () => {
    setLoadingStories(true);
    try {
      const res = await fetch('/api/stories', { cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (res.ok && Array.isArray(data?.stories)) {
        setStories(data.stories);
      }
    } finally {
      setLoadingStories(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
    void loadStories();
  }, [loadNotifications, loadStories]);

  const resetNotifForm = () => {
    setEditingNotifId(null);
    setNotifTitle('');
    setNotifMessage('');
    setNotifActionUrl('');
    setNotifPriority('normal');
    setNotifAudience('all');
    setNotifActive(true);
    setNotifExpires('');
  };

  const broadcastNotificationsChanged = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('unikhoj:notifications-updated'));
    }
  };

  const handleSaveNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifMessage.trim()) {
      onToast('Message text is required', 'error');
      return;
    }
    setSavingNotif(true);
    try {
      const cleanUrl = notifActionUrl.trim();
      const payload = {
        title: notifTitle.trim(),
        message: notifMessage.trim(),
        action_url: cleanUrl ? cleanUrl : null,
        priority: notifPriority,
        target_audience: notifAudience,
        is_active: notifActive,
        expires_at: notifExpires ? new Date(notifExpires).toISOString() : null
      };
      const url = editingNotifId
        ? `/api/admin/notifications/${encodeURIComponent(editingNotifId)}`
        : '/api/admin/notifications';
      const res = await fetch(url, {
        method: editingNotifId ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        onToast(editingNotifId ? 'Notification updated' : 'Notification published live');
        resetNotifForm();
        void loadNotifications();
        broadcastNotificationsChanged();
        onStatsChanged?.();
      } else {
        const d = await res.json().catch(() => null);
        onToast(d?.error || 'Failed to save notification', 'error');
      }
    } finally {
      setSavingNotif(false);
    }
  };

  const handleToggleNotifActive = async (n: PlatformNotificationRecord) => {
    const res = await fetch(`/api/admin/notifications/${encodeURIComponent(n.id)}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ is_active: !n.is_active })
    });
    if (res.ok) {
      setNotifications((prev) => prev.map((row) => (row.id === n.id ? { ...row, is_active: !n.is_active } : row)));
      onToast(!n.is_active ? 'Notification set Active' : 'Notification set Inactive');
      broadcastNotificationsChanged();
      onStatsChanged?.();
    } else {
      onToast('Could not update notification status', 'error');
    }
  };

  const handleDeleteNotif = async (id: string) => {
    const res = await fetch(`/api/admin/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders()
    });
    if (res.ok) {
      setNotifications((prev) => prev.filter((row) => row.id !== id));
      setConfirmDeleteNotifId(null);
      if (editingNotifId === id) resetNotifForm();
      onToast('Notification deleted permanently');
      broadcastNotificationsChanged();
      onStatsChanged?.();
    } else {
      onToast('Failed to delete notification', 'error');
    }
  };

  const handleClearAllNotifs = async () => {
    setClearingAllNotifs(true);
    try {
      const res = await fetch('/api/admin/notifications', {
        method: 'DELETE',
        credentials: 'include',
        headers: authHeaders()
      });
      if (res.ok) {
        setNotifications([]);
        setConfirmClearAllNotifs(false);
        resetNotifForm();
        onToast('All notifications cleared');
        broadcastNotificationsChanged();
        onStatsChanged?.();
      } else {
        onToast('Failed to clear notifications', 'error');
      }
    } finally {
      setClearingAllNotifs(false);
    }
  };

  const resetStoryForm = () => {
    setEditingStoryId(null);
    setStoryTitle('');
    setStoryCaption('');
    setStoryMediaUrl('');
    setStoryMediaType('image');
    setStoryCtaLabel('');
    setStoryCtaUrl('');
    setStoryActive(true);
    setStoryExpires('');
  };

  const handleUploadStoryMedia = async (file: File) => {
    setUploadingMedia(true);
    try {
      if (supabase) {
        const ext = file.name.split('.').pop() || 'bin';
        const path = `story-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.${ext}`;
        const { error } = await supabase.storage.from('stories-media').upload(path, file, {
          upsert: false,
          contentType: file.type
        });
        if (!error) {
          const { data } = supabase.storage.from('stories-media').getPublicUrl(path);
          if (data?.publicUrl) {
            setStoryMediaUrl(data.publicUrl);
            setStoryMediaType(file.type.startsWith('video/') ? 'video' : 'image');
            onToast('Media uploaded to stories-media bucket');
            return;
          }
        }
      }
      onToast('Paste a direct HTTPS media URL (Supabase bucket unavailable in preview).', 'error');
    } catch {
      onToast('Media upload failed', 'error');
    } finally {
      setUploadingMedia(false);
    }
  };

  const handleSaveStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyTitle.trim()) {
      onToast('Story title is required', 'error');
      return;
    }
    setSavingStory(true);
    try {
      const safeMedia = sanitizeAdminRedirectUrl(storyMediaUrl);
      const safeCta = sanitizeAdminRedirectUrl(storyCtaUrl);
      const payload = {
        title: storyTitle.trim(),
        subtitle: storyCaption.trim() || 'Live Update',
        caption: storyCaption.trim(),
        description: storyCaption.trim(),
        imageUrl: safeMedia,
        media_type: storyMediaType,
        ctaText: storyCtaLabel.trim(),
        ctaLink: safeCta || undefined,
        isActive: storyActive,
        expires_at: storyExpires ? new Date(storyExpires).toISOString() : null
      };
      const url = editingStoryId ? `/api/stories/${encodeURIComponent(editingStoryId)}` : '/api/stories';
      const res = await fetch(url, {
        method: editingStoryId ? 'PUT' : 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        onToast(editingStoryId ? 'Story updated' : 'Story published live');
        resetStoryForm();
        void loadStories();
        onStatsChanged?.();
      } else {
        const d = await res.json().catch(() => null);
        onToast(d?.error || 'Could not save story', 'error');
      }
    } finally {
      setSavingStory(false);
    }
  };

  const handleMoveStory = async (index: number, direction: -1 | 1) => {
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= stories.length) return;
    const copy = [...stories];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    setStories(copy);
    await fetch('/api/admin/stories/reorder', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ orderedIds: copy.map((s) => s.id) })
    }).catch(() => {});
  };

  const handleDeleteStory = async (id: string) => {
    const res = await fetch(`/api/stories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: authHeaders()
    });
    if (res.ok) {
      setStories((prev) => prev.filter((s) => s.id !== id));
      onToast('Story deleted');
      onStatsChanged?.();
    }
  };

  const priorityBadge = (p: NotificationPriority) => {
    if (p === 'urgent') return 'bg-rose-50 text-rose-700 border-rose-200';
    if (p === 'important') return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-slate-100 text-slate-700 border-slate-200';
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-slate-900">Notifications & Stories Studio</h2>
        <p className="text-xs text-slate-500">
          Publish real-time announcements and reorder public story highlights without redeploying code.
        </p>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
        <button
          type="button"
          onClick={() => setStudioTab('notifications')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            studioTab === 'notifications' ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80' : 'text-slate-600'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          Live Notifications ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setStudioTab('stories')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            studioTab === 'stories' ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80' : 'text-slate-600'
          }`}
        >
          <Film className="w-3.5 h-3.5" />
          Stories Manager ({stories.length})
        </button>
      </div>

      {studioTab === 'notifications' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleSaveNotification} className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                {editingNotifId ? 'Edit Notification' : 'New Announcement'}
              </h3>
              {editingNotifId && (
                <button type="button" onClick={resetNotifForm} className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer">
                  Cancel
                </button>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">
                Message Text <span className="text-rose-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={notifMessage}
                onChange={(e) => setNotifMessage(e.target.value)}
                placeholder="Write the exact live announcement shown on the site..."
                className="w-full rounded-lg border border-slate-200 p-2.5 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">
                Title <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="e.g. Admissions Open"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-slate-600">
                  Target URL / Link <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                {notifActionUrl && (
                  <button
                    type="button"
                    onClick={() => setNotifActionUrl('')}
                    className="text-[10px] font-medium text-rose-600 hover:underline cursor-pointer"
                  >
                    Clear link
                  </button>
                )}
              </div>
              <input
                type="text"
                value={notifActionUrl}
                onChange={(e) => setNotifActionUrl(e.target.value)}
                placeholder="https://... or /scholarships (leave empty for static text)"
                className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs focus:border-slate-400 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">Priority</label>
                <select
                  value={notifPriority}
                  onChange={(e) => setNotifPriority(e.target.value as NotificationPriority)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="normal">Normal</option>
                  <option value="important">Important</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">Audience</label>
                <select
                  value={notifAudience}
                  onChange={(e) => setNotifAudience(e.target.value as NotificationAudience)}
                  className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                >
                  <option value="all">All Visitors</option>
                  <option value="logged_in">Logged-in Students</option>
                </select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">Expires At (Optional)</label>
              <input
                type="datetime-local"
                value={notifExpires}
                onChange={(e) => setNotifExpires(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 px-2 text-xs"
              />
            </div>
            <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2">
              <span className="text-xs font-medium text-slate-700">
                Status: <span className={notifActive ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>{notifActive ? 'Active (Live)' : 'Inactive (Hidden)'}</span>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={notifActive}
                onClick={() => setNotifActive((prev) => !prev)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  notifActive ? 'bg-emerald-600' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                    notifActive ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <button
              type="submit"
              disabled={savingNotif}
              className="w-full h-9 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {savingNotif ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              {editingNotifId ? 'Update Notification' : 'Add Notification'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800">
                All Stored Notifications ({notifications.length})
              </span>
              {notifications.length > 0 && (
                confirmClearAllNotifs ? (
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[11px] font-medium text-rose-700">Delete all?</span>
                    <button
                      type="button"
                      disabled={clearingAllNotifs}
                      onClick={() => void handleClearAllNotifs()}
                      className="px-2 py-1 rounded-md bg-rose-600 text-white text-[11px] font-semibold hover:bg-rose-700 cursor-pointer disabled:opacity-50"
                    >
                      {clearingAllNotifs ? 'Clearing...' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearAllNotifs(false)}
                      className="px-2 py-1 rounded-md border border-slate-200 bg-white text-[11px] text-slate-600 hover:bg-slate-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearAllNotifs(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-rose-200 bg-white text-[11px] font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Clear All
                  </button>
                )
              )}
            </div>
            {loadingNotifs ? (
              <div className="p-4 space-y-2 animate-pulse">
                <div className="h-12 bg-slate-100 rounded-lg" />
                <div className="h-12 bg-slate-100 rounded-lg" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No notifications stored. The live notifications bar is completely hidden on the public site until you add one.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {notifications.map((n) => (
                  <div key={n.id} className="p-4 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {n.title && <span className="font-semibold text-slate-900">{n.title}</span>}
                        <span
                          className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${
                            n.is_active
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-slate-100 border-slate-200 text-slate-500'
                          }`}
                        >
                          {n.is_active ? 'Active' : 'Inactive'}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-medium uppercase ${priorityBadge(n.priority)}`}>
                          {n.priority}
                        </span>
                        <span className="px-1.5 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-600 text-[10px]">
                          {n.target_audience === 'logged_in' ? 'Students' : 'All'}
                        </span>
                      </div>
                      <p className="text-slate-700 leading-relaxed break-words">{n.message}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                        {n.action_url ? (
                          <span className="inline-flex items-center gap-1 text-indigo-600 font-medium">
                            {/^https?:\/\//i.test(n.action_url) ? (
                              <ExternalLink className="w-2.5 h-2.5" />
                            ) : (
                              <Link2 className="w-2.5 h-2.5" />
                            )}
                            {n.action_url}
                          </span>
                        ) : (
                          <span className="text-slate-400">Static text (no link)</span>
                        )}
                        <span>Starts: {formatExactDateTime(n.starts_at)}</span>
                        {n.expires_at ? <span>Expires: {formatExactDateTime(n.expires_at)}</span> : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleToggleNotifActive(n)}
                        title={n.is_active ? 'Deactivate' : 'Activate'}
                        className={`p-1.5 rounded-md border cursor-pointer ${
                          n.is_active
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-slate-50 border-slate-200 text-slate-400'
                        }`}
                      >
                        {n.is_active ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        title="Edit notification"
                        onClick={() => {
                          setEditingNotifId(n.id);
                          setNotifTitle(n.title || '');
                          setNotifMessage(n.message);
                          setNotifActionUrl(n.action_url || '');
                          setNotifPriority(n.priority);
                          setNotifAudience(n.target_audience);
                          setNotifActive(n.is_active);
                          setNotifExpires(n.expires_at ? n.expires_at.slice(0, 16) : '');
                        }}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {confirmDeleteNotifId === n.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleDeleteNotif(n.id)}
                            className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-semibold hover:bg-rose-700 cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteNotifId(null)}
                            className="px-1.5 py-1 rounded border border-slate-200 text-[10px] text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            No
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          title="Delete notification"
                          onClick={() => setConfirmDeleteNotifId(n.id)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {studioTab === 'stories' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form onSubmit={handleSaveStory} className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-4 space-y-3 h-fit">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-900">
                {editingStoryId ? 'Edit Story Highlight' : 'Add Story Highlight'}
              </h3>
              {editingStoryId && (
                <button type="button" onClick={resetStoryForm} className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer">
                  Cancel
                </button>
              )}
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">Title</label>
              <input
                type="text"
                required
                value={storyTitle}
                onChange={(e) => setStoryTitle(e.target.value)}
                placeholder="e.g. Admissions Open — VIT Vellore 2026"
                className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">Caption</label>
              <textarea
                rows={2}
                value={storyCaption}
                onChange={(e) => setStoryCaption(e.target.value)}
                placeholder="Short story slide caption..."
                className="w-full rounded-lg border border-slate-200 p-2.5 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-600">Media URL or Upload (stories-media)</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={storyMediaUrl}
                  onChange={(e) => setStoryMediaUrl(e.target.value)}
                  placeholder="https://..."
                  className="flex-1 h-9 rounded-lg border border-slate-200 px-2.5 text-xs"
                />
                <label className="h-9 px-3 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0">
                  {uploadingMedia ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                  Upload
                  <input
                    type="file"
                    accept="image/*,video/mp4,video/webm"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadStoryMedia(f);
                    }}
                  />
                </label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">CTA Label</label>
                <input
                  type="text"
                  value={storyCtaLabel}
                  onChange={(e) => setStoryCtaLabel(e.target.value)}
                  placeholder="Apply Now"
                  className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">CTA URL</label>
                <input
                  type="text"
                  value={storyCtaUrl}
                  onChange={(e) => setStoryCtaUrl(e.target.value)}
                  placeholder="/universities"
                  className="w-full h-9 rounded-lg border border-slate-200 px-2.5 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 items-end">
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-600">Expires At</label>
                <input
                  type="datetime-local"
                  value={storyExpires}
                  onChange={(e) => setStoryExpires(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 px-2 text-xs"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 h-9 cursor-pointer">
                <input
                  type="checkbox"
                  checked={storyActive}
                  onChange={(e) => setStoryActive(e.target.checked)}
                />
                Active
              </label>
            </div>
            <button
              type="submit"
              disabled={savingStory}
              className="w-full h-9 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {savingStory ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
              {editingStoryId ? 'Update Story' : 'Publish Story'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-800">
              Active Story Order (Use arrows to reorder)
            </div>
            {loadingStories ? (
              <div className="p-4 space-y-2 animate-pulse">
                <div className="h-14 bg-slate-100 rounded-lg" />
                <div className="h-14 bg-slate-100 rounded-lg" />
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {stories.map((story, idx) => (
                  <div key={story.id} className="p-3.5 flex items-center gap-3 text-xs">
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleMoveStory(idx, -1)}
                        className="p-0.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === stories.length - 1}
                        onClick={() => void handleMoveStory(idx, 1)}
                        className="p-0.5 rounded border border-slate-200 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                    {story.imageUrl ? (
                      <img
                        src={story.imageUrl}
                        alt={story.title}
                        className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                        <Film className="w-4 h-4 text-slate-400" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-900 truncate">{story.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{story.caption || story.subtitle || '—'}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`px-1.5 py-0.5 rounded border text-[10px] font-medium ${story.isActive !== false ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                          {story.isActive !== false ? 'Active' : 'Paused'}
                        </span>
                        {story.tag && <span className="text-[10px] text-slate-400">{story.tag}</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingStoryId(story.id);
                          setStoryTitle(story.title);
                          setStoryCaption(story.caption || story.description || story.subtitle || '');
                          setStoryMediaUrl(story.imageUrl || '');
                          setStoryMediaType(story.media_type === 'video' ? 'video' : 'image');
                          setStoryCtaLabel(story.ctaText || '');
                          setStoryCtaUrl(story.ctaLink || '');
                          setStoryActive(story.isActive !== false);
                          setStoryExpires(story.expires_at ? story.expires_at.slice(0, 16) : '');
                        }}
                        className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteStory(story.id)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
