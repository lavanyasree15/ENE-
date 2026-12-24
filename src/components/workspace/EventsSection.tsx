import { useState } from 'react';
import { Loader2, Pencil, Plus, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatINR, formatShortDate } from '../../lib/format';
import { EVENT_CATEGORIES, type EventCategory, type EventDoc, type EventStatus } from '../../lib/types';

interface EventsSectionProps {
  events: EventDoc[];
  selectedEventId: string;
  presetCategory?: EventCategory;
  onSelectEvent: (event: EventDoc) => void;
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

const EMPTY_FORM = (category: EventCategory = 'Celebration') => ({
  name: '',
  category,
  date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  startTime: '18:00',
  endTime: '22:00',
  venue: '',
  venueCapacity: 250,
  expectedGuests: 150,
  budget: 200000,
  location: 'Hyderabad',
  audienceType: 'Friends, family & colleagues',
  purpose: '',
  preferredLanguage: 'English' as 'English' | 'Telugu' | 'Hindi',
  themePreferences: THEME_OPTIONS[0],
  status: 'Planning' as EventStatus,
});

export function EventsSection({ events, selectedEventId, presetCategory, onSelectEvent, onChanged }: EventsSectionProps) {
  const [showForm, setShowForm] = useState(events.length === 0 || Boolean(presetCategory));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(() => EMPTY_FORM(presetCategory));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function startCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM('Celebration'));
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
    setShowForm(true);
    setError('');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingId) {
        const res = await apiRequest<{ event: EventDoc }>(`/api/events/${editingId}`, {
          method: 'PATCH',
          body: form,
        });
        onSelectEvent(res.event);
      } else {
        const res = await apiRequest<{ event: EventDoc }>('/api/events', {
          method: 'POST',
          body: form,
        });
        onSelectEvent(res.event);
      }
      setShowForm(false);
      setEditingId(null);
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
          <h1 className="font-display text-3xl font-semibold text-[#142B46] tracking-tight">Events</h1>
          <p className="text-sm text-[#142B46]/70 mt-1">
            Create, edit, and organize every celebration in your workspace.
          </p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-medium hover:bg-[#1E3B5E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Create Event
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="bg-[#FCF9F4] border border-[#142B46]/15 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#142B46]/10">
            <h2 className="font-display text-xl font-semibold text-[#142B46]">
              {editingId ? 'Edit Event Details' : 'New Event'}
            </h2>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="p-1.5 text-[#142B46]/60 hover:text-[#142B46] cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Event Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Annual Cultural Night 2027"
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as EventCategory })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              >
                {EVENT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Date</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Start Time</label>
              <input
                type="time"
                value={form.startTime}
                onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">End Time</label>
              <input
                type="time"
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Venue</label>
              <input
                type="text"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Convention Hall / Courtyard"
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Location (City)</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Hyderabad, Telangana"
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Preferred Language</label>
              <select
                value={form.preferredLanguage}
                onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value as typeof form.preferredLanguage })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              >
                <option value="English">English</option>
                <option value="Telugu">Telugu</option>
                <option value="Hindi">Hindi</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Expected Guests</label>
              <input
                type="number"
                min={1}
                required
                value={form.expectedGuests}
                onChange={(e) => setForm({ ...form, expectedGuests: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Venue Capacity</label>
              <input
                type="number"
                min={10}
                value={form.venueCapacity}
                onChange={(e) => setForm({ ...form, venueCapacity: Number(e.target.value) })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Budget (INR ₹)</label>
              <input
                type="number"
                min={5000}
                step={1000}
                required
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Theme Preference</label>
              <select
                value={form.themePreferences || THEME_OPTIONS[0]}
                onChange={(e) => setForm({ ...form, themePreferences: e.target.value })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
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
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Audience Type</label>
              <input
                type="text"
                value={form.audienceType}
                onChange={(e) => setForm({ ...form, audienceType: e.target.value })}
                placeholder="Final-year students, extended family, engineering leaders..."
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Event Purpose</label>
              <textarea
                rows={2}
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                placeholder="What should guests remember when they leave?"
                className="w-full px-3.5 py-2 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-lg border border-[#142B46]/20 text-xs font-medium text-[#142B46] hover:bg-[#E8E0D1]/60 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold hover:bg-[#1E3B5E] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingId ? 'Save Changes' : 'Create Event'}
            </button>
          </div>
        </form>
      )}

      {/* Event Table */}
      <div className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl overflow-hidden">
        {events.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#142B46]/65">
            No events yet. Use the Create Event button above to add your first celebration.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#142B46]/10 text-xs text-[#142B46]/60 font-medium">
                  <th className="py-3.5 px-5">Event</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Guests</th>
                  <th className="py-3.5 px-4 text-right">Budget</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#142B46]/8 text-sm">
                {events.map((evt) => {
                  const isActive = evt.id === selectedEventId;
                  return (
                    <tr
                      key={evt.id}
                      onClick={() => onSelectEvent(evt)}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-[#CBECE9]/30' : 'hover:bg-[#F5F0E6]/70'
                      }`}
                    >
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-[#142B46]">{evt.name}</p>
                        <p className="text-xs text-[#142B46]/60">{evt.category} · {evt.venue}</p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#142B46]/80 whitespace-nowrap">
                        {formatShortDate(evt.date)}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-medium text-[#2C7E79] whitespace-nowrap">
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
                          className="p-1.5 text-[#142B46]/65 hover:text-[#142B46] cursor-pointer"
                          aria-label={`Edit ${evt.name}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(evt.id)}
                          className="p-1.5 text-[#142B46]/55 hover:text-[#A50E0E] cursor-pointer ml-1"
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
    </div>
  );
}
