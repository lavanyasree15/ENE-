import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarPlus,
  Check,
  Loader2,
  RotateCcw,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/format';
import {
  EVENT_CATEGORIES,
  type BudgetAllocationItem,
  type BudgetPlanDoc,
  type EventCategory,
  type EventDoc,
} from '../../lib/types';

interface BudgetSectionProps {
  event: EventDoc | null;
  events?: EventDoc[];
  initialBudget: BudgetPlanDoc | null;
  onBudgetSaved: (budget: BudgetPlanDoc) => void;
  onSelectEvent?: (eventId: string) => void;
  onEventCreated?: (event: EventDoc, budget: BudgetPlanDoc) => void;
  onOpenEvents?: () => void;
  onLoadStarter?: () => void;
  loadingStarter?: boolean;
}

const COLORS = ['#1A1614', '#941C50', '#C59E5B', '#E6C792', '#6E5F58', '#D7C7B7'];
const PRESETS = [
  { label: '₹1L', value: 100000 },
  { label: '₹2.5L', value: 250000 },
  { label: '₹5L', value: 500000 },
  { label: '₹10L', value: 1000000 },
  { label: '₹25L', value: 2500000 },
];

function defaultFutureDate(daysAhead = 45): string {
  const dt = new Date(Date.now() + daysAhead * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

export function BudgetSection({
  event,
  events = [],
  initialBudget,
  onBudgetSaved,
  onSelectEvent,
  onEventCreated,
  onOpenEvents,
  onLoadStarter,
  loadingStarter = false,
}: BudgetSectionProps) {
  const [previewCategory, setPreviewCategory] = useState<EventCategory>('Wedding');
  const [previewGuests, setPreviewGuests] = useState(120);
  const [totalBudget, setTotalBudget] = useState(event?.budget ?? 500000);
  const [plan, setPlan] = useState<BudgetPlanDoc | null>(initialBudget);
  const [actualMap, setActualMap] = useState<Record<string, number>>({});
  const [pctOverrides, setPctOverrides] = useState<Record<string, number>>({});
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');

  // Quick "Save as New Event" drawer state when modeling without an event
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newEventName, setNewEventName] = useState('');
  const [newEventDate, setNewEventDate] = useState(() => defaultFutureDate(45));
  const [newEventLocation, setNewEventLocation] = useState('Hyderabad');
  const [creatingEvent, setCreatingEvent] = useState(false);

  const requestSeq = useRef(0);

  const activeCategory: EventCategory = event?.category ?? previewCategory;
  const activeGuests = Math.max(1, event?.expectedGuests ?? previewGuests);
  const sliderMax = Math.max(3000000, Math.ceil((Math.max(event?.budget ?? 0, totalBudget) * 1.5) / 50000) * 50000);
  const hasCustomSplits = Object.keys(pctOverrides).length > 0;

  // Sync state whenever the selected event changes
  useEffect(() => {
    setSavedNotice(false);
    setError('');
    setPctOverrides({});
    if (event) {
      setTotalBudget(event.budget);
      setPlan(initialBudget);
      const map: Record<string, number> = {};
      if (initialBudget) {
        for (const a of initialBudget.allocations) map[a.category] = a.actualAmount;
      }
      setActualMap(map);
      setShowCreateForm(false);
    } else {
      setPlan(null);
      setActualMap({});
      setTotalBudget(500000);
    }
  }, [event?.id, initialBudget]);

  async function recalculate(
    nextBudget: number,
    nextActuals: Record<string, number>,
    nextPctOverrides: Record<string, number>,
    persist = false
  ) {
    const seq = ++requestSeq.current;
    if (persist) setSaving(true);
    else setCalculating(true);
    setError('');
    if (!persist) setSavedNotice(false);

    try {
      const res = await apiRequest<{ budget: BudgetPlanDoc }>('/api/budgets/calculate', {
        method: 'POST',
        body: {
          ...(event ? { eventId: event.id } : {}),
          category: activeCategory,
          totalBudget: nextBudget,
          expectedGuests: activeGuests,
          actualOverrides: nextActuals,
          ...(Object.keys(nextPctOverrides).length > 0
            ? { percentageOverrides: nextPctOverrides }
            : {}),
          persist: Boolean(event && persist),
        },
      });
      if (seq !== requestSeq.current && !persist) return;
      setPlan(res.budget);
      if (event && persist) {
        onBudgetSaved(res.budget);
        setSavedNotice(true);
      }
    } catch (err) {
      if (seq !== requestSeq.current && !persist) return;
      setError(err instanceof Error ? err.message : 'Unable to calculate budget.');
    } finally {
      if (seq === requestSeq.current || persist) {
        setCalculating(false);
        setSaving(false);
      }
    }
  }

  // Debounced live calculation for both linked events and standalone preview mode
  useEffect(() => {
    const timer = setTimeout(() => {
      void recalculate(totalBudget, actualMap, pctOverrides, false);
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalBudget, activeCategory, activeGuests, event?.id, pctOverrides, actualMap]);

  async function handleSaveAsNewEvent(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = newEventName.trim();
    if (trimmedName.length < 2) {
      setError('Please enter an event name (at least 2 characters).');
      return;
    }
    if (!newEventDate) {
      setError('Please choose an event date.');
      return;
    }

    setCreatingEvent(true);
    setError('');
    try {
      const created = await apiRequest<{ event: EventDoc; budget: BudgetPlanDoc }>('/api/events', {
        method: 'POST',
        body: {
          name: trimmedName,
          category: previewCategory,
          date: newEventDate,
          location: newEventLocation.trim() || 'India',
          expectedGuests: activeGuests,
          budget: totalBudget,
        },
      });

      // Persist any custom splits or actual spend entries entered in preview mode
      let finalBudget = created.budget;
      const hasCustomActuals = Object.values(actualMap).some((v) => v > 0);
      if (hasCustomSplits || hasCustomActuals) {
        const saved = await apiRequest<{ budget: BudgetPlanDoc }>('/api/budgets/calculate', {
          method: 'POST',
          body: {
            eventId: created.event.id,
            category: created.event.category,
            totalBudget,
            expectedGuests: created.event.expectedGuests,
            actualOverrides: actualMap,
            ...(hasCustomSplits ? { percentageOverrides: pctOverrides } : {}),
            persist: true,
          },
        });
        finalBudget = saved.budget;
      }

      setNewEventName('');
      setShowCreateForm(false);
      onEventCreated?.(created.event, finalBudget);
      onBudgetSaved(finalBudget);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save event from this budget.');
    } finally {
      setCreatingEvent(false);
    }
  }

  const allocations: BudgetAllocationItem[] = plan?.allocations ?? [];
  const actualTotal = plan?.actualTotal ?? Object.values(actualMap).reduce((s, v) => s + (v || 0), 0);
  const remaining = totalBudget - actualTotal;
  const spentPct = totalBudget > 0 ? Math.min(100, Math.round((actualTotal / totalBudget) * 100)) : 0;

  const pieData = useMemo(
    () => allocations.map((a) => ({ name: a.category, value: a.plannedAmount, pct: a.percentage })),
    [allocations]
  );

  const barData = useMemo(
    () =>
      allocations.map((a) => ({
        name: a.category.split(' ')[0],
        Planned: a.plannedAmount,
        Actual: a.actualAmount,
      })),
    [allocations]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#941C50] mb-1">
            {event
              ? `${event.name} · ${event.category} · ${event.expectedGuests} guests`
              : `Interactive Budget Preview · ${activeCategory} · ${activeGuests} guests`}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Budget Magic Slider
          </h1>
          {!event && (
            <p className="text-sm text-[#1A1614]/70 mt-1">
              Model your total budget, customize category shares, and track expenses right away—save it to an event whenever you are ready.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {events.length > 0 && onSelectEvent && (
            <select
              aria-label="Select event for budget"
              value={event?.id ?? ''}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="px-3 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/15 text-xs font-medium text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name} ({formatINR(ev.budget)})
                </option>
              ))}
            </select>
          )}

          {event ? (
            <button
              type="button"
              onClick={() => recalculate(totalBudget, actualMap, pctOverrides, true)}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : savedNotice ? (
                <Check className="w-4 h-4 text-[#E6C792]" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {savedNotice ? 'Saved to Event' : 'Save Budget Plan'}
            </button>
          ) : (
            <>
              {onLoadStarter && events.length === 0 && (
                <button
                  type="button"
                  onClick={onLoadStarter}
                  disabled={loadingStarter}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-[#1A1614] text-xs font-semibold hover:bg-[#FDF7E4] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {loadingStarter ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#941C50]" />
                  )}
                  Load Sample Events
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (onEventCreated) {
                    setShowCreateForm((v) => !v);
                  } else if (onOpenEvents) {
                    onOpenEvents();
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4" />
                Save as Event
              </button>
            </>
          )}
        </div>
      </div>

      {/* Quick Save as Event form when no event exists/selected */}
      {!event && showCreateForm && (
        <form
          onSubmit={handleSaveAsNewEvent}
          className="bg-[#FDF7E4]/75 border border-[#C59E5B]/45 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3.5 items-end"
        >
          <div className="md:col-span-2">
            <label htmlFor="budget-new-event-name" className="block text-xs font-medium text-[#1A1614] mb-1">
              Event Name
            </label>
            <input
              id="budget-new-event-name"
              type="text"
              required
              placeholder={`My ${previewCategory}`}
              value={newEventName}
              onChange={(e) => setNewEventName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            />
          </div>
          <div>
            <label htmlFor="budget-new-event-date" className="block text-xs font-medium text-[#1A1614] mb-1">
              Event Date
            </label>
            <input
              id="budget-new-event-date"
              type="date"
              required
              value={newEventDate}
              onChange={(e) => setNewEventDate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            />
          </div>
          <div className="flex gap-2">
            <input
              aria-label="Event city"
              type="text"
              placeholder="City"
              value={newEventLocation}
              onChange={(e) => setNewEventLocation(e.target.value)}
              className="w-full min-w-0 px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            />
            <button
              type="submit"
              disabled={creatingEvent}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#941C50] text-[#FFFCF4] text-xs font-semibold hover:bg-[#7A1541] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {creatingEvent && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Create
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="p-3.5 rounded-lg bg-[#FCE8E6] border border-[#A50E0E]/20 text-sm text-[#A50E0E]">
          {error}
        </div>
      )}

      {plan?.isOverBudget && (
        <div className="p-4 rounded-xl bg-[#FDF7E4] border border-[#C59E5B]/50 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#9E7434] shrink-0 mt-0.5" />
          <div className="text-sm text-[#1A1614]">
            <p className="font-semibold">Budget exceeded by {formatINR(plan.overBy)}</p>
            <p className="text-xs text-[#1A1614]/75 mt-0.5">
              Slide the total budget higher, rebalance category shares, or trim actual spend in the table below.
            </p>
          </div>
        </div>
      )}

      {/* Main Slider & Summary Panel */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
          <div className={event ? 'lg:col-span-7' : 'lg:col-span-5'}>
            <label htmlFor="magic-slider-input" className="text-xs font-medium text-[#1A1614]/70">
              Total Available Budget (₹)
            </label>
            <div className="flex flex-wrap items-center gap-3 mt-1">
              <p className="font-mono tabular-nums text-3xl font-semibold text-[#1A1614]">
                {formatINR(totalBudget)}
              </p>
              <input
                id="magic-slider-input"
                type="number"
                min={5000}
                max={500000000}
                step={5000}
                value={totalBudget}
                onChange={(e) => {
                  const val = Math.max(5000, Number(e.target.value) || 5000);
                  setTotalBudget(val);
                }}
                className="w-36 px-2.5 py-1.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 font-mono tabular-nums text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
              />
            </div>
          </div>

          {!event && (
            <>
              <div className="lg:col-span-4">
                <label htmlFor="budget-preview-category" className="block text-xs font-medium text-[#1A1614]/70 mb-1">
                  Event Type
                </label>
                <select
                  id="budget-preview-category"
                  value={previewCategory}
                  onChange={(e) => {
                    setPctOverrides({});
                    setPreviewCategory(e.target.value as EventCategory);
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
                >
                  {EVENT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-3">
                <label htmlFor="budget-preview-guests" className="block text-xs font-medium text-[#1A1614]/70 mb-1">
                  Expected Guests
                </label>
                <input
                  id="budget-preview-guests"
                  type="number"
                  min={1}
                  max={50000}
                  value={previewGuests}
                  onChange={(e) => setPreviewGuests(Math.max(1, Math.min(50000, Number(e.target.value) || 1)))}
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 font-mono tabular-nums text-sm text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
                />
              </div>
            </>
          )}

          {event && (
            <div className="lg:col-span-5 flex flex-wrap lg:justify-end gap-2">
              {PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setTotalBudget(preset.value)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono font-medium transition-colors cursor-pointer ${
                    totalBudget === preset.value
                      ? 'bg-[#941C50] text-[#FFFCF4]'
                      : 'bg-[#FFFCF4] border border-[#1A1614]/15 text-[#1A1614] hover:border-[#941C50]/50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <input
            id="magic-slider"
            type="range"
            min={25000}
            max={sliderMax}
            step={10000}
            value={Math.min(sliderMax, totalBudget)}
            onChange={(e) => setTotalBudget(Number(e.target.value))}
            className="ene-slider"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#1A1614]/55 mt-2 tabular-nums">
            <span>₹25,000</span>
            <span>{calculating ? 'Updating allocations…' : `${spentPct}% recorded`}</span>
            <span>{formatINR(sliderMax)}</span>
          </div>
        </div>

        {!event && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-xs text-[#1A1614]/60 mr-1">Quick presets:</span>
            {PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => setTotalBudget(preset.value)}
                className={`px-3 py-1.5 rounded-md text-xs font-mono font-medium transition-colors cursor-pointer ${
                  totalBudget === preset.value
                    ? 'bg-[#941C50] text-[#FFFCF4]'
                    : 'bg-[#FFFCF4] border border-[#1A1614]/15 text-[#1A1614] hover:border-[#941C50]/50'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        )}

        {/* KPI Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-[#1A1614]/8">
          <div className="rounded-lg bg-[#FFFCF4] border border-[#1A1614]/8 p-3.5">
            <p className="text-[11px] text-[#1A1614]/60">Total Budget</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#1A1614] mt-0.5">
              {formatINR(totalBudget)}
            </p>
          </div>
          <div className="rounded-lg bg-[#FFFCF4] border border-[#1A1614]/8 p-3.5">
            <p className="text-[11px] text-[#1A1614]/60">Per Guest</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#941C50] mt-0.5">
              {formatINR(plan?.perGuestCost ?? Math.round(totalBudget / activeGuests))}
            </p>
          </div>
          <div className="rounded-lg bg-[#FFFCF4] border border-[#1A1614]/8 p-3.5">
            <p className="text-[11px] text-[#1A1614]/60">Actual Recorded</p>
            <p className="font-mono tabular-nums text-lg font-semibold text-[#9E7434] mt-0.5">
              {formatINR(actualTotal)}
            </p>
          </div>
          <div
            className={`rounded-lg border p-3.5 ${
              remaining < 0
                ? 'bg-[#FCE8E6]/60 border-[#A50E0E]/25'
                : 'bg-[#FFFCF4] border-[#1A1614]/8'
            }`}
          >
            <p className="text-[11px] text-[#1A1614]/60">{remaining < 0 ? 'Over Budget' : 'Remaining'}</p>
            <p
              className={`font-mono tabular-nums text-lg font-semibold mt-0.5 ${
                remaining < 0 ? 'text-[#A50E0E]' : 'text-[#1A1614]'
              }`}
            >
              {formatINR(Math.abs(remaining))}
            </p>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#1A1614] mb-4">Allocation Share</h2>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={56}
                  outerRadius={88}
                  paddingAngle={2}
                >
                  {pieData.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatINR(Number(val))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 mt-3 pt-3 border-t border-[#1A1614]/8">
            {pieData.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-xs gap-2">
                <span className="flex items-center gap-2 text-[#1A1614]/80 truncate">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                  />
                  <span className="truncate">{item.name}</span>
                </span>
                <span className="font-mono tabular-nums text-[#1A1614] font-medium shrink-0">
                  {item.pct}%
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#1A1614] mb-4">Planned vs Actual</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#FDF7E4" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#1A1614' }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#1A1614' }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 100000 ? `${(v / 100000).toFixed(1)}L` : `${Math.round(v / 1000)}k`)}
                />
                <Tooltip formatter={(val) => formatINR(Number(val))} />
                <Bar dataKey="Planned" fill="#1A1614" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Actual" fill="#C59E5B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Category Breakdown with Share Tuning & Actual Spend Entry */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1A1614]/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1A1614]">
              Category Breakdown
            </h2>
            <p className="text-xs text-[#1A1614]/65">
              Drag any category slider to rebalance your budget automatically, or enter actual spend in ₹.
            </p>
          </div>
          {hasCustomSplits && (
            <button
              type="button"
              onClick={() => setPctOverrides({})}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FFFCF4] border border-[#1A1614]/15 text-xs font-medium text-[#1A1614] hover:border-[#941C50]/40 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Default Split
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1A1614]/10 text-xs font-medium text-[#1A1614]/60">
                <th className="py-3.5 px-5">Category</th>
                <th className="py-3.5 px-4">Weight</th>
                <th className="py-3.5 px-4 text-right">Share</th>
                <th className="py-3.5 px-4 text-right">Planned</th>
                <th className="py-3.5 px-4 text-right">Actual Spend (₹)</th>
                <th className="py-3.5 px-5">Guidance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A1614]/8 text-sm">
              {allocations.map((row, idx) => (
                <tr key={row.category} className="hover:bg-[#FFFCF4]/60 transition-colors">
                  <td className="py-3.5 px-5 font-medium text-[#1A1614]">
                    <span className="inline-flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                      />
                      {row.category}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 w-36">
                    <input
                      aria-label={`${row.category} allocation weight`}
                      type="range"
                      min={0}
                      max={60}
                      step={1}
                      value={Math.round(pctOverrides[row.category] ?? row.percentage)}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setPctOverrides((prev) => ({ ...prev, [row.category]: val }));
                      }}
                      className="w-28 accent-[#941C50] cursor-pointer"
                    />
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs">
                    {row.percentage}%
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-medium">
                    {formatINR(row.plannedAmount)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <input
                      aria-label={`${row.category} actual spend`}
                      type="number"
                      min={0}
                      step={500}
                      value={actualMap[row.category] ?? row.actualAmount}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setActualMap((prev) => ({ ...prev, [row.category]: val }));
                      }}
                      className="w-32 text-right px-2.5 py-1.5 rounded-md bg-[#FFFCF4] border border-[#1A1614]/20 font-mono tabular-nums text-xs focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
                    />
                  </td>
                  <td className="py-3.5 px-5 text-xs text-[#1A1614]/70 max-w-xs">
                    {row.recommendation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {plan && plan.notes.length > 0 && (
        <div className="bg-[#F7E8EE]/35 border border-[#941C50]/20 rounded-xl p-5 space-y-1.5">
          <p className="text-xs font-semibold text-[#1A1614]">Budget Recommendations</p>
          {plan.notes.map((n, i) => (
            <p key={i} className="text-xs text-[#1A1614]/80">
              • {n}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
