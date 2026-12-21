import React, { useEffect, useState } from 'react';
import { GitCompare, Plus, Trash2, Star, Save, Loader2, ArrowUp, ArrowDown } from 'lucide-react';
import type { University } from '../../../types/index.ts';
import type { CompareAttributeConfig, ComparePairConfig } from '../../../utils/adminV2.ts';

interface CompareDatasetManagerProps {
  universities: University[];
  adminToken: string | null;
  onToast: (message: string, type?: 'success' | 'error') => void;
}

export const CompareDatasetManager: React.FC<CompareDatasetManagerProps> = ({
  universities,
  adminToken,
  onToast
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [pairs, setPairs] = useState<ComparePairConfig[]>([]);
  const [attributes, setAttributes] = useState<CompareAttributeConfig[]>([]);

  const [newLabel, setNewLabel] = useState('');
  const [leftId, setLeftId] = useState('');
  const [rightId, setRightId] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch('/api/admin/settings', {
          credentials: 'include',
          cache: 'no-store',
          headers: adminToken ? { 'x-admin-token': adminToken } : {}
        });
        const data = await res.json().catch(() => null);
        if (active && res.ok && data?.settings) {
          setPairs(Array.isArray(data.settings.compare_featured_pairs) ? data.settings.compare_featured_pairs : []);
          setAttributes(Array.isArray(data.settings.compare_attributes) ? data.settings.compare_attributes : []);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [adminToken]);

  const handleSave = async (nextPairs = pairs, nextAttrs = attributes) => {
    setSaving(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(adminToken ? { 'x-admin-token': adminToken } : {})
        },
        body: JSON.stringify({
          compare_featured_pairs: nextPairs,
          compare_attributes: nextAttrs
        })
      });
      if (res.ok) {
        onToast('Comparison dataset configuration saved');
      } else {
        onToast('Failed to save comparison settings', 'error');
      }
    } catch {
      onToast('Network error while saving comparison settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddPair = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leftId || !rightId || leftId === rightId) {
      onToast('Select two distinct universities to pair', 'error');
      return;
    }
    const leftUni = universities.find((u) => u.id === leftId);
    const rightUni = universities.find((u) => u.id === rightId);
    const label = newLabel.trim() || `${leftUni?.name || leftId} vs ${rightUni?.name || rightId}`;
    const nextPairs: ComparePairConfig[] = [
      {
        id: `pair-${Date.now()}`,
        label,
        leftUniversityId: leftId,
        rightUniversityId: rightId,
        isFeatured: true
      },
      ...pairs
    ];
    setPairs(nextPairs);
    setNewLabel('');
    setLeftId('');
    setRightId('');
    void handleSave(nextPairs, attributes);
  };

  const togglePairFeatured = (id: string) => {
    const next = pairs.map((p) => (p.id === id ? { ...p, isFeatured: !p.isFeatured } : p));
    setPairs(next);
  };

  const removePair = (id: string) => {
    const next = pairs.filter((p) => p.id !== id);
    setPairs(next);
    void handleSave(next, attributes);
  };

  const toggleAttr = (id: string) => {
    setAttributes((prev) => prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)));
  };

  const updateAttrWeight = (id: string, delta: number) => {
    setAttributes((prev) =>
      prev.map((a) => (a.id === id ? { ...a, weight: Math.min(10, Math.max(1, a.weight + delta)) } : a))
    );
  };

  const uniLabel = (id: string) => universities.find((u) => u.id === id)?.name || id;

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-24 rounded-xl bg-slate-100 border border-slate-200" />
        <div className="h-44 rounded-xl bg-slate-100 border border-slate-200" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <GitCompare className="w-4 h-4 text-slate-600" />
            Compare Universities Configuration
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Curate featured comparison pairs and control side-by-side matrix attributes and weights.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition disabled:opacity-50 cursor-pointer"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          Save Changes
        </button>
      </div>

      {/* Add Featured Comparison Pair */}
      <form
        onSubmit={handleAddPair}
        className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3 space-y-1">
          <label className="text-[11px] font-medium text-slate-600">Left University</label>
          <select
            value={leftId}
            onChange={(e) => setLeftId(e.target.value)}
            className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          >
            <option value="">Select university...</option>
            {universities.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3 space-y-1">
          <label className="text-[11px] font-medium text-slate-600">Right University</label>
          <select
            value={rightId}
            onChange={(e) => setRightId(e.target.value)}
            className="w-full h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          >
            <option value="">Select university...</option>
            {universities.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-4 space-y-1">
          <label className="text-[11px] font-medium text-slate-600">Custom Label (Optional)</label>
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="e.g. Top Engineering Value Battle"
            className="w-full h-9 rounded-lg border border-slate-200 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
          />
        </div>

        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full h-9 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-slate-800 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Pair
          </button>
        </div>
      </form>

      {/* Featured Pairs Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-800">Featured Comparison Pairs ({pairs.length})</span>
        </div>
        {pairs.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">No featured comparison pairs configured yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {pairs.map((pair) => (
              <div key={pair.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">{pair.label}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {uniLabel(pair.leftUniversityId)} <span className="mx-1 text-slate-300">vs</span>{' '}
                    {uniLabel(pair.rightUniversityId)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => togglePairFeatured(pair.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition cursor-pointer ${
                      pair.isFeatured
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-slate-50 text-slate-600 border-slate-200'
                    }`}
                  >
                    <Star className={`w-3 h-3 ${pair.isFeatured ? 'fill-amber-500 text-amber-500' : ''}`} />
                    {pair.isFeatured ? 'Featured' : 'Standard'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removePair(pair.id)}
                    aria-label="Remove pair"
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Comparison Matrix Attributes */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <span className="text-xs font-semibold text-slate-800">Comparison Matrix Attributes & Weights</span>
        </div>
        <div className="divide-y divide-slate-100">
          {attributes.map((attr) => (
            <div key={attr.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => toggleAttr(attr.id)}
                  className={`w-9 h-5 rounded-full transition relative shrink-0 cursor-pointer ${
                    attr.enabled ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                  aria-label={`Toggle ${attr.label}`}
                >
                  <span
                    className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${
                      attr.enabled ? 'left-4' : 'left-0.5'
                    }`}
                  />
                </button>
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 truncate">{attr.label}</p>
                  <p className="text-[11px] text-slate-400 font-mono">{attr.key}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500 mr-1">Weight:</span>
                <button
                  type="button"
                  onClick={() => updateAttrWeight(attr.id, -1)}
                  className="p-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                >
                  <ArrowDown className="w-3 h-3" />
                </button>
                <span className="w-6 text-center font-semibold text-slate-800 tabular-nums">{attr.weight}</span>
                <button
                  type="button"
                  onClick={() => updateAttrWeight(attr.id, 1)}
                  className="p-1 rounded border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
                >
                  <ArrowUp className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
