import { useState } from 'react';
import {
  Check,
  Copy,
  Gamepad2,
  Loader2,
  Mic2,
  Package,
  RefreshCw,
  Sparkles,
  UtensilsCrossed,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/format';
import type {
  EventDoc,
  FoodMenuPlan,
  GamesEntertainmentPlan,
  ResourceVendorPlan,
  SpeechesAnnouncementsPlan,
} from '../../lib/types';

interface ExperiencePlanSectionProps {
  event: EventDoc | null;
  onEventUpdated: (event: EventDoc) => void;
}

type StudioTab = 'menu' | 'vendors' | 'games' | 'speeches';

const TABS: Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'menu', label: 'Food Menu', icon: UtensilsCrossed },
  { id: 'vendors', label: 'Vendors & Resources', icon: Package },
  { id: 'games', label: 'Games & Entertainment', icon: Gamepad2 },
  { id: 'speeches', label: 'Speeches & Announcements', icon: Mic2 },
];

const DIETARY_OPTIONS = [
  'Mixed (Vegetarian & Non-Vegetarian)',
  'Pure Vegetarian (South & North Indian)',
  'Jain & Vegetarian Friendly',
  'Vegan & Plant-Forward',
  'Global Fusion & Live Counters',
  'Kids & Family Friendly Buffet',
];

const LANGUAGE_OPTIONS = ['English', 'Telugu', 'Hindi', 'Tamil', 'Kannada'] as const;

const TONE_OPTIONS = [
  'Warm & Celebratory',
  'Formal & Dignified',
  'Youthful & Energetic',
  'Poetic & Emotional',
  'Crisp & Professional',
] as const;

export function ExperiencePlanSection({ event, onEventUpdated }: ExperiencePlanSectionProps) {
  const [tab, setTab] = useState<StudioTab>('menu');
  const [dietaryPreference, setDietaryPreference] = useState(DIETARY_OPTIONS[0]);
  const [speechLanguage, setSpeechLanguage] = useState<string>(event?.preferredLanguage || 'English');
  const [speechTone, setSpeechTone] = useState<string>(TONE_OPTIONS[0]);
  const [loadingTab, setLoadingTab] = useState<StudioTab | null>(null);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!event) {
    return (
      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#142B46] mb-2">AI Experience Studio</h2>
        <p className="text-sm text-[#142B46]/70">
          Select or create an event to generate food menus, vendor & equipment plans, games, and multilingual speeches.
        </p>
      </div>
    );
  }

  function copyText(key: string, text: string) {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  }

  async function generateMenu() {
    if (!event) return;
    setLoadingTab('menu');
    setError('');
    try {
      const res = await apiRequest<{ foodMenu: FoodMenuPlan }>('/api/ai/food-menu', {
        method: 'POST',
        body: { eventId: event.id, dietaryPreference },
      });
      onEventUpdated({ ...event, foodMenu: res.foodMenu });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate food menu.');
    } finally {
      setLoadingTab(null);
    }
  }

  async function generateVendors() {
    if (!event) return;
    setLoadingTab('vendors');
    setError('');
    try {
      const res = await apiRequest<{ resourcePlan: ResourceVendorPlan }>('/api/ai/resource-plan', {
        method: 'POST',
        body: { eventId: event.id },
      });
      onEventUpdated({ ...event, resourcePlan: res.resourcePlan });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate vendor & resource plan.');
    } finally {
      setLoadingTab(null);
    }
  }

  async function generateGames() {
    if (!event) return;
    setLoadingTab('games');
    setError('');
    try {
      const res = await apiRequest<{ entertainmentPlan: GamesEntertainmentPlan }>('/api/ai/entertainment-plan', {
        method: 'POST',
        body: { eventId: event.id },
      });
      onEventUpdated({ ...event, entertainmentPlan: res.entertainmentPlan });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate games & entertainment plan.');
    } finally {
      setLoadingTab(null);
    }
  }

  async function generateSpeeches() {
    if (!event) return;
    setLoadingTab('speeches');
    setError('');
    try {
      const res = await apiRequest<{ speechesPlan: SpeechesAnnouncementsPlan }>('/api/ai/speeches', {
        method: 'POST',
        body: { eventId: event.id, language: speechLanguage, tone: speechTone },
      });
      onEventUpdated({ ...event, speechesPlan: res.speechesPlan });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate speeches & announcements.');
    } finally {
      setLoadingTab(null);
    }
  }

  const menu = event.foodMenu;
  const resources = event.resourcePlan;
  const games = event.entertainmentPlan;
  const speeches = event.speechesPlan;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-medium text-[#2C7E79] mb-1">
          {event.name} · {event.category} · {event.expectedGuests} guests · {formatINR(event.budget)}
        </p>
        <h1 className="font-display text-3xl font-semibold text-[#142B46] tracking-tight">
          Menu, Vendors & Stage Script
        </h1>
        <p className="text-sm text-[#142B46]/70 mt-1">
          Generate tailored catering menus, vendor & equipment checklists, audience games, and multilingual speeches.
        </p>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#142B46]/12 pb-2" role="tablist">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setTab(t.id);
                setError('');
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#142B46] text-[#F5F0E6]'
                  : 'text-[#142B46]/70 hover:bg-[#E8E0D1]/70 hover:text-[#142B46]'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#E6A64C]' : ''}`} />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FCE8E6] border border-[#D93025]/25 text-sm text-[#A50E0E]">
          {error}
        </div>
      )}

      {/* TAB 1: FOOD MENU */}
      {tab === 'menu' && (
        <div className="space-y-5">
          <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="flex-1">
              <label htmlFor="dietary-select" className="block text-xs font-medium text-[#142B46]/75 mb-1.5">
                Guest Dietary Preference
              </label>
              <select
                id="dietary-select"
                value={dietaryPreference}
                onChange={(e) => setDietaryPreference(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              >
                {DIETARY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={generateMenu}
              disabled={loadingTab === 'menu'}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold hover:bg-[#1E3B5E] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {loadingTab === 'menu' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : menu ? (
                <RefreshCw className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#E6A64C]" />
              )}
              {loadingTab === 'menu' ? 'Designing Menu…' : menu ? 'Regenerate Menu' : 'Generate Food Menu'}
            </button>
          </div>

          {menu ? (
            <div className="space-y-5">
              <div className="bg-[#142B46] text-[#F5F0E6] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs text-[#8ED6D1] mb-1">Curated Catering Menu</p>
                  <h2 className="font-display text-2xl font-semibold">{menu.dietaryFocus}</h2>
                  <p className="text-xs text-[#F5F0E6]/75 mt-1">{menu.serviceNote}</p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-xs text-[#F5F0E6]/65">Estimated Per Plate</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-[#E6A64C]">
                    {formatINR(menu.estimatedPerPlateINR)}
                  </p>
                  <p className="text-[11px] font-mono text-[#F5F0E6]/65">
                    ~{formatINR(menu.estimatedPerPlateINR * event.expectedGuests)} total
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {[
                  { title: 'Welcome Drinks', items: menu.welcomeDrinks },
                  { title: 'Starters & Appetizers', items: menu.starters },
                  { title: 'Main Course', items: menu.mainCourse },
                  { title: 'Live Counters', items: menu.liveCounters },
                  { title: 'Desserts & Sweets', items: menu.desserts },
                ].map((course) => (
                  <div key={course.title} className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5">
                    <h3 className="font-display text-lg font-semibold text-[#142B46] mb-3">{course.title}</h3>
                    <ul className="space-y-2 text-sm text-[#142B46]/80">
                      {course.items.map((dish, idx) => (
                        <li key={idx} className="pb-2 border-b border-[#142B46]/8 last:border-0 last:pb-0">
                          {dish}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center text-sm text-[#142B46]/65">
              Choose a dietary preference and click <span className="font-semibold text-[#142B46]">Generate Food Menu</span> for a budget-aligned menu with live counters and per-plate estimates.
            </div>
          )}
        </div>
      )}

      {/* TAB 2: VENDORS & RESOURCES */}
      {tab === 'vendors' && (
        <div className="space-y-5">
          <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#142B46]/75 max-w-2xl">
              Generate recommended vendors with realistic INR cost bands, booking timelines, AV/equipment checklists, and staffing counts for <span className="font-semibold text-[#142B46]">{event.expectedGuests} guests</span>.
            </p>
            <button
              type="button"
              onClick={generateVendors}
              disabled={loadingTab === 'vendors'}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold hover:bg-[#1E3B5E] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {loadingTab === 'vendors' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : resources ? (
                <RefreshCw className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#E6A64C]" />
              )}
              {loadingTab === 'vendors' ? 'Building Plan…' : resources ? 'Regenerate Plan' : 'Suggest Vendors & Resources'}
            </button>
          </div>

          {resources ? (
            <div className="space-y-6">
              <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#142B46]/10 font-display text-lg font-semibold text-[#142B46]">
                  Recommended Vendors
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-[#142B46]/10 text-[#142B46]/60">
                        <th className="py-3 px-5">Vendor Role</th>
                        <th className="py-3 px-4">Scope</th>
                        <th className="py-3 px-4">Book Before</th>
                        <th className="py-3 px-4">Priority</th>
                        <th className="py-3 px-5 text-right">Est. Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#142B46]/8">
                      {resources.vendors.map((v, i) => (
                        <tr key={i}>
                          <td className="py-3 px-5 font-semibold text-[#142B46] whitespace-nowrap">{v.role}</td>
                          <td className="py-3 px-4 text-[#142B46]/75">{v.scope}</td>
                          <td className="py-3 px-4 text-[#142B46]/70 whitespace-nowrap">{v.bookBefore}</td>
                          <td className="py-3 px-4 whitespace-nowrap font-medium text-[#2C7E79]">{v.priority}</td>
                          <td className="py-3 px-5 text-right font-mono tabular-nums font-medium text-[#142B46] whitespace-nowrap">
                            {formatINR(v.estimatedCostINR)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#142B46]/10 font-display text-lg font-semibold text-[#142B46]">
                    Equipment & AV Checklist
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#142B46]/10 text-[#142B46]/60">
                          <th className="py-2.5 px-5">Item</th>
                          <th className="py-2.5 px-4">Qty</th>
                          <th className="py-2.5 px-4">Zone</th>
                          <th className="py-2.5 px-5">Purpose</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#142B46]/8">
                        {resources.equipment.map((eq, i) => (
                          <tr key={i}>
                            <td className="py-3 px-5 font-medium text-[#142B46]">{eq.item}</td>
                            <td className="py-3 px-4 font-mono tabular-nums text-[#2C7E79]">{eq.quantity}</td>
                            <td className="py-3 px-4 text-[#142B46]/70">{eq.zone}</td>
                            <td className="py-3 px-5 text-[#142B46]/75">{eq.purpose}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="lg:col-span-4 bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5">
                  <h3 className="font-display text-lg font-semibold text-[#142B46] mb-3">Staffing Plan</h3>
                  <ul className="divide-y divide-[#142B46]/8 text-xs">
                    {resources.staffing.map((st, i) => (
                      <li key={i} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#142B46]">{st.role}</p>
                          <p className="text-[#142B46]/60">{st.shift}</p>
                        </div>
                        <span className="font-mono tabular-nums text-sm font-semibold text-[#2C7E79]">
                          ×{st.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center text-sm text-[#142B46]/65">
              Click <span className="font-semibold text-[#142B46]">Suggest Vendors & Resources</span> to generate vendor budgets, AV/power gear lists, and event staffing allocations.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: GAMES & ENTERTAINMENT */}
      {tab === 'games' && (
        <div className="space-y-5">
          <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#142B46]/75 max-w-2xl">
              Generate interactive icebreakers, audience games, and live entertainment acts matched to your <span className="font-semibold text-[#142B46]">{event.audienceType}</span> crowd.
            </p>
            <button
              type="button"
              onClick={generateGames}
              disabled={loadingTab === 'games'}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold hover:bg-[#1E3B5E] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              {loadingTab === 'games' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : games ? (
                <RefreshCw className="w-4 h-4" />
              ) : (
                <Sparkles className="w-4 h-4 text-[#E6A64C]" />
              )}
              {loadingTab === 'games' ? 'Curating Fun…' : games ? 'Regenerate Ideas' : 'Generate Games & Acts'}
            </button>
          </div>

          {games ? (
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-xl font-semibold text-[#142B46] mb-3">Icebreakers</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {games.icebreakers.map((item, i) => (
                    <div key={i} className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5 flex flex-col justify-between gap-3">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="font-display text-base font-semibold text-[#142B46]">{item.name}</h4>
                          <span className="font-mono text-[11px] text-[#2C7E79] shrink-0">{item.duration}</span>
                        </div>
                        <p className="text-xs text-[#142B46]/75 leading-relaxed mt-2">{item.description}</p>
                      </div>
                      <div className="pt-3 border-t border-[#142B46]/10 text-[11px] text-[#142B46]/65 space-y-1">
                        <p><span className="font-semibold text-[#142B46]">Props:</span> {item.materials}</p>
                        <p><span className="font-semibold text-[#142B46]">Best for:</span> {item.audienceFit}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-display text-xl font-semibold text-[#142B46] mb-3">Main Activities & Stage Games</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {games.mainActivities.map((act, i) => (
                    <div key={i} className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5">
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-display text-lg font-semibold text-[#142B46]">{act.name}</h4>
                        <span className="font-mono text-[11px] text-[#B57B27] shrink-0">
                          {act.duration} · {act.energy}
                        </span>
                      </div>
                      <p className="text-sm text-[#142B46]/78 leading-relaxed mt-2">{act.description}</p>
                      <p className="text-xs text-[#142B46]/60 mt-3">
                        <span className="font-semibold text-[#142B46]">Materials:</span> {act.materials}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#142B46]/10 font-display text-lg font-semibold text-[#142B46]">
                  Live Entertainment Lineup
                </div>
                <div className="divide-y divide-[#142B46]/8">
                  {games.entertainmentIdeas.map((ent, i) => (
                    <div key={i} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="text-sm font-semibold text-[#142B46]">{ent.act}</p>
                        <p className="text-[#142B46]/65 mt-0.5">{ent.vibe} · Slot: {ent.slotTiming}</p>
                      </div>
                      <span className="font-mono tabular-nums font-semibold text-[#2C7E79] shrink-0">
                        Est. {formatINR(ent.estimatedCostINR)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center text-sm text-[#142B46]/65">
              Click <span className="font-semibold text-[#142B46]">Generate Games & Acts</span> for tailored icebreakers, interactive games, and live entertainment slots.
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SPEECHES & ANNOUNCEMENTS (MULTILINGUAL) */}
      {tab === 'speeches' && (
        <div className="space-y-5">
          <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
            <div className="sm:col-span-4">
              <label htmlFor="speech-lang" className="block text-xs font-medium text-[#142B46]/75 mb-1.5">
                Output Language (Multilingual)
              </label>
              <select
                id="speech-lang"
                value={speechLanguage}
                onChange={(e) => setSpeechLanguage(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              >
                {LANGUAGE_OPTIONS.map((lang) => (
                  <option key={lang} value={lang}>{lang}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="speech-tone" className="block text-xs font-medium text-[#142B46]/75 mb-1.5">
                Speaking Tone
              </label>
              <select
                id="speech-tone"
                value={speechTone}
                onChange={(e) => setSpeechTone(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              >
                {TONE_OPTIONS.map((tone) => (
                  <option key={tone} value={tone}>{tone}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-4">
              <button
                type="button"
                onClick={generateSpeeches}
                disabled={loadingTab === 'speeches'}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold hover:bg-[#1E3B5E] disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                {loadingTab === 'speeches' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : speeches ? (
                  <RefreshCw className="w-4 h-4" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#E6A64C]" />
                )}
                {loadingTab === 'speeches' ? 'Writing Script…' : speeches ? 'Regenerate Script' : 'Generate Speeches'}
              </button>
            </div>
          </div>

          {speeches ? (
            <div className="space-y-4">
              <p className="text-xs font-medium text-[#2C7E79]">
                Generated in {speeches.language} · Ready to read aloud or send to your anchor/emcee.
              </p>
              {[
                { key: 'welcome', title: 'Welcome Speech', body: speeches.welcomeSpeech },
                { key: 'opening', title: 'Opening Announcement', body: speeches.openingAnnouncement },
                { key: 'transition', title: 'Mid-Event Transition Cue', body: speeches.transitionCue },
                { key: 'closing', title: 'Closing Vote of Thanks', body: speeches.closingVoteOfThanks },
              ].map((block) => (
                <div key={block.key} className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="font-display text-lg font-semibold text-[#142B46]">{block.title}</h3>
                    <button
                      type="button"
                      onClick={() => copyText(block.key, block.body)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2C7E79] hover:underline cursor-pointer"
                    >
                      {copiedKey === block.key ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === block.key ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-sm text-[#142B46]/85 leading-relaxed whitespace-pre-line">{block.body}</p>
                </div>
              ))}

              {speeches.reminderMessages?.length > 0 && (
                <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6">
                  <h3 className="font-display text-lg font-semibold text-[#142B46] mb-3">
                    Guest Reminder Announcements
                  </h3>
                  <div className="space-y-3">
                    {speeches.reminderMessages.map((msg, i) => (
                      <div key={i} className="p-3.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/10 flex items-start justify-between gap-3">
                        <p className="text-xs text-[#142B46]/85 leading-relaxed">{msg}</p>
                        <button
                          type="button"
                          onClick={() => copyText(`rem-${i}`, msg)}
                          className="text-xs font-medium text-[#2C7E79] shrink-0 cursor-pointer"
                        >
                          {copiedKey === `rem-${i}` ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center text-sm text-[#142B46]/65">
              Select a language (<span className="font-semibold text-[#142B46]">English, Telugu, Hindi, Tamil, or Kannada</span>) and click <span className="font-semibold text-[#142B46]">Generate Speeches</span> for welcome speeches, announcements, and vote of thanks.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
