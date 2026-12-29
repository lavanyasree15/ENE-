import { useEffect, useState } from 'react';
import { CalendarPlus, Check, Copy, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { EmergencyPlanDoc, EventDoc } from '../../lib/types';

interface EmergencySectionProps {
  event: EventDoc | null;
  events?: EventDoc[];
  onSelectEvent?: (eventId: string) => void;
  onOpenEvents?: () => void;
  onLoadStarter?: () => void;
  loadingStarter?: boolean;
}

const SCENARIOS = [
  'Sudden Rain / Outdoor Weather',
  '25% Budget Reduction',
  '30% Unexpected Guest Surge',
  'Venue Cancellation',
  'Key Vendor Unavailability',
  'AV & Technical Failure',
] as const;

type ScenarioTemplate = {
  summary: string;
  budgetImpact: string;
  immediateActions: string[];
  alternativeArrangements: Array<{ area: string; owner: string; action: string }>;
  communicationDraft: string;
};

const PLAYBOOK_TEMPLATES: Record<(typeof SCENARIOS)[number], ScenarioTemplate> = {
  'Sudden Rain / Outdoor Weather': {
    summary:
      'Shift high-priority seating, electrical gear, and catering service under covered shelter immediately while protecting guest arrival paths.',
    budgetImpact: 'Est. +8% to +15% contingency (tents, flooring, transfer crew)',
    immediateActions: [
      'Power down exposed floor cabling and cover audio mixers with waterproof sheeting.',
      'Redirect incoming guests through the covered entrance with umbrella escorts.',
      'Activate your standby indoor hall or waterproof marquee canopy with the venue manager.',
      'Move buffet stations, dessert displays, and gift tables away from open perimeter sides.',
    ],
    alternativeArrangements: [
      {
        area: 'Seating & Stage',
        owner: 'Venue Lead',
        action: 'Re-cluster chairs into the covered banquet wing and keep stage backdrop compact.',
      },
      {
        area: 'Sound & Lighting',
        owner: 'AV Engineer',
        action: 'Switch to elevated dry power strips and battery-powered warm uplights.',
      },
      {
        area: 'Hospitality',
        owner: 'Guest Desk',
        action: 'Offer warm towels and welcome drinks inside the dry lounge upon arrival.',
      },
    ],
    communicationDraft:
      'Hi everyone! Due to light weather today, we are shifting the celebration into the covered hall at the same venue. Entry signs and our welcome team will guide you right inside. Same time, same warmth—see you shortly!',
  },
  '25% Budget Reduction': {
    summary:
      'Preserve the core guest experience—food quality, warm lighting, and smooth hosting—while simplifying high-cost decor structures and secondary add-ons.',
    budgetImpact: 'Targets −25% spend reduction without sacrificing guest comfort',
    immediateActions: [
      'Pause non-essential add-ons (specialty photo booths, extra floral walls, excess print collateral).',
      'Consolidate floral spend onto the focal stage and welcome arch instead of every guest table.',
      'Switch from wide multi-cuisine spreads to a crisp, curated signature menu.',
      'Replace custom truss fabrication with ambient string lights, candles, and fabric draping.',
    ],
    alternativeArrangements: [
      {
        area: 'Decor & Styling',
        owner: 'Design Lead',
        action: 'Reuse ceremony florals for dinner dining tables and spotlight one hero backdrop.',
      },
      {
        area: 'Entertainment',
        owner: 'Program Lead',
        action: 'Pair a curated DJ playlist with interactive host-led games instead of multiple booked acts.',
      },
      {
        area: 'Catering',
        owner: 'F&B Manager',
        action: 'Focus on two crowd-favorite starters, one regional main menu, and a signature dessert bar.',
      },
    ],
    communicationDraft:
      'We are finalizing an intimate, thoughtfully curated setup for our upcoming celebration. Everything starts right on schedule—we cannot wait to host you!',
  },
  '30% Unexpected Guest Surge': {
    summary:
      'Expand seating capacity, fast-track catering buffer quantities, and streamline check-in lines so extra guests feel genuinely welcomed.',
    budgetImpact: 'Est. +18% to +25% variable catering & seating buffer',
    immediateActions: [
      'Release standby banquet chairs and add two high-efficiency standing cocktail zones.',
      'Notify caterers immediately to prepare 30% extra starters, breads, mains, and beverages.',
      'Open a second check-in desk lane using QR scanning and name lookup to prevent bottlenecks.',
      'Brief floor staff to clear and reset plates twice as quickly during peak dining hours.',
    ],
    alternativeArrangements: [
      {
        area: 'Dining Flow',
        owner: 'Catering Captain',
        action: 'Mirror buffet service on both sides so queues move smoothly in under 5 minutes.',
      },
      {
        area: 'Parking & Entry',
        owner: 'Operations Lead',
        action: 'Direct overflow vehicles to adjacent valet/lot zone with clear signboard guidance.',
      },
      {
        area: 'Refreshments',
        owner: 'Hospitality Team',
        action: 'Extend welcome drink trays across the lobby so arriving guests never wait empty-handed.',
      },
    ],
    communicationDraft:
      'We are thrilled to welcome so many of you! Extra seating and refreshments are all set—please keep your RSVP pass handy at the entrance for quick check-in.',
  },
  'Venue Cancellation': {
    summary:
      'Execute a rapid 24-hour venue pivot using pre-vetted nearby hotels, farmhouses, or community halls while keeping guest dates and vendor bookings intact.',
    budgetImpact: 'Est. 0% to +20% difference depending on standby venue rates',
    immediateActions: [
      'Confirm written refund/credit terms and release notice from the original venue.',
      'Call your top three backup venues with exact guest count, date, and time window.',
      'Notify caterers, decorators, and photographers immediately with the updated load-in address.',
      'Send one clear location pin update across WhatsApp, email, and your RSVP page.',
    ],
    alternativeArrangements: [
      {
        area: 'Venue Booking',
        owner: 'Event Lead',
        action: 'Lock a turnkey hall with built-in seating, AC, and power to minimize setup time.',
      },
      {
        area: 'Transport',
        owner: 'Logistics Lead',
        action: 'Station one coordinator at the old venue entrance for 60 minutes to redirect late arrivals.',
      },
      {
        area: 'Decor Adaptation',
        owner: 'Decor Vendor',
        action: 'Deploy modular freestanding arches and warm uplighting that fit any floor plan.',
      },
    ],
    communicationDraft:
      'Quick venue update: our celebration has moved to a wonderful new location just minutes away. Date and timing remain exactly the same—please follow the updated map pin below!',
  },
  'Key Vendor Unavailability': {
    summary:
      'Activate backup vendor referrals immediately, reassign critical deliverables to on-site team leads, and simplify affected touchpoints cleanly.',
    budgetImpact: 'Est. +5% to +12% rush-replacement buffer',
    immediateActions: [
      'Confirm in writing whether the vendor is delayed, sending a substitute, or fully unavailable.',
      'Tap your backup directory (venue partner list or sister vendor crew) within 15 minutes.',
      'Reallocate essential equipment and task ownership from the missing role to the floor captain.',
      'Adjust the run-of-show sequence if needed to buy a 20–30 minute recovery buffer.',
    ],
    alternativeArrangements: [
      {
        area: 'Photography',
        owner: 'Media Lead',
        action: 'Engage a freelance second shooter plus curated guest photo drop link.',
      },
      {
        area: 'Catering',
        owner: 'F&B Lead',
        action: 'Secure drop-off bulk platters from a trusted restaurant partner while maintaining live drinks.',
      },
      {
        area: 'MC / Host',
        owner: 'Program Lead',
        action: 'Hand pre-written speech cards and timing cues to a confident co-host or family member.',
      },
    ],
    communicationDraft:
      'Everything is moving right on schedule! We have made a small behind-the-scenes schedule tweak to keep the evening flowing smoothly. See you soon!',
  },
  'AV & Technical Failure': {
    summary:
      'Switch to backup wired mics and offline playlists while keeping guests engaged with smooth transitions so technical downtime goes largely unnoticed.',
    budgetImpact: 'Minimal (backup batteries, cables, rented PA speaker if needed)',
    immediateActions: [
      'Switch to wired handheld microphones if wireless receivers drop or suffer interference.',
      'Play pre-downloaded offline playlists from a charged phone or laptop connected via AUX.',
      'Power-cycle mixers and projectors one channel at a time to isolate faulty lines.',
      'Have the host pivot smoothly to an acoustic moment, toast, or table icebreaker during reboot.',
    ],
    alternativeArrangements: [
      {
        area: 'Backup Power',
        owner: 'Technical Lead',
        action: 'Route main audio mixer and stage lights through a dedicated UPS or backup generator.',
      },
      {
        area: 'Visuals',
        owner: 'Media Coordinator',
        action: 'Keep presentation slides saved on both USB drive and a local offline laptop copy.',
      },
      {
        area: 'Program Flow',
        owner: 'Event Host',
        action: 'Bring dinner announcements or open networking forward while AV completes reset.',
      },
    ],
    communicationDraft:
      'We are taking a quick pause for a sound check—grab a drink and enjoy the refreshments while we get the next segment ready!',
  },
};

export function EmergencySection({
  event,
  events = [],
  onSelectEvent,
  onOpenEvents,
  onLoadStarter,
  loadingStarter = false,
}: EmergencySectionProps) {
  const [scenario, setScenario] = useState<string>(SCENARIOS[0]);
  const [customScenario, setCustomScenario] = useState('');
  const [plans, setPlans] = useState<EmergencyPlanDoc[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    if (!event) {
      setPlans([]);
      return;
    }
    apiRequest<{ emergencyPlans: EmergencyPlanDoc[] }>(`/api/events/${event.id}`)
      .then((res) => setPlans(res.emergencyPlans || []))
      .catch(() => {});
  }, [event?.id]);

  const activeScenario = customScenario.trim() || scenario;
  const previewTemplate =
    PLAYBOOK_TEMPLATES[scenario as keyof typeof PLAYBOOK_TEMPLATES] ?? PLAYBOOK_TEMPLATES[SCENARIOS[0]];

  async function handleCopyDraft(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      // Clipboard API may be blocked in restricted iframes
    }
  }

  async function handleGenerate() {
    if (!event) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ plan: EmergencyPlanDoc }>('/api/ai/emergency-plan', {
        method: 'POST',
        body: { eventId: event.id, scenario: activeScenario },
      });
      setPlans((prev) => [res.plan, ...prev]);
      setCustomScenario('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate contingency plan.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#941C50] mb-1">
            {event ? `${event.name} · ${event.venue}` : 'Ready-to-Use Contingency Playbook Library'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Emergency Plan Generator
          </h1>
          {!event && (
            <p className="text-sm text-[#1A1614]/70 mt-1">
              Browse practical backup playbooks below right away. Create or select an event to generate tailored AI playbooks and save them to your workspace.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {events.length > 0 && onSelectEvent && (
            <select
              aria-label="Select event for emergency plans"
              value={event?.id ?? ''}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="px-3 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/15 text-xs font-medium text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
          {!event && onLoadStarter && events.length === 0 && (
            <button
              type="button"
              onClick={onLoadStarter}
              disabled={loadingStarter}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-[#1A1614] text-xs font-semibold hover:bg-[#FDF7E4] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {loadingStarter ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#941C50]" />}
              Load Sample Events
            </button>
          )}
          {!event && onOpenEvents && (
            <button
              type="button"
              onClick={onOpenEvents}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] transition-colors cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              Create Event
            </button>
          )}
        </div>
      </div>

      {/* Scenario Picker */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-6 space-y-4">
        <p className="text-xs font-semibold text-[#1A1614]">Choose a Risk Scenario</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SCENARIOS.map((item) => {
            const active = !customScenario.trim() && scenario === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setScenario(item);
                  setCustomScenario('');
                }}
                className={`text-left px-3.5 py-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1A1614] text-[#FFFCF4] border-[#1A1614]'
                    : 'bg-[#FFFCF4] text-[#1A1614] border-[#1A1614]/15 hover:border-[#1A1614]/40'
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>

        {event && (
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <input
              type="text"
              value={customScenario}
              onChange={(e) => setCustomScenario(e.target.value)}
              placeholder="Or describe a custom scenario (e.g., power outage during stage show)..."
              className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-xs text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            />
            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
              Generate Contingency Plan
            </button>
          </div>
        )}
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      {/* Standalone Ready-to-Use Playbook Preview */}
      {!event ? (
        <div className="bg-[#FFFFFF] border border-[#1A1614]/12 rounded-xl overflow-hidden">
          <div className="bg-[#1A1614] text-[#FFFCF4] px-6 py-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-[#E6C792]/90">Template Playbook</p>
              <h2 className="font-display text-xl font-semibold mt-0.5">{scenario}</h2>
            </div>
            <span className="text-xs text-[#E6C792]">{previewTemplate.budgetImpact}</span>
          </div>
          <div className="p-6 space-y-5">
            <p className="text-sm text-[#1A1614]/85 leading-relaxed">{previewTemplate.summary}</p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-semibold text-[#941C50] mb-2">Immediate First Steps</h3>
                <ol className="space-y-2 text-sm text-[#1A1614]/85 list-decimal list-inside">
                  {previewTemplate.immediateActions.map((act, i) => (
                    <li key={i}>{act}</li>
                  ))}
                </ol>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-[#941C50] mb-2">Alternative Arrangements</h3>
                <div className="space-y-2.5">
                  {previewTemplate.alternativeArrangements.map((alt, i) => (
                    <div key={i} className="text-xs pb-2 border-b border-[#1A1614]/8 last:border-0">
                      <p className="font-semibold text-[#1A1614]">
                        {alt.area} · {alt.owner}
                      </p>
                      <p className="text-[#1A1614]/75 mt-0.5">{alt.action}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-[#FFFCF4] border border-[#1A1614]/8 rounded-lg p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#1A1614] mb-1">Ready-to-Send Guest Update Draft</p>
                <p className="text-xs text-[#1A1614]/80 leading-relaxed">{previewTemplate.communicationDraft}</p>
              </div>
              <button
                type="button"
                onClick={() => handleCopyDraft(`tpl-${scenario}`, previewTemplate.communicationDraft)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FFFFFF] border border-[#1A1614]/15 text-xs font-medium text-[#1A1614] hover:border-[#941C50]/40 shrink-0 cursor-pointer"
              >
                {copiedId === `tpl-${scenario}` ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#941C50]" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copy Draft
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {plans.length === 0 ? (
            <p className="text-sm text-[#1A1614]/65 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-8 text-center">
              No contingency playbooks saved for this event yet. Pick a scenario above to generate and save a custom backup plan.
            </p>
          ) : (
            plans.map((plan) => (
              <div key={plan.id} className="bg-[#FFFFFF] border border-[#1A1614]/12 rounded-xl overflow-hidden">
                <div className="bg-[#1A1614] text-[#FFFCF4] px-6 py-4 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-xl font-semibold">{plan.scenario}</h2>
                  <span className="text-xs text-[#E6C792]">{plan.budgetImpact}</span>
                </div>
                <div className="p-6 space-y-5">
                  <p className="text-sm text-[#1A1614]/85 leading-relaxed">{plan.summary}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h3 className="text-xs font-semibold text-[#941C50] mb-2">Immediate First Steps</h3>
                      <ol className="space-y-2 text-sm text-[#1A1614]/85 list-decimal list-inside">
                        {plan.immediateActions.map((act, i) => (
                          <li key={i}>{act}</li>
                        ))}
                      </ol>
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-[#941C50] mb-2">Alternative Arrangements</h3>
                      <div className="space-y-2.5">
                        {plan.alternativeArrangements.map((alt, i) => (
                          <div key={i} className="text-xs pb-2 border-b border-[#1A1614]/8 last:border-0">
                            <p className="font-semibold text-[#1A1614]">
                              {alt.area} · {alt.owner}
                            </p>
                            <p className="text-[#1A1614]/75 mt-0.5">{alt.action}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#FFFCF4] border border-[#1A1614]/8 rounded-lg p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#1A1614] mb-1">Ready-to-Send Guest Update Draft</p>
                      <p className="text-xs text-[#1A1614]/80 leading-relaxed">{plan.communicationDraft}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyDraft(plan.id, plan.communicationDraft)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#FFFFFF] border border-[#1A1614]/15 text-xs font-medium text-[#1A1614] hover:border-[#941C50]/40 shrink-0 cursor-pointer"
                    >
                      {copiedId === plan.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#941C50]" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copy Draft
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
