import { useState } from 'react';
import { Check, Loader2, LogOut } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { SafeUser } from '../../lib/types';

interface ProfileSectionProps {
  user: SafeUser;
  onUserUpdated: (user: SafeUser) => void;
  onLogout: () => void;
}

export function ProfileSection({ user, onUserUpdated, onLogout }: ProfileSectionProps) {
  const [name, setName] = useState(user.name);
  const [organization, setOrganization] = useState(user.organization);
  const [city, setCity] = useState(user.city);
  const [preferredLanguage, setPreferredLanguage] = useState(user.preferredLanguage);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const res = await apiRequest<{ user: SafeUser }>('/api/auth/profile', {
        method: 'PATCH',
        body: { name, organization, city, preferredLanguage },
      });
      onUserUpdated(res.user);
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#142B46] tracking-tight">Profile Settings</h1>
        <p className="text-sm text-[#142B46]/70 mt-1">
          {user.email} · {user.role === 'admin' ? 'Administrator' : 'Event Organizer'}
        </p>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}

      <form onSubmit={handleSave} className="bg-[#FCF9F4] border border-[#142B46]/10 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Full Name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Organization / College</label>
            <input value={organization} onChange={(e) => setOrganization(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#142B46]/75 mb-1">City</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-[#142B46]/75 mb-1">Preferred Language</label>
          <select value={preferredLanguage} onChange={(e) => setPreferredLanguage(e.target.value as typeof preferredLanguage)} className="w-full px-3.5 py-2.5 rounded-lg bg-[#F5F0E6] border border-[#142B46]/20 text-sm">
            <option value="English">English</option>
            <option value="Telugu">Telugu</option>
            <option value="Hindi">Hindi</option>
          </select>
        </div>

        <div className="pt-3 flex items-center justify-between gap-4 border-t border-[#142B46]/10">
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A50E0E] hover:underline cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#142B46] text-[#F5F0E6] text-xs font-semibold hover:bg-[#1E3B5E] cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4 text-[#8ED6D1]" /> : null}
            {saved ? 'Saved' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
