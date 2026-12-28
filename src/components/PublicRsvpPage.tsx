import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { CalendarDays, CheckCircle2, Loader2, MapPin } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatShortDate } from '../lib/format';
import { getCategoryImage } from '../lib/media';
import type { EventCategory } from '../lib/types';
import { MediaImage } from './MediaImage';

interface PublicRsvpData {
  event: {
    name: string;
    category: EventCategory;
    date: string;
    startTime?: string;
    endTime: string;
    venue: string;
    location: string;
    dressCode: string;
    themeName: string;
  };
  guest: {
    name: string;
    rsvpStatus: 'Pending' | 'Accept' | 'Decline' | 'Maybe';
    plusOnes: number;
    mealPreference: 'Standard' | 'Vegetarian' | 'Vegan' | 'Jain' | 'No Preference';
    note: string;
    inviteToken: string;
    checkedIn: boolean;
  };
}

export function PublicRsvpPage({ token }: { token: string }) {
  const [data, setData] = useState<PublicRsvpData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [status, setStatus] = useState<'Accept' | 'Decline' | 'Maybe'>('Accept');
  const [plusOnes, setPlusOnes] = useState(0);
  const [mealPreference, setMealPreference] = useState<'Standard' | 'Vegetarian' | 'Vegan' | 'Jain' | 'No Preference'>('No Preference');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    setLoading(true);
    apiRequest<PublicRsvpData>(`/api/public/rsvp/${encodeURIComponent(token)}`, { skipAuth: true })
      .then((res) => {
        setData(res);
        setPlusOnes(res.guest.plusOnes);
        setMealPreference(res.guest.mealPreference);
        setNote(res.guest.note || '');
        if (res.guest.rsvpStatus !== 'Pending') {
          setStatus(res.guest.rsvpStatus);
          setSubmitted(true);
        }
        QRCode.toDataURL(res.guest.inviteToken, { width: 220, margin: 2, color: { dark: '#1A1614', light: '#FFFFFF' } })
          .then(setQrDataUrl)
          .catch(() => {});
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Invitation not found.'))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleRespond(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await apiRequest(`/api/public/rsvp/${encodeURIComponent(token)}`, {
        method: 'POST',
        skipAuth: true,
        body: { rsvpStatus: status, plusOnes, mealPreference, note },
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save your response.');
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

  if (error && !data) {
    return (
      <div className="min-h-screen bg-[#FFFCF4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#FFFFFF] rounded-xl border border-[#1A1614]/10 p-8 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#1A1614] mb-2">Invitation Unavailable</h1>
          <p className="text-sm text-[#1A1614]/70 mb-6">{error}</p>
          <a href="/" className="text-sm font-medium text-[#941C50] hover:underline">
            Go to ENE-Repeat
          </a>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="min-h-screen bg-[#FFFCF4] py-12 px-4 sm:px-6">
      <div className="max-w-xl mx-auto bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 overflow-hidden">
        <div className="relative h-48 bg-[#1A1614]">
          <MediaImage
            src={getCategoryImage(data.event.category)}
            alt={data.event.name}
            className="w-full h-full object-cover"
            fallbackLabel={data.event.name}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14100F]/88 via-[#1A1614]/40 to-transparent" />
          <div className="absolute bottom-5 left-6 right-6 text-[#FFFFFF]">
            <p className="text-xs text-[#E6C792] mb-1">
              {data.event.category}{data.event.themeName ? ` · ${data.event.themeName}` : ''}
            </p>
            <h1 className="font-display text-2xl font-semibold leading-tight">{data.event.name}</h1>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          <div className="space-y-2 pb-6 mb-6 border-b border-[#1A1614]/10 text-sm text-[#1A1614]/80">
            <p className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#941C50] shrink-0" />
              <span>
                {formatShortDate(data.event.date)} · {data.event.startTime ? `${data.event.startTime} – ${data.event.endTime}` : `Until ${data.event.endTime}`}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#941C50] shrink-0" />
              <span>{data.event.venue}, {data.event.location}</span>
            </p>
            {data.event.dressCode && (
              <p className="text-xs text-[#1A1614]/65 pt-1">Dress code: {data.event.dressCode}</p>
            )}
          </div>

          <p className="text-sm text-[#1A1614] mb-5">
            Warmly invited: <span className="font-semibold">{data.guest.name}</span>
          </p>

          {submitted && (
            <div className="mb-6 p-5 rounded-xl bg-[#F7E8EE]/45 border border-[#941C50]/25 text-center">
              <CheckCircle2 className="w-6 h-6 text-[#941C50] mx-auto mb-2" />
              <p className="font-semibold text-[#1A1614] text-sm">
                Response recorded: {status}
              </p>
              {status !== 'Decline' && qrDataUrl && (
                <div className="mt-4 flex flex-col items-center">
                  <img src={qrDataUrl} alt="Event entry QR pass" className="w-40 h-40 rounded-lg border border-[#1A1614]/15" />
                  <p className="font-mono text-xs text-[#1A1614]/70 mt-2">
                    Pass Code: {data.guest.inviteToken}
                  </p>
                  <p className="text-xs text-[#1A1614]/60 mt-1">
                    Present this QR code at the venue entrance for quick check-in.
                  </p>
                </div>
              )}
            </div>
          )}

          {error && (
            <p className="text-sm text-[#A50E0E] bg-[#FCE8E6] p-3 rounded-lg mb-4">{error}</p>
          )}

          <form onSubmit={handleRespond} className="space-y-4">
            <div>
              <span className="block text-xs font-medium text-[#1A1614]/75 mb-2">Your RSVP</span>
              <div className="grid grid-cols-3 gap-2">
                {(['Accept', 'Maybe', 'Decline'] as const).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    onClick={() => setStatus(choice)}
                    className={`py-2.5 rounded-lg text-sm font-medium border transition-colors cursor-pointer ${
                      status === choice
                        ? 'bg-[#1A1614] text-[#FFFCF4] border-[#1A1614]'
                        : 'bg-[#FFFCF4] text-[#1A1614] border-[#1A1614]/15 hover:border-[#1A1614]/40'
                    }`}
                  >
                    {choice}
                  </button>
                ))}
              </div>
            </div>

            {status !== 'Decline' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="rsvp-plus" className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">
                    Additional Guests
                  </label>
                  <select
                    id="rsvp-plus"
                    value={plusOnes}
                    onChange={(e) => setPlusOnes(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
                  >
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n === 0 ? 'Just me' : `+${n} guest${n > 1 ? 's' : ''}`}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rsvp-meal" className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">
                    Meal Preference
                  </label>
                  <select
                    id="rsvp-meal"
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
            )}

            <div>
              <label htmlFor="rsvp-note" className="block text-xs font-medium text-[#1A1614]/75 mb-1.5">
                Note for the organizer (optional)
              </label>
              <textarea
                id="rsvp-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Arrival time, dietary needs, or warm wishes..."
                className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-sm font-semibold hover:bg-[#2E2724] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {submitted ? 'Update Response' : 'Confirm RSVP'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
