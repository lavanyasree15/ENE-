import { useState } from 'react';
import { Loader2, RefreshCw, Wand2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatINR } from '../../lib/format';
import type { EventDNA, EventDoc } from '../../lib/types';

interface EventDnaSectionProps {
  event: EventDoc | null;
  onEventUpdated: (event: EventDoc) => void;
}

export function EventDnaSection({ event, onEventUpdated }: EventDnaSectionProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [customVibe, setCustomVibe] = useState(event?.themePreferences || '');

  if (!event) {
    return (
      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#142B46] mb-2">Event DNA & Vibe Matcher</h2>
        <p className="text-sm text-[#142B46]/70">Create or select an event to generate a tailored identity.</p>
      </div>
    );
  }

  async function handleGenerate() {
    if (!event) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ dna: EventDNA }>('/api/ai/event-dna', {
        method: 'POST',
        body: {
          eventId: event.id,
          name: event.name,
          category: event.category,
          budget: event.budget,
          expectedGuests: event.expectedGuests,
          audienceType: event.audienceType,
          themePreferences: customVibe || event.themePreferences,
          purpose: event.purpose,
          preferredLanguage: event.preferredLanguage,
        },
      });
      onEventUpdated({ ...event, dna: res.dna });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate Event DNA.');
    } finally {
      setLoading(false);
    }
  }

  const dna = event.dna;

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2C7E79] mb-1">
            {event.name} · {event.category} · {formatINR(event.budget)}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#142B46] tracking-tight">
            AI Event DNA & Vibe Matcher
          </h1>
        </div>
        <button
          type="button"
          onClick={handleGenerate}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold hover:bg-[#1E3B5E] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : dna ? (
            <RefreshCw className="w-4 h-4" />
          ) : (
            <Wand2 className="w-4 h-4 text-[#E6A64C]" />
          )}
          {loading ? 'Crafting Event DNA…' : dna ? 'Regenerate DNA' : 'Generate Event DNA'}
        </button>
      </div>

      {/* Direction Input */}
      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-5">
        <label htmlFor="dna-vibe" className="block text-xs font-medium text-[#142B46]/75 mb-2">
          Creative Direction / Theme Preference
        </label>
        <input
          id="dna-vibe"
          type="text"
          value={customVibe}
          onChange={(e) => setCustomVibe(e.target.value)}
          placeholder="e.g. Understated coastal dusk, brass lanterns, nostalgic vinyl..."
          className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
        />
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-[#FCE8E6] border border-[#D93025]/25 text-sm text-[#A50E0E]">
          {error}
        </div>
      )}

      {loading && (
        <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-12 text-center">
          <div className="w-10 h-10 rounded-full border-2 border-[#142B46]/15 border-t-[#E6A64C] animate-spin mx-auto mb-4" />
          <p className="font-display text-lg text-[#142B46]">Designing your event identity</p>
          <p className="text-xs text-[#142B46]/60 mt-1">
            Balancing color palette, decor, music, and activities for {event.expectedGuests} guests.
          </p>
        </div>
      )}

      {!loading && dna && (
        <div className="space-y-6">
          {/* Theme Banner */}
          <div className="bg-[#142B46] text-[#F5F0E6] rounded-xl p-7">
            <p className="text-xs text-[#8ED6D1] mb-2">Generated Identity</p>
            <h2 className="font-display text-3xl font-semibold text-[#FCF9F4] mb-3">{dna.themeName}</h2>
            <p className="text-sm text-[#F5F0E6]/80 leading-relaxed max-w-3xl">{dna.themeSummary}</p>
            <p className="text-xs text-[#E6A64C] mt-4">Ambience: {dna.ambience}</p>
          </div>

          {/* Color Palette */}
          <div>
            <h3 className="font-display text-lg font-semibold text-[#142B46] mb-3">Color Palette</h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {dna.colorPalette.map((swatch) => (
                <div key={swatch.hex + swatch.name} className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl overflow-hidden">
                  <div className="h-24 w-full" style={{ backgroundColor: swatch.hex }} />
                  <div className="p-4">
                    <p className="font-semibold text-sm text-[#142B46]">{swatch.name}</p>
                    <p className="font-mono text-xs text-[#142B46]/60 mt-0.5">{swatch.hex}</p>
                    <p className="text-xs text-[#142B46]/70 mt-2 leading-relaxed">{swatch.usage}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Structured Identity Details */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6">
              <h3 className="font-display text-lg font-semibold text-[#142B46] mb-3">Decoration Ideas</h3>
              <ul className="space-y-2.5 text-sm text-[#142B46]/80">
                {dna.decorationIdeas.map((item, idx) => (
                  <li key={idx} className="pb-2.5 border-b border-[#142B46]/8 last:border-0 last:pb-0">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {dna.venueArrangements && dna.venueArrangements.length > 0 && (
              <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6">
                <h3 className="font-display text-lg font-semibold text-[#142B46] mb-3">Venue Arrangements & Layout</h3>
                <ul className="space-y-2.5 text-sm text-[#142B46]/80">
                  {dna.venueArrangements.map((item, idx) => (
                    <li key={idx} className="pb-2.5 border-b border-[#142B46]/8 last:border-0 last:pb-0">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6">
              <h3 className="font-display text-lg font-semibold text-[#142B46] mb-3">Activity Suggestions</h3>
              <ul className="space-y-2.5 text-sm text-[#142B46]/80">
                {dna.activitySuggestions.map((item, idx) => (
                  <li key={idx} className="pb-2.5 border-b border-[#142B46]/8 last:border-0 last:pb-0">
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6">
              <h3 className="font-display text-lg font-semibold text-[#142B46] mb-3">Music Suggestions</h3>
              <ul className="space-y-2 text-sm text-[#142B46]/80">
                {dna.musicSuggestions.map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>

            <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6 space-y-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#142B46] mb-1">Dress Code</h3>
                <p className="text-sm text-[#142B46]/80 leading-relaxed">{dna.dressCode}</p>
              </div>
              <div className="pt-3 border-t border-[#142B46]/10">
                <h3 className="font-display text-lg font-semibold text-[#142B46] mb-1">Invitation Style</h3>
                <p className="text-sm text-[#142B46]/80 leading-relaxed">{dna.invitationStyle}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {!loading && !dna && (
        <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-10 text-center">
          <p className="text-sm text-[#142B46]/70">
            Click <span className="font-semibold text-[#142B46]">Generate Event DNA</span> above to create a personalized theme, palette, decor, music, and invitation concept tailored to this event.
          </p>
        </div>
      )}
    </div>
  );
}
