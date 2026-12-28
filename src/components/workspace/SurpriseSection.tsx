import { useEffect, useState } from 'react';
import { Bookmark, Loader2, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/format';
import { EVENT_CATEGORIES, type EventCategory, type SavedIdeaDoc } from '../../lib/types';

interface SurpriseConcept {
  uniqueTheme: string;
  decorationConcept: string;
  activities: string[];
  dressCode: string;
  music: string;
  specialExperiences: string[];
}

export function SurpriseSection() {
  const [category, setCategory] = useState<EventCategory>('Farewell Party');
  const [audienceType, setAudienceType] = useState('College seniors and friends');
  const [budget, setBudget] = useState(200000);
  const [idea, setIdea] = useState<SurpriseConcept | null>(null);
  const [savedIdeas, setSavedIdeas] = useState<SavedIdeaDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest<{ ideas: SavedIdeaDoc[] }>('/api/ideas')
      .then((res) => setSavedIdeas(res.ideas))
      .catch(() => {});
  }, []);

  async function handleGenerate() {
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ idea: SurpriseConcept }>('/api/ai/surprise-me', {
        method: 'POST',
        body: { category, audienceType, budget },
      });
      setIdea(res.idea);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate a surprise idea.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!idea) return;
    setSaving(true);
    try {
      const res = await apiRequest<{ idea: SavedIdeaDoc }>('/api/ideas', {
        method: 'POST',
        body: { category, audienceType, budget, ...idea },
      });
      setSavedIdeas((prev) => [res.idea, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save idea.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSaved(id: string) {
    try {
      await apiRequest(`/api/ideas/${id}`, { method: 'DELETE' });
      setSavedIdeas((prev) => prev.filter((item) => item.id !== id));
    } catch {
      // Ignore transient error
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">Surprise Me</h1>
        <p className="text-sm text-[#1A1614]/70 mt-1">
          Break away from standard templates with unexpected, budget-realistic event concepts.
        </p>
      </div>

      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6 grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as EventCategory)}
            className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
          >
            {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Audience</label>
          <input
            value={audienceType}
            onChange={(e) => setAudienceType(e.target.value)}
            className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Budget (₹)</label>
          <input
            type="number"
            min={5000}
            step={10000}
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm font-mono tabular-nums"
          />
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : idea ? <RefreshCw className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
          {idea ? 'Surprise Again' : 'Surprise Me'}
        </button>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      {idea && (
        <div className="bg-[#FFFFFF] border border-[#1A1614]/15 rounded-xl overflow-hidden">
          <div className="bg-[#1A1614] text-[#FFFCF4] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#E6C792] mb-1">
                {category} · {formatINR(budget)}
              </p>
              <h2 className="font-display text-2xl font-semibold">{idea.uniqueTheme}</h2>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FFFCF4] text-[#1A1614] text-xs font-semibold hover:bg-[#E6C792] transition-colors shrink-0 cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bookmark className="w-3.5 h-3.5" />}
              Save Idea
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-xs font-semibold text-[#941C50] mb-1.5">Decoration Concept</h3>
              <p className="text-sm text-[#1A1614]/85 leading-relaxed">{idea.decorationConcept}</p>
              <h3 className="text-xs font-semibold text-[#941C50] mt-5 mb-1.5">Dress Code</h3>
              <p className="text-sm text-[#1A1614]/85">{idea.dressCode}</p>
              <h3 className="text-xs font-semibold text-[#941C50] mt-5 mb-1.5">Music Direction</h3>
              <p className="text-sm text-[#1A1614]/85">{idea.music}</p>
            </div>
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-[#941C50] mb-2">Activities</h3>
                <ul className="space-y-1.5 text-sm text-[#1A1614]/85">
                  {idea.activities.map((act, i) => <li key={i}>• {act}</li>)}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#941C50] mb-2">Special Experiences</h3>
                <ul className="space-y-1.5 text-sm text-[#1A1614]/85">
                  {idea.specialExperiences.map((exp, i) => <li key={i}>• {exp}</li>)}
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Saved Ideas Library */}
      <div>
        <h2 className="font-display text-xl font-semibold text-[#1A1614] mb-3">Saved Concepts</h2>
        {savedIdeas.length === 0 ? (
          <p className="text-sm text-[#1A1614]/60 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6">
            Ideas you bookmark will be saved here for future events.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {savedIdeas.map((item) => (
              <div key={item.id} className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-[#941C50]">{item.category} · {formatINR(item.budget)}</p>
                      <h3 className="font-display text-lg font-semibold text-[#1A1614] mt-0.5">{item.uniqueTheme}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSaved(item.id)}
                      className="p-1 text-[#1A1614]/50 hover:text-[#A50E0E] cursor-pointer"
                      aria-label="Delete saved idea"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-xs text-[#1A1614]/75 mt-2 leading-relaxed">{item.decorationConcept}</p>
                </div>
                <p className="text-xs text-[#1A1614]/60 mt-3 pt-2 border-t border-[#1A1614]/8">
                  Dress: {item.dressCode}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
