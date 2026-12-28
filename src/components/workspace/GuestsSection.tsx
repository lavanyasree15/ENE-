import { useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Loader2, Plus, QrCode, ScanLine, Sparkles, Trash2, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { EventDoc, GuestDoc } from '../../lib/types';

interface GuestsSectionProps {
  event: EventDoc | null;
  guests: GuestDoc[];
  onGuestsChange: (guests: GuestDoc[]) => void;
}

export function GuestsSection({ event, guests, onGuestsChange }: GuestsSectionProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [group, setGroup] = useState('Friends');
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [qrGuest, setQrGuest] = useState<{ guest: GuestDoc; url: string } | null>(null);
  const [scanCode, setScanCode] = useState('');
  const [checkInMsg, setCheckInMsg] = useState('');
  const [suggestCount, setSuggestCount] = useState(8);
  const [generatingGuests, setGeneratingGuests] = useState(false);
  const [error, setError] = useState('');

  if (!event) {
    return (
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-10 text-center">
        <h2 className="font-display text-2xl font-semibold text-[#1A1614] mb-2">Guest Management & QR Check-In</h2>
        <p className="text-sm text-[#1A1614]/70">Select an event to manage invites, RSVPs, and entry passes.</p>
      </div>
    );
  }

  const accepted = guests.filter((g) => g.rsvpStatus === 'Accept').reduce((s, g) => s + 1 + g.plusOnes, 0);
  const checkedIn = guests.filter((g) => g.checkedIn).reduce((s, g) => s + 1 + g.plusOnes, 0);
  const maybe = guests.filter((g) => g.rsvpStatus === 'Maybe').length;
  const declined = guests.filter((g) => g.rsvpStatus === 'Decline').length;

  async function handleAddGuest(e: React.FormEvent) {
    e.preventDefault();
    if (!event || !name.trim()) return;
    setSaving(true);
    setError('');
    try {
      const res = await apiRequest<{ guest: GuestDoc }>(`/api/events/${event.id}/guests`, {
        method: 'POST',
        body: { name, email, phone, group },
      });
      onGuestsChange([res.guest, ...guests]);
      setName('');
      setEmail('');
      setPhone('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add guest.');
    } finally {
      setSaving(false);
    }
  }

  async function showQr(guest: GuestDoc) {
    const url = await QRCode.toDataURL(guest.inviteToken, {
      width: 240,
      margin: 2,
      color: { dark: '#1A1614', light: '#FFFFFF' },
    });
    setQrGuest({ guest, url });
  }

  function copyInviteLink(guest: GuestDoc) {
    const link = `${window.location.origin}/rsvp/${guest.inviteToken}`;
    navigator.clipboard?.writeText(link);
    setCopiedId(guest.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  async function handleCheckInCode(e: React.FormEvent) {
    e.preventDefault();
    if (!scanCode.trim()) return;
    setError('');
    setCheckInMsg('');
    try {
      const res = await apiRequest<{ guest: GuestDoc; eventName: string }>('/api/guests/checkin-token', {
        method: 'POST',
        body: { inviteToken: scanCode.trim() },
      });
      onGuestsChange(guests.map((g) => (g.id === res.guest.id ? res.guest : g)));
      setCheckInMsg(`${res.guest.name} checked in successfully.`);
      setScanCode('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in failed.');
    }
  }

  async function toggleCheckIn(guest: GuestDoc) {
    try {
      const res = await apiRequest<{ guest: GuestDoc }>(`/api/guests/${guest.id}`, {
        method: 'PATCH',
        body: { checkedIn: !guest.checkedIn },
      });
      onGuestsChange(guests.map((g) => (g.id === guest.id ? res.guest : g)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update check-in status.');
    }
  }

  async function removeGuest(id: string) {
    try {
      await apiRequest(`/api/guests/${id}`, { method: 'DELETE' });
      onGuestsChange(guests.filter((g) => g.id !== id));
    } catch {
      // ignore
    }
  }

  async function handleGenerateGuests() {
    if (!event) return;
    setGeneratingGuests(true);
    setError('');
    setCheckInMsg('');
    try {
      const res = await apiRequest<{ guests: GuestDoc[] }>('/api/ai/guest-suggestions', {
        method: 'POST',
        body: { eventId: event.id, count: suggestCount },
      });
      const existingIds = new Set(guests.map((g) => g.id));
      const fresh = res.guests.filter((g) => !existingIds.has(g.id));
      onGuestsChange([...fresh, ...guests]);
      setCheckInMsg(`Generated ${fresh.length} categorized guest entries with public RSVP links & QR passes.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate guest list.');
    } finally {
      setGeneratingGuests(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#941C50] mb-1">{event.name}</p>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Guests & QR Check-In
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Number of guests to suggest"
            value={suggestCount}
            onChange={(e) => setSuggestCount(Number(e.target.value))}
            className="px-2.5 py-2 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-xs"
          >
            <option value={6}>6 guests</option>
            <option value={10}>10 guests</option>
            <option value={15}>15 guests</option>
          </select>
          <button
            type="button"
            onClick={handleGenerateGuests}
            disabled={generatingGuests}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {generatingGuests ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            AI Generate Guest List
          </button>
        </div>
      </div>

      {/* RSVP Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-4">
          <p className="text-xs text-[#1A1614]/60">Confirmed Headcount</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#941C50] mt-1">{accepted}</p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-4">
          <p className="text-xs text-[#1A1614]/60">Checked In</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614] mt-1">{checkedIn}</p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-4">
          <p className="text-xs text-[#1A1614]/60">Maybe</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#9E7434] mt-1">{maybe}</p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-4">
          <p className="text-xs text-[#1A1614]/60">Declined</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614]/60 mt-1">{declined}</p>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}
      {checkInMsg && <div className="p-3.5 rounded-lg bg-[#F7E8EE]/50 text-sm text-[#1A1614]">{checkInMsg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Add Guest */}
        <form onSubmit={handleAddGuest} className="lg:col-span-8 bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Guest Name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Meera Nair" className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Optional" className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Group</label>
            <input value={group} onChange={(e) => setGroup(e.target.value)} placeholder="VIP / Faculty" className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm" />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Add Guest
          </button>
        </form>

        {/* QR Pass Code Check-In */}
        <form onSubmit={handleCheckInCode} className="lg:col-span-4 bg-[#1A1614] text-[#FFFCF4] rounded-xl p-5 flex flex-col justify-between gap-3">
          <label htmlFor="qr-code-input" className="text-xs font-medium text-[#E6C792] flex items-center gap-1.5">
            <ScanLine className="w-4 h-4" />
            Desk Check-In by Pass Code
          </label>
          <div className="flex gap-2">
            <input
              id="qr-code-input"
              value={scanCode}
              onChange={(e) => setScanCode(e.target.value)}
              placeholder="Paste QR pass code"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#14100F] border border-[#FFFCF4]/20 text-xs font-mono text-white"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Check In
            </button>
          </div>
        </form>
      </div>

      {/* Guest Table */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl overflow-hidden">
        {guests.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#1A1614]/65">
            No guests added yet. Add guests above to generate login-free RSVP links and QR passes.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A1614]/10 text-xs text-[#1A1614]/60 font-medium">
                  <th className="py-3.5 px-5">Guest</th>
                  <th className="py-3.5 px-4">RSVP</th>
                  <th className="py-3.5 px-4">Meal</th>
                  <th className="py-3.5 px-4">Pass Code</th>
                  <th className="py-3.5 px-4">Check-In</th>
                  <th className="py-3.5 px-5 text-right">Invite / QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1614]/8 text-xs">
                {guests.map((g) => (
                  <tr key={g.id}>
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-sm text-[#1A1614]">{g.name}</p>
                      <p className="text-[#1A1614]/60">{g.group}{g.plusOnes > 0 ? ` · +${g.plusOnes}` : ''}</p>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#1A1614]">{g.rsvpStatus}</td>
                    <td className="py-3.5 px-4 text-[#1A1614]/70">{g.mealPreference}</td>
                    <td className="py-3.5 px-4 font-mono text-[#1A1614]/75">{g.inviteToken}</td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => toggleCheckIn(g)}
                        className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                          g.checkedIn ? 'bg-[#F7E8EE] text-[#1A1614]' : 'bg-[#FDF7E4] text-[#1A1614]/80 hover:bg-[#E8DECE]'
                        }`}
                      >
                        {g.checkedIn ? 'Checked In' : 'Mark Arrived'}
                      </button>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-1">
                      <button
                        type="button"
                        onClick={() => copyInviteLink(g)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#FFFCF4] border border-[#1A1614]/15 hover:border-[#1A1614]/40 cursor-pointer"
                        title="Copy public RSVP link"
                      >
                        {copiedId === g.id ? <Check className="w-3.5 h-3.5 text-[#941C50]" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedId === g.id ? 'Copied' : 'RSVP Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => showQr(g)}
                        className="p-1.5 text-[#1A1614]/75 hover:text-[#1A1614] cursor-pointer"
                        aria-label={`Show QR pass for ${g.name}`}
                      >
                        <QrCode className="w-4 h-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeGuest(g.id)}
                        className="p-1.5 text-[#1A1614]/50 hover:text-[#A50E0E] cursor-pointer"
                        aria-label={`Remove ${g.name}`}
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* QR Modal */}
      {qrGuest && (
        <div className="fixed inset-0 z-50 bg-[#14100F]/65 flex items-center justify-center p-4" onClick={() => setQrGuest(null)}>
          <div className="bg-[#FFFFFF] rounded-2xl max-w-sm w-full p-6 text-center space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#1A1614]">{qrGuest.guest.name}</h3>
              <button type="button" onClick={() => setQrGuest(null)} className="p-1 text-[#1A1614]/60 cursor-pointer" aria-label="Close QR">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={qrGuest.url} alt="QR Check-In Pass" className="w-52 h-52 mx-auto rounded-lg border border-[#1A1614]/15" />
            <p className="font-mono text-xs text-[#1A1614]/75">Code: {qrGuest.guest.inviteToken}</p>
            <a
              href={`/rsvp/${qrGuest.guest.inviteToken}`}
              target="_blank"
              rel="noreferrer"
              className="block w-full py-2 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-medium"
            >
              Open Public RSVP Page
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
