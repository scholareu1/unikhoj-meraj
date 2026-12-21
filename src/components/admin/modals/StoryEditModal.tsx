import React, { useState, useEffect } from 'react';
import { X, Flame, CheckCircle2, Trash2, Upload, Clock, Link as LinkIcon, Loader2 } from 'lucide-react';
import { StoryItem, StorySlide } from '../../../types/index.ts';
import {
  DEFAULT_STORY_DURATION_SECONDS,
  MIN_STORY_DURATION_SECONDS,
  MAX_STORY_DURATION_SECONDS
} from '../../../utils/liveStoryController.ts';

interface StoryEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  story: StoryItem | null; // null means Add New
  onSave: (story: StoryItem) => void | Promise<unknown>;
  onDelete?: (id: string) => void | Promise<unknown>;
}

const INTERNAL_CTA_DESTINATIONS = [
  { value: '', label: 'Custom URL / None' },
  { value: 'universities', label: 'Explore Universities (/universities)' },
  { value: 'scholarships', label: 'Explore Scholarships (/scholarships)' },
  { value: 'connect', label: 'Connect with Students (/connect)' },
  { value: 'admission', label: 'Admission Tracker (/admission)' },
  { value: 'compare', label: 'Compare Universities (/compare)' },
  { value: 'unimatch', label: 'UniMatch Smart Finder (/unimatch)' }
];

export const StoryEditModal: React.FC<StoryEditModalProps> = ({
  isOpen,
  onClose,
  story,
  onSave,
  onDelete
}) => {
  const isEditing = Boolean(story);

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [highlight, setHighlight] = useState('');
  const [tag, setTag] = useState('LIVE');
  const [author, setAuthor] = useState('UniKhoj Desk');
  const [imageUrl, setImageUrl] = useState('');
  const [ctaText, setCtaText] = useState('');
  const [ctaLink, setCtaLink] = useState('/universities');
  const [actionTab, setActionTab] = useState('universities');
  const [durationSeconds, setDurationSeconds] = useState<number>(DEFAULT_STORY_DURATION_SECONDS);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    setErrorMsg('');
    setIsSaving(false);
    setConfirmingDelete(false);
    if (story) {
      const primarySlide = story.slides?.[0];
      setTitle(story.title || primarySlide?.title || '');
      setCaption(primarySlide?.text || story.description || story.subtitle || '');
      setHighlight(primarySlide?.highlight || story.subtitle || '');
      setTag(story.tag || story.badge || 'LIVE');
      setAuthor(story.author || 'UniKhoj Desk');
      setImageUrl(story.imageUrl || primarySlide?.imageUrl || '');
      setCtaText(primarySlide?.ctaText || story.ctaText || '');
      setActionTab(primarySlide?.actionTab || '');
      setCtaLink(primarySlide?.ctaLink || story.ctaLink || (primarySlide?.actionTab ? `/${primarySlide.actionTab}` : ''));
      setDurationSeconds(story.durationSeconds || primarySlide?.durationSeconds || DEFAULT_STORY_DURATION_SECONDS);
    } else {
      setTitle('');
      setCaption('');
      setHighlight('Verified 2026 Update');
      setTag('LIVE');
      setAuthor('Birgunj Head Desk');
      setImageUrl('https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=1000&auto=format&fit=crop&q=80');
      setCtaText('Explore Now');
      setActionTab('universities');
      setCtaLink('/universities');
      setDurationSeconds(DEFAULT_STORY_DURATION_SECONDS);
    }
  }, [story, isOpen]);

  if (!isOpen) return null;

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (typeof dataUrl === 'string') {
        setImageUrl(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Please enter a story title.');
      return;
    }

    const clampedDuration = Math.min(
      MAX_STORY_DURATION_SECONDS,
      Math.max(MIN_STORY_DURATION_SECONDS, Math.round(Number(durationSeconds) || DEFAULT_STORY_DURATION_SECONDS))
    );

    const cleanImageUrl = imageUrl.trim();
    const cleanCaption = caption.trim() || highlight.trim() || 'Verified live update from UniKhoj.';
    const cleanCtaText = ctaText.trim();
    const cleanCtaLink = ctaLink.trim() || (actionTab ? `/${actionTab}` : '');
    const nowIso = new Date().toISOString();

    const primarySlide: StorySlide = {
      title: cleanTitle,
      highlight: highlight.trim() || undefined,
      text: cleanCaption,
      ctaText: cleanCtaText,
      ctaLink: cleanCtaLink || undefined,
      actionTab: actionTab || undefined,
      imageUrl: cleanImageUrl || undefined,
      durationSeconds: clampedDuration
    };

    const payload: StoryItem = {
      id: story?.id || `story-${Date.now()}`,
      title: cleanTitle,
      subtitle: highlight.trim() || cleanCaption.slice(0, 60),
      tag: (tag || 'LIVE').toUpperCase().trim(),
      badge: (tag || 'LIVE').toUpperCase().trim(),
      iconBg: story?.iconBg || 'from-orange-500 to-amber-600',
      imageUrl: cleanImageUrl || undefined,
      author: author.trim() || 'UniKhoj Desk',
      durationSeconds: clampedDuration,
      isActive: true,
      headline: cleanTitle,
      description: cleanCaption,
      ctaText: cleanCtaText || undefined,
      ctaLink: cleanCtaLink || undefined,
      createdAt: story?.createdAt || nowIso,
      updatedAt: nowIso,
      slides: [primarySlide]
    };

    setIsSaving(true);
    setErrorMsg('');
    try {
      await onSave(payload);
      onClose();
    } catch {
      setErrorMsg('Unable to save story. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      data-testid="admin-story-edit-modal"
      className="fixed inset-0 z-[10000] overflow-y-auto bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] text-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-600 flex items-center justify-center font-bold">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 leading-tight">
                {isEditing ? 'Edit Live Story' : 'Add New Live Story'}
              </h2>
              <p className="text-[11px] text-slate-500 font-medium">
                Persists directly to backend and updates the LIVE story viewer immediately
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close story editor"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-5 overflow-y-auto space-y-4 text-xs">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Media Upload / URL with Live Preview */}
          <div className="space-y-1.5">
            <label className="block font-bold text-slate-700">Media Image URL or Upload</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                data-testid="story-edit-image-input"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://images.unsplash.com/..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-600"
              />
              <label className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 border border-slate-200">
                <Upload className="w-3.5 h-3.5 text-orange-600" />
                <span>Upload Image</span>
                <input type="file" accept="image/*" onChange={handleImageFileUpload} className="hidden" />
              </label>
            </div>
            {imageUrl.trim() && (
              <div className="mt-1.5 h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-900 relative">
                <img src={imageUrl} alt="Story preview" className="w-full h-full object-cover opacity-85" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end p-2">
                  <span className="text-[10px] font-bold text-white truncate">
                    {title || 'Story Media Preview'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Title & Highlight */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Story Title *</label>
              <input
                type="text"
                required
                data-testid="story-edit-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. COMPEX 2026 Scholarship Alert"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Highlight Pill (Optional)</label>
              <input
                type="text"
                data-testid="story-edit-highlight-input"
                value={highlight}
                onChange={(e) => setHighlight(e.target.value)}
                placeholder="e.g. 100% Tuition Waiver • Limited Seats"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-600"
              />
            </div>
          </div>

          {/* Caption / Description */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Story Caption / Message</label>
            <textarea
              rows={3}
              data-testid="story-edit-caption-input"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write a concise update shown over the story..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-600"
            />
          </div>

          {/* Tag, Author, Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Badge Tag</label>
              <input
                type="text"
                data-testid="story-edit-tag-input"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="LIVE"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Author / Desk</label>
              <input
                type="text"
                data-testid="story-edit-author-input"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Birgunj Head Desk"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Clock className="w-3 h-3 text-slate-500" />
                <span>Duration (sec)</span>
              </label>
              <input
                type="number"
                min={MIN_STORY_DURATION_SECONDS}
                max={MAX_STORY_DURATION_SECONDS}
                data-testid="story-edit-duration-input"
                value={durationSeconds}
                onChange={(e) => setDurationSeconds(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:border-blue-600"
              />
            </div>
          </div>

          {/* Optional CTA Button Text & Destination */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex items-center gap-1.5 font-extrabold text-slate-800 text-[11px] uppercase tracking-wider">
              <LinkIcon className="w-3.5 h-3.5 text-orange-600" />
              <span>Optional Call-to-Action Button</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold text-slate-600 mb-1">CTA Button Text (Leave blank to hide)</label>
                <input
                  type="text"
                  data-testid="story-edit-cta-text-input"
                  value={ctaText}
                  onChange={(e) => setCtaText(e.target.value)}
                  placeholder="e.g. Apply Now"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 mb-1">Quick Page Target</label>
                <select
                  data-testid="story-edit-cta-tab-select"
                  value={actionTab}
                  onChange={(e) => {
                    const nextTab = e.target.value;
                    setActionTab(nextTab);
                    if (nextTab) setCtaLink(`/${nextTab}`);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                >
                  {INTERNAL_CTA_DESTINATIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-600 mb-1">CTA Link / URL</label>
              <input
                type="text"
                data-testid="story-edit-cta-link-input"
                value={ctaLink}
                onChange={(e) => {
                  setCtaLink(e.target.value);
                  if (/^https?:\/\//i.test(e.target.value)) {
                    setActionTab('');
                  }
                }}
                placeholder="/scholarships or https://..."
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs"
              />
            </div>
          </div>

          {story?.createdAt && (
            <div className="text-[11px] text-slate-500">
              Active since: <span className="font-semibold text-slate-700">{new Date(story.createdAt).toLocaleString()}</span>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
            {isEditing && onDelete ? (
              confirmingDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="story-edit-confirm-delete-btn"
                    disabled={isSaving}
                    onClick={async () => {
                      setIsSaving(true);
                      await onDelete(story!.id);
                      setIsSaving(false);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingDelete(false)}
                    className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="story-edit-delete-btn"
                  onClick={() => setConfirmingDelete(true)}
                  className="px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Story</span>
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                data-testid="story-edit-save-btn"
                className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-60"
              >
                {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                <span>{isSaving ? 'Saving...' : isEditing ? 'Save Changes' : 'Publish Live Story'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
