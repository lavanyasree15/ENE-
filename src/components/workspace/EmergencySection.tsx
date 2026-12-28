import { useEffect, useState } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { EmergencyPlanDoc, EventDoc } from '../../lib/types';

interface EmergencySectionProps {
  event: EventDoc | null;
}

const SCENARIOS = [
  'Sudden Rain / Outdoor Weather',
  '25% Budget Reduction',
  '30% Unexpected Guest Surge',
  'Venue Cancellation',
  'Key Vendor Unavailability',
  'AV & Technical Failure',
];

export function EmergencySection({ event }: EmergencySectionProps) {
  const [scenario, setScenario] = useState(SCENARIOS[0]);
  const [plans, setPlans] = useState<EmergencyPlanDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!event) return;
    apiRequest<{ emergencyPlans: EmergencyPlanDoc[] }>(`/api/events/${event.id}`)
      .then((res) => setPlans(res.emergencyPlans || []))
      .catch(() => {});
  }, [event?.id]);

  if (!event) {
    return (
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#1A1614] mb-2">Emergency Plan Generator</h2>
        <p className="text-sm text-[#1A1614]/70">Select an event to generate practical contingency playbooks.</p>
      </div>
    );
  }

  async function handleGenerate() {
    if (!event) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ plan: EmergencyPlanDoc }>('/api/ai/emergency-plan', {
        method: 'POST',
        body: { eventId: event.id, scenario },
      });
      setPlans((prev) => [res.plan, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate contingency plan.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#941C50] mb-1">{event.name} · {event.venue}</p>
        <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
          Emergency Plan Generator
        </h1>
      </div>

      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6 space-y-4">
        <p className="text-xs font-semibold text-[#1A1614]">Choose a Risk Scenario</p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
          {SCENARIOS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setScenario(item)}
              className={`text-left px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                scenario === item
                  ? 'bg-[#1A1614] text-[#FFFCF4] border-[#1A1614]'
                  : 'bg-[#FFFCF4] text-[#1A1614] border-[#1A1614]/15 hover:border-[#1A1614]/40'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] disabled:opacity-60 cursor-pointer"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
          Generate Contingency Plan
        </button>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      <div className="space-y-5">
        {plans.length === 0 ? (
          <p className="text-sm text-[#1A1614]/65 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-8 text-center">
            No contingency playbooks saved for this event yet. Pick a scenario above to prepare a backup plan.
          </p>
        ) : (
          plans.map((plan) => (
            <div key={plan.id} className="bg-[#FFFFFF] border border-[#1A1614]/12 rounded-xl overflow-hidden">
              <div className="bg-[#1A1614] text-[#FFFCF4] px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-semibold">{plan.scenario}</h2>
                <span className="text-xs text-[#C59E5B]">{plan.budgetImpact}</span>
              </div>
              <div className="p-6 space-y-5">
                <p className="text-sm text-[#1A1614]/85 leading-relaxed">{plan.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-xs font-semibold text-[#941C50] mb-2">Immediate First Steps</h3>
                    <ol className="space-y-2 text-sm text-[#1A1614]/85 list-decimal list-inside">
                      {plan.immediateActions.map((act, i) => <li key={i}>{act}</li>)}
                    </ol>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-[#941C50] mb-2">Alternative Arrangements</h3>
                    <div className="space-y-2.5">
                      {plan.alternativeArrangements.map((alt, i) => (
                        <div key={i} className="text-xs pb-2 border-b border-[#1A1614]/8 last:border-0">
                          <p className="font-semibold text-[#1A1614]">{alt.area} · {alt.owner}</p>
                          <p className="text-[#1A1614]/75 mt-0.5">{alt.action}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-[#FFFCF4] rounded-lg p-4">
                  <p className="text-xs font-semibold text-[#1A1614] mb-1">Ready-to-Send Guest Update Draft</p>
                  <p className="text-xs text-[#1A1614]/80 leading-relaxed">{plan.communicationDraft}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
