import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CalendarDays, CheckCircle2, Loader2, Lock, MapPin } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatShortDate } from '../lib/format';
import { getCategoryImage } from '../lib/media';
import type { EventCategory } from '../lib/types';
import { MediaImage } from './MediaImage';

interface PublicEventInfo {
  event: {
    id: string;
    name: string;
    category: EventCategory;
    date: string;
    startTime?: string;
    endTime: string;
    venue: string;
    location: string;
    dressCode: string;
    themeName: string;
    entryMode?: 'open' | 'invite_only';
  };
}

interface JoinedGuestResult {
  ok: boolean;
  guest: {
    name: string;
    group: string;
    plusOnes: number;
    mealPreference: string;
    inviteToken: string;
    checkedIn: boolean;
    checkedInAt?: string;
  };
}

export function PublicJoinPage({ eventId }: { eventId: string }) {
  const [info, setInfo] = useState<PublicEventInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [group, setGroup] = useState('Guest');
  const [plusOnes, setPlusOnes] = useState(0);
  const [mealPreference, setMealPreference] = useState<
    'Standard' | 'Vegetarian' | 'Vegan' | 'Jain' | 'No Preference'
  >('No Preference');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [joined, setJoined] = useState<JoinedGuestResult['guest'] | null>(null);
  const [passQrUrl, setPassQrUrl] = useState('');

  useEffect(() => {
    setLoading(true);
    apiRequest<PublicEventInfo>(`/api/public/events/${encodeURIComponent(eventId)}/join`, {
      skipAuth: true,
    })
      .then(setInfo)
      .catch((err) => setError(err instanceof Error ? err.message : 'Event QR link is invalid.'))
      .finally(() => setLoading(false));
  }, [eventId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await apiRequest<JoinedGuestResult>(
        `/api/public/events/${encodeURIComponent(eventId)}/join`,
        {
          method: 'POST',
          skipAuth: true,
          body: {
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            group,
            plusOnes,
            mealPreference,
            note: note.trim(),
          },
        }
      );
      setJoined(res.guest);
      const qr = await QRCode.toDataURL(res.guest.inviteToken, {
        width: 220,
        margin: 2,
        color: { dark: '#1A1614', light: '#FFFFFF' },
      });
      setPassQrUrl(qr);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete check-in.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFCF4] flex items-center justify-center p-6">
        <Loader2 className="w-6 h-6 animate-spin text-[#1A1614]" />
      </div>
    );
  }

  if (error && !info) {
    return (
      <div className="min-h-screen bg-[#FFFCF4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FFFFFF] rounded-xl border border-[#1A1614]/10 p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#1A1614] mb-2">
            Event Unavailable
          </h1>
          <p className="text-sm text-[#1A1614]/70 mb-6">{error}</p>
          <a href="/" className="text-sm font-medium text-[#941C50] hover:underline">
            Go to ENE-Repeat
          </a>
        </div>
      </div>
    );
  }

  if (!info) return null;

  return (
    <div className="min-h-screen bg-[#FFFCF4] py-10 px-4 sm:px-6">
      <div className="max-w-xl mx-auto bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 overflow-hidden">
        <div className="relative h-48 bg-[#1A1614]">
          <MediaImage
            src={getCategoryImage(info.event.category)}
            alt={info.event.name}
            className="w-full h-full object-cover"
            fallbackLabel={info.event.name}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14100F]/88 via-[#1A1614]/40 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 text-[#FFFFFF]">
            <p className="text-xs text-[#E6C792] mb-1">
              Event Check-In · {info.event.category}
              {info.event.themeName ? ` · ${info.event.themeName}` : ''}
            </p>
            <h1 className="font-display text-2xl font-semibold leading-tight">{info.event.name}</h1>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="space-y-2 pb-6 mb-6 border-b border-[#1A1614]/10 text-sm text-[#1A1614]/80">
            <p className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#941C50] shrink-0" />
              <span>
                {formatShortDate(info.event.date)} ·{' '}
                {info.event.startTime
                  ? `${info.event.startTime} – ${info.event.endTime}`
                  : `Until ${info.event.endTime}`}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#941C50] shrink-0" />
              <span>
                {info.event.venue}, {info.event.location}
              </span>
            </p>
            {info.event.dressCode && (
              <p className="text-xs text-[#1A1614]/65 pt-1">Dress code: {info.event.dressCode}</p>
            )}
          </div>

          {info.event.entryMode === 'invite_only' ? (
            <div className="text-center space-y-3 py-4">
              <div className="w-12 h-12 rounded-full bg-[#F7E8EE] text-[#941C50] flex items-center justify-center mx-auto">
                <Lock className="w-6 h-6" />
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#1A1614]">
                Invite-Only Event
              </h2>
              <p className="text-sm text-[#1A1614]/75 max-w-sm mx-auto leading-relaxed">
                Entry to this event is restricted to approved guests. Please present your unique personal QR invitation pass at the entrance for verification.
              </p>
            </div>
          ) : joined ? (
            <div className="text-center space-y-4 py-2">
              <CheckCircle2 className="w-10 h-10 text-[#941C50] mx-auto" />
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1A1614]">
                  You're checked in, {joined.name}!
                </h2>
                <p className="text-sm text-[#1A1614]/70 mt-1">
                  Your details have been added live to the organizer's guest list.
                </p>
              </div>
              {passQrUrl && (
                <div className="pt-2 flex flex-col items-center">
                  <img
                    src={passQrUrl}
                    alt="Your personal entry QR pass"
                    className="w-44 h-44 rounded-lg border border-[#1A1614]/15"
                  />
                  <p className="font-mono text-xs text-[#1A1614]/75 mt-2">
                    Pass Code: {joined.inviteToken}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#1A1614]">
                  Welcome! Check in to join this event
                </h2>
                <p className="text-xs text-[#1A1614]/65 mt-0.5">
                  Enter your details below and you will appear on the organizer's guest list immediately.
                </p>
              </div>

              {error && (
                <p className="text-sm text-[#A50E0E] bg-[#FCE8E6] p-3 rounded-lg">{error}</p>
              )}

              <div>
                <label htmlFor="join-name" className="block text-xs font-medium text-[#1A1614]/75 mb-1">
                  Full Name *
                </label>
                <input
                  id="join-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="join-email" className="block text-xs font-medium text-[#1A1614]/75 mb-1">
                    Email (optional)
                  </label>
                  <input
                    id="join-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="join-phone" className="block text-xs font-medium text-[#1A1614]/75 mb-1">
                    Phone (optional)
                  </label>
                  <input
                    id="join-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="join-group" className="block text-xs font-medium text-[#1A1614]/75 mb-1">
                    Group
                  </label>
                  <select
                    id="join-group"
                    value={group}
                    onChange={(e) => setGroup(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
                  >
                    <option value="Guest">Guest</option>
                    <option value="Family">Family</option>
                    <option value="Friends">Friends</option>
                    <option value="VIP">VIP</option>
                    <option value="Colleague">Colleague</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="join-plus" className="block text-xs font-medium text-[#1A1614]/75 mb-1">
                    Additional Guests
                  </label>
                  <select
                    id="join-plus"
                    value={plusOnes}
                    onChange={(e) => setPlusOnes(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
                  >
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n === 0 ? 'Just me' : `+${n}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="join-meal" className="block text-xs font-medium text-[#1A1614]/75 mb-1">
                    Meal
                  </label>
                  <select
                    id="join-meal"
                    value={mealPreference}
                    onChange={(e) => setMealPreference(e.target.value as typeof mealPreference)}
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
                  >
                    <option value="No Preference">No Preference</option>
                    <option value="Vegetarian">Vegetarian</option>
                    <option value="Vegan">Vegan</option>
                    <option value="Jain">Jain</option>
                    <option value="Standard">Standard</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="join-note" className="block text-xs font-medium text-[#1A1614]/75 mb-1">
                  Note (optional)
                </label>
                <textarea
                  id="join-note"
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Dietary needs or warm wishes..."
                  className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-sm font-semibold hover:bg-[#2E2724] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Check In & Join Guest List
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
