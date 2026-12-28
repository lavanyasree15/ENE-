import { AlertTriangle, CheckCircle2, Info, Sparkles } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DreamspaceBudgetPlan } from '../../lib/types';

interface BudgetValidationPanelProps {
  plan: DreamspaceBudgetPlan;
  eventName: string;
  expectedGuests: number;
  generatingConcepts: boolean;
  hasConcepts: boolean;
  onGenerateConcepts: () => void;
}

const LEVEL_STYLES: Record<DreamspaceBudgetPlan['feasibilityLevel'], string> = {
  Comfortable: 'bg-[#E6C792]/30 text-[#1A1614] border-[#941C50]/30',
  Tight: 'bg-[#C59E5B]/25 text-[#1A1614] border-[#C59E5B]/40',
  Challenging: 'bg-amber-100 text-amber-900 border-amber-300',
  Infeasible: 'bg-red-50 text-red-900 border-red-200',
};

export function BudgetValidationPanel({
  plan,
  eventName,
  expectedGuests,
  generatingConcepts,
  hasConcepts,
  onGenerateConcepts,
}: BudgetValidationPanelProps) {
  const chartData = plan.allocations.map((a) => ({
    name: a.category.replace(' Decoration', '').replace('Installation & ', ''),
    amount: a.allocatedAmount,
    full: a.category,
  }));

  return (
    <div className="space-y-6">
      {/* Top KPI summary */}
      <div className="rounded-2xl bg-[#1A1614] p-6 text-[#FFFCF4]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold ${LEVEL_STYLES[plan.feasibilityLevel]}`}>
              {plan.feasible ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
              Budget Feasibility: {plan.feasibilityLevel}
            </span>
            <h3 className="font-display text-2xl mt-2">{eventName} — Budget Intelligence</h3>
            <p className="text-xs text-[#FFFCF4]/70 mt-1">
              Calculated server-side across 10 decoration categories for {expectedGuests} guests
              {plan.venueAreaSqFt ? ` · ${plan.venueAreaSqFt.toLocaleString('en-IN')} sq ft venue` : ''}.
            </p>
          </div>
          <button
            type="button"
            disabled={generatingConcepts}
            onClick={onGenerateConcepts}
            className="flex items-center gap-2 rounded-xl bg-[#C59E5B] px-5 py-3 text-xs font-bold text-[#1A1614] hover:bg-[#D6B06E] transition disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {generatingConcepts
              ? 'Generating 3 Concepts...'
              : hasConcepts
              ? 'Regenerate 3 Concepts'
              : 'Generate 3 Decor Concepts'}
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
          <div className="rounded-xl bg-white/8 p-3.5">
            <span className="text-[11px] text-[#E6C792]">Total Decor Cap</span>
            <div className="text-xl font-bold tabular-nums mt-0.5">₹{plan.totalBudget.toLocaleString('en-IN')}</div>
          </div>
          <div className="rounded-xl bg-white/8 p-3.5">
            <span className="text-[11px] text-[#E6C792]">Planned Allocated</span>
            <div className="text-xl font-bold tabular-nums mt-0.5">₹{plan.allocatedTotal.toLocaleString('en-IN')}</div>
          </div>
          <div className="rounded-xl bg-white/8 p-3.5">
            <span className="text-[11px] text-[#E6C792]">Unallocated Reserve</span>
            <div className="text-xl font-bold tabular-nums mt-0.5">₹{plan.remainingBuffer.toLocaleString('en-IN')}</div>
          </div>
          <div className="rounded-xl bg-white/8 p-3.5">
            <span className="text-[11px] text-[#E6C792]">Per Guest Estimate</span>
            <div className="text-xl font-bold tabular-nums mt-0.5">₹{plan.perGuestDecorINR.toLocaleString('en-IN')}</div>
          </div>
        </div>
      </div>

      {/* Warnings & Alternatives */}
      {(plan.warnings.length > 0 || plan.alternatives.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {plan.warnings.length > 0 && (
            <div className="rounded-2xl border border-[#C59E5B]/40 bg-[#C59E5B]/10 p-5">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1A1614] mb-2">
                <AlertTriangle className="w-4 h-4 text-[#9E7434]" /> Feasibility Notes
              </h4>
              <ul className="space-y-1.5 text-xs text-[#1A1614]/85 list-disc pl-4">
                {plan.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {plan.alternatives.length > 0 && (
            <div className="rounded-2xl border border-[#941C50]/25 bg-[#E6C792]/15 p-5">
              <h4 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1A1614] mb-2">
                <CheckCircle2 className="w-4 h-4 text-[#941C50]" /> Smart Budget Alternatives
              </h4>
              <ul className="space-y-1.5 text-xs text-[#1A1614]/85 list-disc pl-4">
                {plan.alternatives.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Chart + 10-Category Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
        <div className="xl:col-span-2 rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] p-5">
          <h4 className="font-display text-lg text-[#1A1614] mb-3">10-Category Allocation (INR)</h4>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ left: 10, right: 20, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1A161414" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 10, fill: '#1A161499' }}
                  tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                />
                <YAxis type="category" dataKey="name" width={92} tick={{ fontSize: 10, fill: '#1A1614' }} />
                <Tooltip
                  formatter={(value) => [`₹${Number(value || 0).toLocaleString('en-IN')}`, 'Estimated']}
                  contentStyle={{ borderRadius: 12, borderColor: '#1A161420', fontSize: 12 }}
                />
                <Bar dataKey="amount" fill="#1A1614" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-3 rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1A1614]/10 flex items-center justify-between">
            <h4 className="font-display text-lg text-[#1A1614]">Detailed Category Allocations</h4>
            <span className="text-[11px] font-medium text-[#941C50]">Estimated Planning Ratios</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FFFCF4] text-[#1A1614]/70">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Category</th>
                  <th className="px-4 py-2.5 font-semibold">Share</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Estimate</th>
                  <th className="px-4 py-2.5 font-semibold">Scope Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1614]/8">
                {plan.allocations.map((row) => (
                  <tr key={row.category} className="hover:bg-white/70">
                    <td className="px-4 py-2.5 font-semibold text-[#1A1614] whitespace-nowrap">
                      {row.category}
                      {row.capApplied && (
                        <span className="ml-1.5 rounded bg-[#C59E5B]/25 px-1.5 py-0.5 text-[10px] text-[#1A1614]">
                          Capped
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-[#941C50] font-medium">{row.percentage}%</td>
                    <td className="px-4 py-2.5 text-right font-bold tabular-nums text-[#1A1614]">
                      ₹{row.allocatedAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="px-4 py-2.5 text-[#1A1614]/70">{row.rationale}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Material quantities */}
      <div className="rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] p-5">
        <h4 className="font-display text-lg text-[#1A1614] mb-3">Estimated Material Quantities</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {plan.materialQuantities.map((mq) => (
            <div key={mq.item} className="rounded-xl border border-[#1A1614]/10 bg-white p-3.5">
              <div className="text-xs font-semibold text-[#1A1614]">{mq.item}</div>
              <div className="text-sm font-bold text-[#941C50] mt-1">{mq.quantity}</div>
              <div className="text-[11px] text-[#1A1614]/60 mt-1">{mq.basis}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Honest Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#1A1614]/12 bg-[#FFFCF4] px-4 py-3 text-xs text-[#1A1614]/75">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-[#941C50]" />
        <p>{plan.disclaimer}</p>
      </div>
    </div>
  );
}
