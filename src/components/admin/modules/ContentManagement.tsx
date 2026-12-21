import React, { useState, useEffect } from 'react';
import {
  FileText,
  BookOpen,
  Plus,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
  Search,
  Sparkles,
  Megaphone,
  HelpCircle,
  Save,
  Flame,
  Pencil,
  Play
} from 'lucide-react';
import { WebsiteContentConfig, WebsiteFaqItem, StoryItem, AiAssistantModelId } from '../../../types/index.ts';
import { useUniKhoj } from '../../../context/UniKhojContext.tsx';
import { StoryEditModal } from '../modals/StoryEditModal.tsx';

interface KnowledgeItem {
  id: string;
  category: string;
  title: string;
  content: string;
  officialUrl?: string;
  verifiedDate?: string;
}

interface UploadedDoc {
  id: string;
  name: string;
  category: string;
  sizeBytes: number;
  uploadedAt: string;
}

interface ContentManagementProps {
  adminToken?: string | null;
  canEdit?: boolean;
  customKnowledge?: KnowledgeItem[];
  uploadedDocs?: UploadedDoc[];
  websiteContent: WebsiteContentConfig;
  onUpdateWebsiteContent: (cfg: WebsiteContentConfig) => void;
  onAddKnowledge?: (item: Omit<KnowledgeItem, 'id' | 'verifiedDate'>) => Promise<boolean>;
  onDeleteKnowledge?: (id: string) => Promise<boolean>;
  onUploadDoc?: (doc: { fileName: string; category: string; textContent: string }) => Promise<boolean>;
  onDeleteDoc?: (id: string) => Promise<boolean>;
  canManageContent?: boolean;
}

export const ContentManagement: React.FC<ContentManagementProps> = ({
  customKnowledge = [],
  uploadedDocs = [],
  websiteContent,
  onUpdateWebsiteContent,
  onAddKnowledge,
  onDeleteKnowledge,
  onUploadDoc,
  onDeleteDoc,
  canEdit = true,
  canManageContent = true
}) => {
  const effectiveCanEdit = canEdit && canManageContent;
  const { stories, addStory, updateStory, deleteStory } = useUniKhoj();

  const [activeSubTab, setActiveSubTab] = useState<'stories' | 'ai_website' | 'faqs' | 'rag' | 'docs'>('stories');
  const [editingStory, setEditingStory] = useState<StoryItem | null | undefined>(undefined);
  const [confirmDeleteStoryId, setConfirmDeleteStoryId] = useState<string | null>(null);
  const [deletingStoryId, setDeletingStoryId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Editable Website & AI Content State
  const [aiWelcome, setAiWelcome] = useState(websiteContent.aiWelcomeMessage);
  const [guidanceNotes, setGuidanceNotes] = useState<string[]>(websiteContent.aiApprovedGuidanceNotes || []);
  const [aiAssistantEnabled, setAiAssistantEnabled] = useState<boolean>(websiteContent.aiAssistantEnabled !== false);
  const [aiRagEnabled, setAiRagEnabled] = useState<boolean>(websiteContent.aiRagEnabled !== false);
  const [aiFeeCalculatorEnabled, setAiFeeCalculatorEnabled] = useState<boolean>(
    websiteContent.aiFeeCalculatorEnabled !== false
  );
  const [aiModel, setAiModel] = useState<AiAssistantModelId>(
    websiteContent.aiModel === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen'
  );
  const [newGuidanceNote, setNewGuidanceNote] = useState('');
  const [bannerText, setBannerText] = useState(websiteContent.announcementBannerText);
  const [bannerActive, setBannerActive] = useState(websiteContent.announcementBannerActive);
  const [heroTagline, setHeroTagline] = useState(websiteContent.heroTagline);
  const [officeHours, setOfficeHours] = useState(websiteContent.supportOfficeHours);

  // Editable FAQs State
  const [faqs, setFaqs] = useState<WebsiteFaqItem[]>(websiteContent.faqs || []);
  const [faqQuestion, setFaqQuestion] = useState('');
  const [faqAnswer, setFaqAnswer] = useState('');
  const [faqCategory, setFaqCategory] = useState('Admissions & Scholarships');

  useEffect(() => {
    setAiWelcome(websiteContent.aiWelcomeMessage);
    setGuidanceNotes(websiteContent.aiApprovedGuidanceNotes || []);
    setAiAssistantEnabled(websiteContent.aiAssistantEnabled !== false);
    setAiRagEnabled(websiteContent.aiRagEnabled !== false);
    setAiFeeCalculatorEnabled(websiteContent.aiFeeCalculatorEnabled !== false);
    setAiModel(
      websiteContent.aiModel === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-4-hydrogen'
    );
    setBannerText(websiteContent.announcementBannerText);
    setBannerActive(websiteContent.announcementBannerActive);
    setHeroTagline(websiteContent.heroTagline);
    setOfficeHours(websiteContent.supportOfficeHours);
    setFaqs(websiteContent.faqs || []);
  }, [websiteContent]);

  // New Knowledge Item Form
  const [kCategory, setKCategory] = useState('Scholarship Policy');
  const [kTitle, setKTitle] = useState('');
  const [kContent, setKContent] = useState('');
  const [kUrl, setKUrl] = useState('');
  const [isSubmittingK, setIsSubmittingK] = useState(false);

  // Document Upload Form
  const [docName, setDocName] = useState('');
  const [docCategory, setDocCategory] = useState('Admission Brochure');
  const [docContent, setDocContent] = useState('');
  const [isUploadingDoc, setIsUploadingDoc] = useState(false);

  const showToast = (type: 'success' | 'error', text: string) => {
    setStatusMsg({ type, text });
    setTimeout(() => setStatusMsg(null), 3500);
  };

  const handleSaveAiAndWebsiteContent = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateWebsiteContent({
      ...websiteContent,
      aiWelcomeMessage: aiWelcome.trim(),
      aiApprovedGuidanceNotes: guidanceNotes,
      aiAssistantEnabled,
      aiRagEnabled,
      aiFeeCalculatorEnabled,
      aiModel,
      announcementBannerText: bannerText.trim(),
      announcementBannerActive: bannerActive,
      heroTagline: heroTagline.trim(),
      supportOfficeHours: officeHours.trim(),
      faqs
    });
    showToast('success', 'AI Features, model selection, guidance rules, and website banners updated live!');
  };

  const handleAddFaq = (e: React.FormEvent) => {
    e.preventDefault();
    if (!faqQuestion.trim() || !faqAnswer.trim()) return;
    const newFaq: WebsiteFaqItem = {
      id: `faq-${Date.now()}`,
      question: faqQuestion.trim(),
      answer: faqAnswer.trim(),
      category: faqCategory
    };
    const nextFaqs = [newFaq, ...faqs];
    setFaqs(nextFaqs);
    onUpdateWebsiteContent({
      ...websiteContent,
      faqs: nextFaqs
    });
    setFaqQuestion('');
    setFaqAnswer('');
    showToast('success', 'Added new FAQ item to website knowledge base.');
  };

  const handleDeleteFaq = (id: string) => {
    const nextFaqs = faqs.filter(f => f.id !== id);
    setFaqs(nextFaqs);
    onUpdateWebsiteContent({
      ...websiteContent,
      faqs: nextFaqs
    });
    showToast('success', 'Removed FAQ item.');
  };

  const handleKnowledgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kTitle.trim() || !kContent.trim() || !onAddKnowledge) return;
    setIsSubmittingK(true);
    const ok = await onAddKnowledge({
      category: kCategory,
      title: kTitle.trim(),
      content: kContent.trim(),
      officialUrl: kUrl.trim() || undefined
    });
    setIsSubmittingK(false);
    if (ok) {
      setKTitle('');
      setKContent('');
      setKUrl('');
      showToast('success', 'Knowledge base entry indexed into UniKhoj AI RAG.');
    } else {
      showToast('error', 'Failed to index knowledge item.');
    }
  };

  const handleDocUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docName.trim() || !docContent.trim() || !onUploadDoc) return;
    setIsUploadingDoc(true);
    const ok = await onUploadDoc({
      fileName: docName.trim(),
      category: docCategory,
      textContent: docContent.trim()
    });
    setIsUploadingDoc(false);
    if (ok) {
      setDocName('');
      setDocContent('');
      showToast('success', 'Document text extracted and indexed into RAG store.');
    } else {
      showToast('error', 'Failed to upload document.');
    }
  };

  const handleFileRead = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDocName(file.name);
    const reader = new FileReader();
    reader.onload = ev => {
      const text = ev.target?.result;
      if (typeof text === 'string') {
        setDocContent(text.slice(0, 12000));
      }
    };
    reader.readAsText(file);
  };

  const filteredKnowledge = customKnowledge.filter(k => {
    const q = searchQuery.toLowerCase().trim();
    return !q || k.title.toLowerCase().includes(q) || k.content.toLowerCase().includes(q) || k.category.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-1">
            <span>AI Counselor & Website Content CMS</span>
            <span aria-hidden="true">·</span>
            <span>{stories.length} Logo Live Stories</span>
            <span aria-hidden="true">·</span>
            <span>{faqs.length} FAQs</span>
            <span aria-hidden="true">·</span>
            <span>{customKnowledge.length} RAG Entries</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Logo Live Stories, AI Chat & Website Content
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Upload and manage top-left UniKhoj LIVE logo stories, AI assistant welcome messages, FAQs, and RAG documents.
          </p>
        </div>

        <div className="bg-slate-100 p-1 rounded-lg flex flex-wrap items-center gap-1 text-xs font-semibold">
          <button
            type="button"
            data-testid="cms-subtab-stories"
            onClick={() => setActiveSubTab('stories')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'stories' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-orange-600" />
            <span>Logo Live Stories ({stories.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('ai_website')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'ai_website' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5 text-orange-600" />
            <span>AI Welcome & Banners</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('faqs')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'faqs' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
            <span>Website FAQs ({faqs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('rag')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'rag' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
            <span>RAG Knowledge ({customKnowledge.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('docs')}
            className={`px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer ${
              activeSubTab === 'docs' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-purple-600" />
            <span>Brochures ({uploadedDocs.length})</span>
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`p-3 rounded-xl border flex items-center gap-2 text-xs font-medium ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {/* SUBTAB 0: TOP-LEFT LOGO LIVE STORIES MANAGEMENT */}
      {activeSubTab === 'stories' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Top-Left "UniKhoj • LIVE" Logo Stories ({stories.length})
                </h2>
                <p className="text-[11px] text-slate-500">
                  Add, edit, or delete full-screen story slides (image, title, text & CTA link) that play when students tap the top-left UniKhoj LIVE logo.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="cms-preview-logo-stories-btn"
                disabled={stories.length === 0}
                onClick={() => window.dispatchEvent(new CustomEvent('unikhoj:open-story', { detail: { storyIndex: 0 } }))}
                className="px-3 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                <Play className="w-3.5 h-3.5 text-orange-500 fill-current" />
                <span>Preview Logo Stories</span>
              </button>

              {effectiveCanEdit && (
                <button
                  type="button"
                  data-testid="cms-add-story-btn"
                  onClick={() => setEditingStory(null)}
                  className="px-3.5 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add New Story</span>
                </button>
              )}
            </div>
          </div>

          {stories.length === 0 ? (
            <div
              data-testid="cms-stories-empty-state"
              className="py-10 px-4 text-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 space-y-2.5"
            >
              <p className="text-sm font-bold text-slate-800">No Live Stories Active</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                The navbar LIVE badge is automatically hidden while 0 stories are published. Add a story anytime to activate Live Stories immediately.
              </p>
              {effectiveCanEdit && (
                <button
                  type="button"
                  data-testid="cms-add-first-story-btn"
                  onClick={() => setEditingStory(null)}
                  className="mt-1 px-4 py-2 rounded-lg bg-[#F97316] hover:bg-[#EA580C] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add First Live Story</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {stories.map((st, idx) => (
                <div
                  key={st.id}
                  data-testid={`cms-story-card-${st.id}`}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50 flex flex-col justify-between group hover:border-orange-300 transition-all"
                >
                  <div>
                    <div className="relative h-36 bg-slate-900 overflow-hidden">
                      {st.imageUrl?.trim() ? (
                        <img
                          src={st.imageUrl}
                          alt={st.title}
                          className="w-full h-full object-cover opacity-80 group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : null}
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-orange-500 text-white text-[10px] font-black uppercase tracking-wider">
                          {st.tag || st.badge || 'LIVE'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-bold">
                          {st.durationSeconds || 5}s
                        </span>
                      </div>
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                        <div className="text-xs font-extrabold leading-snug truncate">{st.title}</div>
                        <div className="text-[10px] text-slate-300 truncate">
                          {st.author || 'UniKhoj Desk'}
                          {st.createdAt ? ` · ${new Date(st.createdAt).toLocaleDateString()}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="p-3 space-y-1.5 text-xs">
                      <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
                        {st.slides?.[0]?.text || st.description || st.subtitle}
                      </p>
                      {(st.slides?.[0]?.ctaText || st.ctaText) && (
                        <div className="text-[10px] font-bold text-blue-700 truncate">
                          CTA: {st.slides?.[0]?.ctaText || st.ctaText}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 bg-white border-t border-slate-200/80 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => window.dispatchEvent(new CustomEvent('unikhoj:open-story', { detail: { storyIndex: idx } }))}
                      className="text-[11px] font-bold text-slate-600 hover:text-slate-900 flex items-center gap-1 cursor-pointer"
                    >
                      <Play className="w-3 h-3 text-orange-500 fill-current" />
                      <span>Preview</span>
                    </button>

                    {effectiveCanEdit && (
                      <div className="flex items-center gap-1.5">
                        {confirmDeleteStoryId === st.id ? (
                          <>
                            <button
                              type="button"
                              data-testid={`cms-confirm-delete-story-${st.id}`}
                              disabled={deletingStoryId === st.id}
                              onClick={async () => {
                                setDeletingStoryId(st.id);
                                const res = await deleteStory(st.id);
                                setDeletingStoryId(null);
                                setConfirmDeleteStoryId(null);
                                if (res.success) {
                                  showToast('success', `Permanently removed "${st.title}" from Live Stories.`);
                                } else {
                                  showToast('error', res.error || 'Failed to delete story.');
                                }
                              }}
                              className="px-2 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              {deletingStoryId === st.id ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteStoryId(null)}
                              className="px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              data-testid={`cms-edit-story-${st.id}`}
                              onClick={() => setEditingStory(st)}
                              className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`cms-delete-story-${st.id}`}
                              onClick={() => setConfirmDeleteStoryId(st.id)}
                              className="p-1.5 rounded-md bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 cursor-pointer"
                              title={`Delete "${st.title}"`}
                              aria-label={`Delete story ${st.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 1: AI ASSISTANT WELCOME & WEBSITE ANNOUNCEMENTS */}
      {activeSubTab === 'ai_website' && (
        <form onSubmit={handleSaveAiAndWebsiteContent} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Sparkles className="w-4 h-4 text-orange-500" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  UniKhoj AI Welcome Message & Approved Guidance Content
                </h2>
                <p className="text-[11px] text-slate-500">
                  Customize the greeting and approved counselor facts shown in UniKhoj AI Chat (no API keys or private system prompts exposed).
                </p>
              </div>
            </div>

            {/* AI Assistant Feature Toggles & Gemini Model Selection */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-800">AI Assistant Features &amp; Model Controls</div>
                  <div className="text-[11px] text-slate-500">
                    Controls sync live with the public UniKhoj AI Counselor and backend endpoints.
                  </div>
                </div>
                <div className="sm:w-64 shrink-0">
                  <label htmlFor="ai-model-select" className="sr-only">
                    Active Gemini Model
                  </label>
                  <select
                    id="ai-model-select"
                    disabled={!effectiveCanEdit}
                    value={aiModel}
                    onChange={(e) => setAiModel(e.target.value as AiAssistantModelId)}
                    className="w-full py-1.5 px-2.5 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Recommended)</option>
                    <option value="gemini-3.5-flash-lite">Gemini 3.5 Flash-Lite (Fast)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <label className="flex items-center gap-2 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!effectiveCanEdit}
                    checked={aiAssistantEnabled}
                    onChange={(e) => setAiAssistantEnabled(e.target.checked)}
                    className="rounded text-orange-600"
                  />
                  <span className="font-semibold text-slate-700">Enable AI Counselor Chat</span>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!effectiveCanEdit}
                    checked={aiRagEnabled}
                    onChange={(e) => setAiRagEnabled(e.target.checked)}
                    className="rounded text-orange-600"
                  />
                  <span className="font-semibold text-slate-700">Enable Verified RAG Base</span>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!effectiveCanEdit}
                    checked={aiFeeCalculatorEnabled}
                    onChange={(e) => setAiFeeCalculatorEnabled(e.target.checked)}
                    className="rounded text-orange-600"
                  />
                  <span className="font-semibold text-slate-700">Enable Fee Calculator Tab</span>
                </label>
              </div>
            </div>

            <div>
              <label htmlFor="ai-welcome-textarea" className="block text-xs font-bold text-slate-700 mb-1">
                AI Assistant Welcome Message
              </label>
              <textarea
                id="ai-welcome-textarea"
                rows={5}
                disabled={!effectiveCanEdit}
                value={aiWelcome}
                onChange={e => setAiWelcome(e.target.value)}
                className="w-full p-3 text-xs border border-slate-300 rounded-lg bg-slate-50 focus:bg-white font-mono leading-relaxed"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Approved Counselor Policy Notes
              </label>
              {guidanceNotes.map((note, idx) => (
                <div key={idx} className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                  <span>• {note}</span>
                  {canManageContent && (
                    <button
                      type="button"
                      onClick={() => setGuidanceNotes(guidanceNotes.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-600 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}

              {canManageContent && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newGuidanceNote}
                    onChange={e => setNewGuidanceNote(e.target.value)}
                    placeholder="Add approved guidance rule for students..."
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newGuidanceNote.trim()) return;
                      setGuidanceNotes([...guidanceNotes, newGuidanceNote.trim()]);
                      setNewGuidanceNote('');
                    }}
                    className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4 h-fit">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Megaphone className="w-4 h-4 text-blue-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Website Announcements & Office Info
                </h2>
                <p className="text-[11px] text-slate-500">
                  Manage homepage announcement text, tagline, and support desk hours.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Announcement Banner Text
              </label>
              <textarea
                rows={2}
                disabled={!canManageContent}
                value={bannerText}
                onChange={e => setBannerText(e.target.value)}
                className="w-full p-2.5 text-xs border border-slate-300 rounded-lg"
              />
              <label className="flex items-center gap-2 mt-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageContent}
                  checked={bannerActive}
                  onChange={e => setBannerActive(e.target.checked)}
                  className="rounded text-orange-600"
                />
                <span>Display Announcement Active</span>
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Brand Tagline</label>
              <input
                type="text"
                disabled={!canManageContent}
                value={heroTagline}
                onChange={e => setHeroTagline(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Birgunj Head Office Support Hours
              </label>
              <input
                type="text"
                disabled={!canManageContent}
                value={officeHours}
                onChange={e => setOfficeHours(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            {canManageContent && (
              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save AI & Website Content</span>
              </button>
            )}
          </div>
        </form>
      )}

      {/* SUBTAB 2: WEBSITE FAQS */}
      {activeSubTab === 'faqs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {canManageContent && (
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-xs h-fit space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Add New Website FAQ</h2>
              <form onSubmit={handleAddFaq} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Category</label>
                  <select
                    value={faqCategory}
                    onChange={e => setFaqCategory(e.target.value)}
                    className="w-full py-2 px-3 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="Admissions & Scholarships">Admissions & Scholarships</option>
                    <option value="Border & Transit">Border & Transit</option>
                    <option value="Equivalence & NOC">Equivalence & NOC</option>
                    <option value="Hostel & Fees">Hostel & Fees</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Question *</label>
                  <input
                    type="text"
                    required
                    value={faqQuestion}
                    onChange={e => setFaqQuestion(e.target.value)}
                    placeholder="e.g., Is NEET mandatory for B.Sc Nursing in India?"
                    className="w-full py-2 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Verified Answer *</label>
                  <textarea
                    rows={4}
                    required
                    value={faqAnswer}
                    onChange={e => setFaqAnswer(e.target.value)}
                    placeholder="Provide clear, accurate answer..."
                    className="w-full py-2 px-3 border border-slate-300 rounded-lg"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add FAQ Item</span>
                </button>
              </form>
            </div>
          )}

          <div className={canManageContent ? 'lg:col-span-7 space-y-3' : 'lg:col-span-12 space-y-3'}>
            {faqs.map(item => (
              <div key={item.id} className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                      {item.category}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-0.5">{item.question}</h3>
                  </div>
                  {canManageContent && (
                    <button
                      type="button"
                      onClick={() => handleDeleteFaq(item.id)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">{item.answer}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBTAB 3: RAG KNOWLEDGE BASE */}
      {activeSubTab === 'rag' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {canManageContent && (
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-xs h-fit space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-orange-500" />
                <h2 className="text-sm font-bold text-slate-900">Add Verified Knowledge Entry</h2>
              </div>

              <form onSubmit={handleKnowledgeSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={kCategory}
                    onChange={e => setKCategory(e.target.value)}
                    className="w-full py-2 px-3 border border-slate-300 rounded-lg bg-white text-slate-900"
                  >
                    <option value="Scholarship Policy">Scholarship Policy (COMPEX / ICCR / SAARC)</option>
                    <option value="Equivalence & Visas">TU / NEB Equivalence & Border Rules</option>
                    <option value="Admission Requirements">Admission & Eligibility Cutoffs</option>
                    <option value="Campus & Hostel">Campus Life, Mess & Safety</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Topic Title *</label>
                  <input
                    type="text"
                    required
                    value={kTitle}
                    onChange={e => setKTitle(e.target.value)}
                    placeholder="e.g., COMPEX 2026 Age & Subject Requirements"
                    className="w-full py-2 px-3 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Verified Factual Content *</label>
                  <textarea
                    rows={5}
                    required
                    value={kContent}
                    onChange={e => setKContent(e.target.value)}
                    placeholder="Provide clear facts, fee numbers, or document checklists..."
                    className="w-full py-2 px-3 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingK}
                  className="w-full py-2.5 px-4 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isSubmittingK ? 'Indexing...' : 'Index into AI Knowledge Base'}</span>
                </button>
              </form>
            </div>
          )}

          <div className={canManageContent ? 'lg:col-span-7 space-y-4' : 'lg:col-span-12 space-y-4'}>
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search custom knowledge entries..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="divide-y divide-slate-100">
                {filteredKnowledge.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 text-xs">
                    <p className="font-semibold text-slate-700">No custom RAG knowledge items added yet.</p>
                  </div>
                ) : (
                  filteredKnowledge.map(k => (
                    <div key={k.id} className="py-3.5 space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-bold text-orange-600 uppercase tracking-wider">
                            {k.category}
                          </span>
                          <h3 className="text-sm font-bold text-slate-900">{k.title}</h3>
                        </div>
                        {canManageContent && onDeleteKnowledge && (
                          <button
                            type="button"
                            onClick={() => onDeleteKnowledge(k.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">{k.content}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: DOCUMENT UPLOADS */}
      {activeSubTab === 'docs' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {canManageContent && (
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-xs h-fit space-y-4">
              <div className="flex items-center gap-2">
                <Upload className="w-4 h-4 text-orange-500" />
                <h2 className="text-sm font-bold text-slate-900">Upload & Extract Brochure / Circular</h2>
              </div>

              <form onSubmit={handleDocUploadSubmit} className="space-y-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Select Text / Markdown File</label>
                  <input
                    type="file"
                    accept=".txt,.md,.csv,.json"
                    onChange={handleFileRead}
                    className="w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Document Name *</label>
                  <input
                    type="text"
                    required
                    value={docName}
                    onChange={e => setDocName(e.target.value)}
                    placeholder="e.g., VIT_SAARC_Fee_Structure_2026.txt"
                    className="w-full py-2 px-3 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Extracted Text Content *</label>
                  <textarea
                    rows={5}
                    required
                    value={docContent}
                    onChange={e => setDocContent(e.target.value)}
                    placeholder="Paste brochure text, fee structure, or circular content..."
                    className="w-full py-2 px-3 border border-slate-300 rounded-lg text-slate-900 font-mono text-[11px]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isUploadingDoc}
                  className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-4 h-4" />
                  <span>{isUploadingDoc ? 'Processing...' : 'Upload & Index Document'}</span>
                </button>
              </form>
            </div>
          )}

          <div className={canManageContent ? 'lg:col-span-7' : 'lg:col-span-12'}>
            <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h2 className="text-sm font-bold text-slate-900">Indexed Reference Documents</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {uploadedDocs.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 text-xs">
                    No custom reference documents uploaded yet.
                  </div>
                ) : (
                  uploadedDocs.map(doc => (
                    <div key={doc.id} className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50">
                      <div>
                        <div className="text-xs font-bold text-slate-900">{doc.name}</div>
                        <div className="text-[11px] text-slate-500">
                          {doc.category} · {(doc.sizeBytes / 1024).toFixed(1)} KB
                        </div>
                      </div>
                      {canManageContent && onDeleteDoc && (
                        <button
                          type="button"
                          onClick={() => onDeleteDoc(doc.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Admin CMS Story Edit / Add Modal */}
      {editingStory !== undefined && (
        <StoryEditModal
          isOpen={true}
          onClose={() => setEditingStory(undefined)}
          story={editingStory}
          onSave={async (saved) => {
            if (editingStory) {
              const res = await updateStory(saved);
              if (res.success) {
                showToast('success', `Updated live story "${saved.title}".`);
              } else {
                showToast('error', res.error || 'Failed to update story.');
              }
            } else {
              const res = await addStory(saved);
              if (res.success) {
                showToast('success', `Published new live story "${saved.title}".`);
              } else {
                showToast('error', res.error || 'Failed to publish story.');
              }
            }
            setEditingStory(undefined);
          }}
          onDelete={async (id) => {
            const res = await deleteStory(id);
            if (res.success) {
              showToast('success', 'Story permanently deleted from Live Stories.');
            } else {
              showToast('error', res.error || 'Failed to delete story.');
            }
            setEditingStory(undefined);
          }}
        />
      )}
    </div>
  );
};
