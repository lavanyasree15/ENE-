import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Pencil, Plus, RotateCcw, Sparkles, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatINR, formatShortDate } from '../../lib/format';
import {
  EVENT_CATEGORIES,
  type BudgetAllocationItem,
  type BudgetPlanDoc,
  type EventCategory,
  type EventDoc,
  type EventStatus,
} from '../../lib/types';

interface EventsSectionProps {
  events: EventDoc[];
  selectedEventId: string;
  presetCategory?: EventCategory;
  defaultLocation?: string;
  defaultLanguage?: 'English' | 'Telugu' | 'Hindi' | 'Tamil' | 'Kannada';
  onClearPreset?: () => void;
  onSelectEvent: (event: EventDoc) => void;
  onEventCreatedForAI?: (payload: { event: EventDoc; budget: BudgetPlanDoc | null }) => void;
  onChanged: () => Promise<void>;
}

const THEME_OPTIONS = [
  'Warm Lanterns & Coastal',
  'Royal Heritage & Brass',
  'Minimalist Modern',
  'Garden Botanical',
  'Twilight Courtyard',
  'Festive Campus Neon',
  'Vintage Retro Classic',
  'Pastel Floral Elegance',
  'Luxury Black & Gold',
  'Traditional Cultural',
  'Boho Candlelit Lounge',
  'Surprise Me (AI Choice)',
];

const BUDGET_SPLITS: Array<{
  key: BudgetAllocationItem['category'];
  label: string;
  pct: number;
  color: string;
}> = [
  { key: 'Food & Catering', label: 'Food & Catering', pct: 30, color: '#941C50' },
  { key: 'Venue', label: 'Venue & Power', pct: 22, color: '#1A1614' },
  { key: 'Decoration', label: 'Decoration & Light', pct: 18, color: '#C59E5B' },
  { key: 'Entertainment', label: 'Entertainment & Sound', pct: 16, color: '#A46C6A' },
  { key: 'Photography', label: 'Photography & Media', pct: 9, color: '#6E5F58' },
  { key: 'Miscellaneous', label: 'Contingency Reserve', pct: 5, color: '#D7C7B7' },
];

function computeActiveBudgetSplits(
  excludedKeys: BudgetAllocationItem['category'][]
): Array<{
  key: BudgetAllocationItem['category'];
  label: string;
  pct: number;
  color: string;
}> {
  const active = BUDGET_SPLITS.filter((item) => !excludedKeys.includes(item.key));
  if (active.length === 0) return [];
  const rawTotal = active.reduce((sum, item) => sum + item.pct, 0) || 1;
  const exact = active.map((item) => (item.pct / rawTotal) * 100);
  const floored = exact.map((v) => Math.floor(v));
  let remainder = 100 - floored.reduce((sum, v) => sum + v, 0);
  const order = exact
    .map((v, idx) => ({ idx, frac: v - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < order.length && remainder > 0; i++) {
    floored[order[i].idx] += 1;
    remainder -= 1;
  }
  return active.map((item, idx) => ({ ...item, pct: floored[idx] }));
}

const CATEGORY_DEFAULTS: Partial<
  Record<
    EventCategory,
    {
      guests: number;
      capacity: number;
      budget: number;
      audience: string;
      theme: string;
      placeholder: string;
    }
  >
> = {
  Wedding: {
    guests: 300,
    capacity: 400,
    budget: 450000,
    audience: 'Family, relatives & friends',
    theme: 'Royal Heritage & Brass',
    placeholder: 'e.g. Ananya & Rohan Wedding',
  },
  Birthday: {
    guests: 80,
    capacity: 120,
    budget: 85000,
    audience: 'Family & close friends',
    theme: 'Pastel Floral Elegance',
    placeholder: "e.g. Aarav's 25th Birthday",
  },
  'College Fest': {
    guests: 500,
    capacity: 750,
    budget: 180000,
    audience: 'Students, faculty & guests',
    theme: 'Festive Campus Neon',
    placeholder: 'e.g. Spring Cultural Fest 2027',
  },
  'Farewell Party': {
    guests: 160,
    capacity: 220,
    budget: 120000,
    audience: 'Graduating batch & faculty',
    theme: 'Boho Candlelit Lounge',
    placeholder: 'e.g. Class of 2027 Farewell Evening',
  },
  Workshop: {
    guests: 60,
    capacity: 90,
    budget: 65000,
    audience: 'Learners, mentors & participants',
    theme: 'Minimalist Modern',
    placeholder: 'e.g. Design & AI Weekend Workshop',
  },
  'Corporate Event': {
    guests: 200,
    capacity: 280,
    budget: 260000,
    audience: 'Team members, clients & speakers',
    theme: 'Luxury Black & Gold',
    placeholder: 'e.g. Annual Leadership Summit 2027',
  },
  Conference: {
    guests: 250,
    capacity: 350,
    budget: 280000,
    audience: 'Delegates, speakers & sponsors',
    theme: 'Minimalist Modern',
    placeholder: 'e.g. Tech Innovators Conference',
  },
  'Cultural Gala': {
    guests: 220,
    capacity: 300,
    budget: 220000,
    audience: 'Community, performers & guests',
    theme: 'Traditional Cultural',
    placeholder: 'e.g. Annual Cultural Gala Night',
  },
};

const EMPTY_FORM = (
  category: EventCategory = 'Celebration',
  defaultLocation = 'Hyderabad',
  defaultLanguage: 'English' | 'Telugu' | 'Hindi' | 'Tamil' | 'Kannada' = 'English'
) => {
  const defaults = CATEGORY_DEFAULTS[category];
  return {
    name: '',
    category,
    date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
    startTime: '18:00',
    endTime: '22:00',
    venue: '',
    venueCapacity: defaults?.capacity ?? 250,
    expectedGuests: defaults?.guests ?? 150,
    budget: defaults?.budget ?? 200000,
    location: defaultLocation || 'Hyderabad',
    audienceType: defaults?.audience ?? 'Friends, family & colleagues',
    purpose: '',
    preferredLanguage: defaultLanguage,
    themePreferences: defaults?.theme ?? THEME_OPTIONS[0],
    status: 'Planning' as EventStatus,
  };
};

export function EventsSection({
  events,
  selectedEventId,
  presetCategory,
  defaultLocation,
  defaultLanguage,
  onClearPreset,
  onSelectEvent,
  onEventCreatedForAI,
  onChanged,
}: EventsSectionProps) {
  const [showForm, setShowForm] = useState(events.length === 0 || Boolean(presetCategory));
  const [formStep, setFormStep] = useState<1 | 2>(1);
  const [excludedBudgetKeys, setExcludedBudgetKeys] = useState<BudgetAllocationItem['category'][]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(() => EMPTY_FORM(presetCategory, defaultLocation, defaultLanguage));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const activeBudgetSplits = computeActiveBudgetSplits(excludedBudgetKeys);
  const removedBudgetSplits = BUDGET_SPLITS.filter((item) => excludedBudgetKeys.includes(item.key));
  const hasFoodCatering = !excludedBudgetKeys.includes('Food & Catering');

  const isPresetFlow = Boolean(presetCategory) && !editingId && showForm;
  const activePlaceholder =
    CATEGORY_DEFAULTS[form.category]?.placeholder ?? 'e.g. Annual Cultural Night 2027';

  function toggleRemoveBudgetKey(key: BudgetAllocationItem['category']) {
    setExcludedBudgetKeys((prev) => {
      if (prev.includes(key)) {
        return prev.filter((item) => item !== key);
      }
      // Keep at least one budget category active
      if (prev.length >= BUDGET_SPLITS.length - 1) return prev;
      return [...prev, key];
    });
  }

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM('Celebration', defaultLocation, defaultLanguage));
    setExcludedBudgetKeys([]);
    setFormStep(1);
    setShowForm(true);
    setError('');
  }

  function startEdit(evt: EventDoc) {
    setEditingId(evt.id);
    setForm({
      name: evt.name,
      category: evt.category,
      date: evt.date,
      startTime: evt.startTime || '18:00',
      endTime: evt.endTime,
      venue: evt.venue,
      venueCapacity: evt.venueCapacity,
      expectedGuests: evt.expectedGuests,
      budget: evt.budget,
      location: evt.location,
      audienceType: evt.audienceType,
      purpose: evt.purpose,
      preferredLanguage: evt.preferredLanguage,
      themePreferences: evt.themePreferences,
      status: evt.status,
    });
    setExcludedBudgetKeys([]);
    setFormStep(1);
    setShowForm(true);
    setError('');
  }

  function handleStepOneSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setFormStep(2);
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    try {
      const payload = {
        ...form,
        venueCapacity: Math.max(form.expectedGuests + 60, Math.round(form.expectedGuests * 1.25)),
      };
      const percentageOverrides =
        excludedBudgetKeys.length > 0
          ? Object.fromEntries(
              BUDGET_SPLITS.map((item) => {
                const kept = activeBudgetSplits.find((a) => a.key === item.key);
                return [item.key, kept ? kept.pct : 0];
              })
            )
          : undefined;

      if (editingId) {
        const res = await apiRequest<{ event: EventDoc }>(`/api/events/${editingId}`, {
          method: 'PATCH',
          body: payload,
        });
        if (percentageOverrides) {
          await apiRequest<{ budget: BudgetPlanDoc }>('/api/budgets/calculate', {
            method: 'POST',
            body: {
              eventId: res.event.id,
              category: res.event.category,
              totalBudget: payload.budget,
              expectedGuests: payload.expectedGuests,
              percentageOverrides,
              persist: true,
            },
          });
        }
        onSelectEvent(res.event);
      } else {
        const res = await apiRequest<{ event: EventDoc; budget: BudgetPlanDoc }>('/api/events', {
          method: 'POST',
          body: payload,
        });
        let finalBudget: BudgetPlanDoc | null = res.budget ?? null;
        if (percentageOverrides) {
          const calcRes = await apiRequest<{ budget: BudgetPlanDoc }>('/api/budgets/calculate', {
            method: 'POST',
            body: {
              eventId: res.event.id,
              category: res.event.category,
              totalBudget: payload.budget,
              expectedGuests: payload.expectedGuests,
              percentageOverrides,
              persist: true,
            },
          });
          finalBudget = calcRes.budget;
        }
        onSelectEvent(res.event);
        setShowForm(false);
        setFormStep(1);
        setExcludedBudgetKeys([]);
        setEditingId(null);
        if (presetCategory && onClearPreset) {
          onClearPreset();
        }
        await onChanged();
        if (onEventCreatedForAI) {
          onEventCreatedForAI({ event: res.event, budget: finalBudget });
        }
        return;
      }
      setShowForm(false);
      setFormStep(1);
      setExcludedBudgetKeys([]);
      setEditingId(null);
      if (presetCategory && onClearPreset) {
        onClearPreset();
      }
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiRequest(`/api/events/${id}`, { method: 'DELETE' });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete event.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            {isPresetFlow ? `${form.category} Planning` : 'Events'}
          </h1>
          <p className="text-sm text-[#1A1614]/70 mt-1">
            {isPresetFlow
              ? `Enter your ${form.category.toLowerCase()} details below to save it and unlock your AI planning workspace.`
              : 'Create, edit, and organize every celebration in your workspace.'}
          </p>
        </div>
        {!isPresetFlow && (
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-medium hover:bg-[#2E2724] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create Event
          </button>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>
      )}

      {showForm && formStep === 1 && (
        <form onSubmit={handleStepOneSubmit} className="bg-[#FFFFFF] border border-[#1A1614]/15 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#1A1614]/10">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#1A1614]">
                {editingId ? 'Edit Event Details' : isPresetFlow ? `${form.category} Details` : 'New Event'}
              </h2>
              <p className="text-xs text-[#5E544F] mt-0.5">Step 1 of 2 · Event details &amp; schedule</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setFormStep(1);
                if (presetCategory && onClearPreset) onClearPreset();
              }}
              className="p-1.5 text-[#1A1614]/60 hover:text-[#1A1614] cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Event Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={activePlaceholder}
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as EventCategory })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Start Time</label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">End Time</label>
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Venue</label>
              <input
                type="text"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Convention Hall / Courtyard"
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Location (City)</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Hyderabad, Telangana"
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Preferred Language</label>
              <select
                value={form.preferredLanguage}
                onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value as typeof form.preferredLanguage })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              >
                <option value="English">English</option>
                <option value="Telugu">Telugu</option>
                <option value="Hindi">Hindi</option>
                <option value="Tamil">Tamil</option>
                <option value="Kannada">Kannada</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Theme Preference</label>
              <select
                value={form.themePreferences || THEME_OPTIONS[0]}
                onChange={(e) => setForm({ ...form, themePreferences: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              >
                {form.themePreferences && !THEME_OPTIONS.includes(form.themePreferences) && (
                  <option value={form.themePreferences}>{form.themePreferences}</option>
                )}
                {THEME_OPTIONS.map((theme) => (
                  <option key={theme} value={theme}>{theme}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Audience Type</label>
              <input
                type="text"
                value={form.audienceType}
                onChange={(e) => setForm({ ...form, audienceType: e.target.value })}
                placeholder="Final-year students, extended family, engineering leaders..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Event Purpose</label>
              <textarea
                rows={2}
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                placeholder="What should guests remember when they leave?"
                className="w-full px-3.5 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setFormStep(1);
                if (presetCategory && onClearPreset) onClearPreset();
              }}
              className="px-4 py-2 rounded-lg border border-[#1A1614]/20 text-xs font-medium text-[#1A1614] hover:bg-[#FDF7E4]/60 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#941C50] text-[#FFFCF4] text-xs font-semibold hover:bg-[#AD2460] cursor-pointer"
            >
              Continue to Budget &amp; Guests
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      )}

      {showForm && formStep === 2 && (
        <section className="bg-[#FFFFFF] border border-[#1A1614]/15 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-[#1A1614]/10">
            <div>
              <p className="text-xs font-medium text-[#941C50]">
                Step 2 of 2 · {form.name || form.category}
              </p>
              <h2 className="font-display text-2xl font-semibold text-[#1A1614] tracking-tight mt-0.5">
                Estimate your celebration
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setFormStep(1);
                if (presetCategory && onClearPreset) onClearPreset();
              }}
              className="p-1.5 text-[#1A1614]/60 hover:text-[#1A1614] cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-5">
              <p className="text-xs text-[#5E544F] leading-relaxed">
                Slide budget and headcount to preview category allocations and per-guest costs directly inside your workspace.
              </p>

              <div className="space-y-5 bg-[#FFFCF4] p-5 rounded-2xl border border-[#1A1614]/10">
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <label htmlFor="event-budget-slider" className="font-medium text-[#1A1614]">
                      Total Event Budget
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-[#941C50]">
                      {formatINR(form.budget)}
                    </span>
                  </div>
                  <input
                    id="event-budget-slider"
                    type="range"
                    min={50000}
                    max={2500000}
                    step={25000}
                    value={Math.min(2500000, Math.max(50000, form.budget))}
                    onChange={(e) => setForm({ ...form, budget: Number(e.target.value) })}
                    className="ene-slider"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <label htmlFor="event-guests-slider" className="font-medium text-[#1A1614]">
                      Expected Guests
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-[#1A1614]">
                      {form.expectedGuests} guests
                    </span>
                  </div>
                  <input
                    id="event-guests-slider"
                    type="range"
                    min={30}
                    max={1000}
                    step={10}
                    value={Math.min(1000, Math.max(30, form.expectedGuests))}
                    onChange={(e) => {
                      const nextGuests = Number(e.target.value);
                      setForm({
                        ...form,
                        expectedGuests: nextGuests,
                        venueCapacity: Math.max(nextGuests + 60, Math.round(nextGuests * 1.25)),
                      });
                    }}
                    className="ene-slider"
                  />
                </div>

                <div className="pt-4 border-t border-[#1A1614]/10 flex items-center justify-between">
                  <span className="text-sm text-[#5E544F]">Estimated per guest</span>
                  <span className="font-mono tabular-nums text-lg font-semibold text-[#941C50]">
                    {formatINR(Math.round(form.budget / Math.max(1, form.expectedGuests)))}
                  </span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#FFFCF4]/60 p-6 rounded-2xl border border-[#1A1614]/10">
              <div className="flex items-start justify-between gap-4 mb-5 pb-3 border-b border-[#1A1614]/10">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#1A1614]">
                    Suggested Category Breakdown
                  </h3>
                  <p className="text-[11px] text-[#5E544F] mt-0.5">
                    Remove any category you don&apos;t need — remaining shares rebalance automatically.
                  </p>
                </div>
                <span className="font-mono text-xs text-[#5E544F] tabular-nums shrink-0 text-right">
                  100% allocated
                </span>
              </div>

              <div className="space-y-4">
                {activeBudgetSplits.map((row) => {
                  const amount = Math.round((form.budget * row.pct) / 100);
                  const canRemove = activeBudgetSplits.length > 1;
                  return (
                    <div key={row.key} className="group">
                      <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                        <span className="font-medium text-[#1A1614] truncate">{row.label}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono tabular-nums text-[#5E544F]">
                            {row.pct}% · {formatINR(amount)}
                          </span>
                          <button
                            type="button"
                            disabled={!canRemove}
                            onClick={() => toggleRemoveBudgetKey(row.key)}
                            title={canRemove ? `Remove ${row.label}` : 'Keep at least one category'}
                            aria-label={`Remove ${row.label}`}
                            className="p-1 rounded-md text-[#5E544F]/70 hover:text-[#941C50] hover:bg-[#F7E8EE] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#FDF7E4] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${row.pct}%`, maxWidth: '100%', backgroundColor: row.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {removedBudgetSplits.length > 0 && (
                <div className="mt-5 pt-4 border-t border-[#1A1614]/10 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-[#5E544F]">
                      Removed categories (click to add back)
                    </span>
                    <button
                      type="button"
                      onClick={() => setExcludedBudgetKeys([])}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#941C50] hover:text-[#AD2460] cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset all
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {removedBudgetSplits.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => toggleRemoveBudgetKey(item.key)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[#C59E5B]/50 bg-[#FFFFFF] text-xs font-medium text-[#1A1614] hover:border-[#941C50] hover:text-[#941C50] transition-colors cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {hasFoodCatering && (
                <div className="mt-6 pt-5 border-t border-[#1A1614]/10 flex items-center gap-2 text-xs text-[#5E544F]">
                  <Check className="w-4 h-4 text-[#941C50]" />
                  <span>Recommended catering buffer: {Math.ceil(form.expectedGuests * 1.12)} plates</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#1A1614]/10">
            <button
              type="button"
              onClick={() => setFormStep(1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#1A1614]/20 text-xs font-medium text-[#1A1614] hover:bg-[#FDF7E4]/60 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Details
            </button>

            <div className="flex flex-wrap items-center gap-3">
              {!editingId && (
                <span className="text-[11px] text-[#5E544F]">
                  Next: finalize decor matched to {form.category} &amp; {form.themePreferences || 'your theme'}
                </span>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#941C50] text-[#FFFCF4] text-xs font-semibold hover:bg-[#AD2460] disabled:opacity-60 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : !editingId ? (
                  <Sparkles className="w-3.5 h-3.5" />
                ) : null}
                {editingId ? 'Save Changes' : 'Save & Open DreamSpace AI'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Event Table */}
      {!isPresetFlow && (
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl overflow-hidden">
        {events.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#1A1614]/65">
            No events yet. Use the Create Event button above to add your first celebration.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A1614]/10 text-xs text-[#1A1614]/60 font-medium">
                  <th className="py-3.5 px-5">Event</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Guests</th>
                  <th className="py-3.5 px-4 text-right">Budget</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1614]/8 text-sm">
                {events.map((evt) => {
                  const isActive = evt.id === selectedEventId;
                  return (
                    <tr
                      key={evt.id}
                      onClick={() => onSelectEvent(evt)}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-[#F7E8EE]/30' : 'hover:bg-[#FFFCF4]/70'
                      }`}
                    >
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-[#1A1614]">{evt.name}</p>
                        <p className="text-xs text-[#1A1614]/60">{evt.category} · {evt.venue}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#1A1614]/80 whitespace-nowrap">
                        {formatShortDate(evt.date)}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-[#941C50] whitespace-nowrap">
                        {evt.status}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs">
                        {evt.expectedGuests}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-medium">
                        {formatINR(evt.budget)}
                      </td>
                      <td className="py-3.5 px-5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => startEdit(evt)}
                          className="p-1.5 text-[#1A1614]/65 hover:text-[#1A1614] cursor-pointer"
                          aria-label={`Edit ${evt.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(evt.id)}
                          className="p-1.5 text-[#1A1614]/55 hover:text-[#A50E0E] cursor-pointer ml-1"
                          aria-label={`Delete ${evt.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}
    </div>
  );
}
