import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Loader2, Save } from 'lucide-react';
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
import type { BudgetAllocationItem, BudgetPlanDoc, EventDoc } from '../../lib/types';

interface BudgetSectionProps {
  event: EventDoc | null;
  initialBudget: BudgetPlanDoc | null;
  onBudgetSaved: (budget: BudgetPlanDoc) => void;
}

const COLORS = ['#1A1614', '#941C50', '#C59E5B', '#E6C792', '#6E5F58', '#D7C7B7'];

export function BudgetSection({ event, initialBudget, onBudgetSaved }: BudgetSectionProps) {
  const [totalBudget, setTotalBudget] = useState(event?.budget ?? 200000);
  const [plan, setPlan] = useState<BudgetPlanDoc | null>(initialBudget);
  const [actualMap, setActualMap] = useState<Record<string, number>>({});
  const [calculating, setCalculating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!event) return;
    setTotalBudget(event.budget);
    setPlan(initialBudget);
    const map: Record<string, number> = {};
    if (initialBudget) {
      for (const a of initialBudget.allocations) map[a.category] = a.actualAmount;
    }
    setActualMap(map);
  }, [event?.id, initialBudget]);

  async function recalculate(nextBudget: number, nextActuals: Record<string, number>, persist = false) {
    if (!event) return;
    if (persist) setSaving(true);
    else setCalculating(true);
    setError('');
    setSavedNotice(false);
    try {
      const res = await apiRequest<{ budget: BudgetPlanDoc }>('/api/budgets/calculate', {
        method: 'POST',
        body: {
          eventId: event.id,
          category: event.category,
          totalBudget: nextBudget,
          expectedGuests: event.expectedGuests,
          actualOverrides: nextActuals,
          persist,
        },
      });
      setPlan(res.budget);
      if (persist) {
        onBudgetSaved(res.budget);
        setSavedNotice(true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to calculate budget.');
    } finally {
      setCalculating(false);
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!event) return;
    const timer = setTimeout(() => {
      recalculate(totalBudget, actualMap, false);
    }, 220);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [totalBudget, event?.id]);

  if (!event) {
    return (
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#1A1614] mb-2">Budget Magic Slider</h2>
        <p className="text-sm text-[#1A1614]/70">Select an event to model allocations and track expenses.</p>
      </div>
    );
  }

  const allocations: BudgetAllocationItem[] = plan?.allocations ?? [];
  const pieData = allocations.map((a) => ({ name: a.category, value: a.plannedAmount }));
  const barData = allocations.map((a) => ({
    name: a.category.split(' ')[0],
    Planned: a.plannedAmount,
    Actual: a.actualAmount,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#941C50] mb-1">
            {event.name} · {event.expectedGuests} guests
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Budget Magic Slider
          </h1>
        </div>
        <button
          type="button"
          onClick={() => recalculate(totalBudget, actualMap, true)}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : savedNotice ? <Check className="w-4 h-4 text-[#E6C792]" /> : <Save className="w-4 h-4" />}
          {savedNotice ? 'Saved to Event' : 'Save Budget Plan'}
        </button>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      {plan?.isOverBudget && (
        <div className="p-4 rounded-xl bg-[#FDF7E4] border border-[#C59E5B]/50 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#9E7434] shrink-0 mt-0.5" />
          <div className="text-sm text-[#1A1614]">
            <p className="font-semibold">Budget exceeded by {formatINR(plan.overBy)}</p>
            <p className="text-xs text-[#1A1614]/75 mt-0.5">
              Slide the total budget higher or trim vendor estimates in the table below.
            </p>
          </div>
        </div>
      )}

      {/* Main Slider Panel */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <div>
            <label htmlFor="magic-slider" className="text-xs font-medium text-[#1A1614]/70">
              Total Available Budget
            </label>
            <p className="font-mono tabular-nums text-3xl font-semibold text-[#1A1614] mt-1">
              {formatINR(totalBudget)}
            </p>
          </div>
          <div className="flex items-center gap-6 text-right">
            <div>
              <p className="text-xs text-[#1A1614]/60">Per Guest</p>
              <p className="font-mono tabular-nums text-lg font-semibold text-[#941C50]">
                {formatINR(plan?.perGuestCost ?? Math.round(totalBudget / event.expectedGuests))}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#1A1614]/60">Actual Recorded</p>
              <p className="font-mono tabular-nums text-lg font-semibold text-[#9E7434]">
                {formatINR(plan?.actualTotal ?? 0)}
              </p>
            </div>
          </div>
        </div>

        <input
          id="magic-slider"
          type="range"
          min={25000}
          max={Math.max(3000000, Math.round(event.budget * 2))}
          step={10000}
          value={totalBudget}
          onChange={(e) => setTotalBudget(Number(e.target.value))}
          className="ene-slider"
        />

        <div className="flex justify-between text-[11px] font-mono text-[#1A1614]/55 mt-2 tabular-nums">
          <span>₹25,000</span>
          <span>{calculating ? 'Recalculating on server…' : 'Backend validated'}</span>
          <span>{formatINR(Math.max(3000000, Math.round(event.budget * 2)))}</span>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#1A1614] mb-4">Allocation Share</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={2}>
                  {pieData.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val) => formatINR(Number(val))} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#1A1614] mb-4">Planned vs Actual</h2>
          <div className="h-64">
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

      {/* Category Table with Actual Spend Entry */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1A1614]/10 text-xs font-medium text-[#1A1614]/60">
                <th className="py-3.5 px-5">Category</th>
                <th className="py-3.5 px-4 text-right">Share</th>
                <th className="py-3.5 px-4 text-right">Planned</th>
                <th className="py-3.5 px-4 text-right">Actual Spend (₹)</th>
                <th className="py-3.5 px-5">Guidance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A1614]/8 text-sm">
              {allocations.map((row, idx) => (
                <tr key={row.category}>
                  <td className="py-3.5 px-5 font-medium text-[#1A1614] flex items-center gap-2.5">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                    {row.category}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs">{row.percentage}%</td>
                  <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs font-medium">
                    {formatINR(row.plannedAmount)}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={actualMap[row.category] ?? row.actualAmount}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        const next = { ...actualMap, [row.category]: val };
                        setActualMap(next);
                      }}
                      onBlur={() => recalculate(totalBudget, actualMap, false)}
                      className="w-32 text-right px-2.5 py-1.5 rounded-md bg-[#FFFCF4] border border-[#1A1614]/20 font-mono tabular-nums text-xs"
                    />
                  </td>
                  <td className="py-3.5 px-5 text-xs text-[#1A1614]/70 max-w-xs">{row.recommendation}</td>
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
            <p key={i} className="text-xs text-[#1A1614]/80">• {n}</p>
          ))}
        </div>
      )}
    </div>
  );
}
