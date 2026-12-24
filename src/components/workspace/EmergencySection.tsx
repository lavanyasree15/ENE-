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
      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#142B46] mb-2">Emergency Plan Generator</h2>
        <p className="text-sm text-[#142B46]/70">Select an event to generate practical contingency playbooks.</p>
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
        <p className="text-xs font-medium text-[#2C7E79] mb-1">{event.name} · {event.venue}</p>
        <h1 className="font-display text-3xl font-semibold text-[#142B46] tracking-tight">
          Emergency Plan Generator
        </h1>
      </div>

      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6 space-y-4">
        <p className="text-xs font-semibold text-[#142B46]">Choose a Risk Scenario</p>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
          {SCENARIOS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setScenario(item)}
              className={`text-left px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                scenario === item
                  ? 'bg-[#142B46] text-[#F5F0E6] border-[#142B46]'
                  : 'bg-[#F5F0E6] text-[#142B46] border-[#142B46]/15 hover:border-[#142B46]/40'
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
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E6A64C] text-[#0E1F33] text-xs font-semibold hover:bg-[#edb462] disabled:opacity-60 cursor-pointer"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
          Generate Contingency Plan
        </button>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      <div className="space-y-5">
        {plans.length === 0 ? (
          <p className="text-sm text-[#142B46]/65 bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-8 text-center">
            No contingency playbooks saved for this event yet. Pick a scenario above to prepare a backup plan.
          </p>
        ) : (
          plans.map((plan) => (
            <div key={plan.id} className="bg-[#FCF9F4] border border-[#142B46]/12 rounded-xl overflow-hidden">
              <div className="bg-[#142B46] text-[#F5F0E6] px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-xl font-semibold">{plan.scenario}</h2>
                <span className="text-xs text-[#E6A64C]">{plan.budgetImpact}</span>
              </div>
              <div className="p-6 space-y-5">
                <p className="text-sm text-[#142B46]/85 leading-relaxed">{plan.summary}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-xs font-semibold text-[#2C7E79] mb-2">Immediate First Steps</h3>
                    <ol className="space-y-2 text-sm text-[#142B46]/85 list-decimal list-inside">
                      {plan.immediateActions.map((act, i) => <li key={i}>{act}</li>)}
                    </ol>
                  </div>
                  <div>
                    <h3 className="text-xs font-semibold text-[#2C7E79] mb-2">Alternative Arrangements</h3>
                    <div className="space-y-2.5">
                      {plan.alternativeArrangements.map((alt, i) => (
                        <div key={i} className="text-xs pb-2 border-b border-[#142B46]/8 last:border-0">
                          <p className="font-semibold text-[#142B46]">{alt.area} · {alt.owner}</p>
                          <p className="text-[#142B46]/75 mt-0.5">{alt.action}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-[#F5F0E6] rounded-lg p-4">
                  <p className="text-xs font-semibold text-[#142B46] mb-1">Ready-to-Send Guest Update Draft</p>
                  <p className="text-xs text-[#142B46]/80 leading-relaxed">{plan.communicationDraft}</p>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
