import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CalendarPlus,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  Plus,
  QrCode,
  ScanLine,
  ShieldX,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatShortDate } from '../../lib/format';
import type { EventDoc, GuestDoc } from '../../lib/types';

interface GuestsSectionProps {
  event: EventDoc | null;
  events?: EventDoc[];
  guests: GuestDoc[];
  onGuestsChange: (guests: GuestDoc[]) => void;
  onEventUpdated?: (event: EventDoc) => void;
  onSelectEvent?: (eventId: string) => void;
  onOpenEvents?: () => void;
  onLoadStarter?: () => void;
  loadingStarter?: boolean;
}

type VerificationResult =
  | {
      kind: 'verified';
      guest: GuestDoc;
      eventName: string;
    }
  | {
      kind: 'duplicate';
      guest: GuestDoc;
      eventName: string;
    }
  | {
      kind: 'declined';
      guest: GuestDoc;
      eventName: string;
    }
  | {
      kind: 'denied';
      message: string;
    };

export function GuestsSection({
  event,
  events = [],
  guests,
  onGuestsChange,
  onEventUpdated,
  onSelectEvent,
  onOpenEvents,
  onLoadStarter,
  loadingStarter = false,
}: GuestsSectionProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [group, setGroup] = useState('Friends');
  const [plusOnesInput, setPlusOnesInput] = useState(0);
  const [saving, setSaving] = useState(false);
  const [updatingMode, setUpdatingMode] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedJoinLink, setCopiedJoinLink] = useState(false);
  const [eventQrUrl, setEventQrUrl] = useState('');
  const [qrGuest, setQrGuest] = useState<{ guest: GuestDoc; url: string } | null>(null);
  const [scanCode, setScanCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] = useState<VerificationResult | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [checkInMsg, setCheckInMsg] = useState('');
  const [suggestCount, setSuggestCount] = useState(8);
  const [generatingGuests, setGeneratingGuests] = useState(false);
  const [error, setError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const entryMode: 'open' | 'invite_only' = event?.entryMode === 'invite_only' ? 'invite_only' : 'open';

  const joinUrl =
    event && typeof window !== 'undefined'
      ? `${window.location.origin}/join/${encodeURIComponent(event.id)}`
      : '';

  // Generate scannable Event QR code for Open Entry mode
  useEffect(() => {
    if (!joinUrl || entryMode !== 'open') {
      setEventQrUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(joinUrl, {
      width: 260,
      margin: 2,
      color: { dark: '#1A1614', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setEventQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setEventQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [joinUrl, entryMode]);

  // Clear stale verification state when switching events
  useEffect(() => {
    setVerification(null);
    setScanCode('');
    setCheckInMsg('');
    setError('');
    stopCamera();
  }, [event?.id]);

  // Stop camera stream on unmount
  useEffect(() => {
    return () => stopCamera();
  }, []);

  function stopCamera() {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  async function verifyPassToken(rawCode: string) {
    if (!event || !rawCode.trim()) return;
    setVerifying(true);
    setError('');
    setCheckInMsg('');
    setVerification(null);

    try {
      const res = await apiRequest<{
        guest: GuestDoc;
        eventName: string;
        alreadyCheckedIn?: boolean;
        declinedWarning?: boolean;
      }>('/api/guests/checkin-token', {
        method: 'POST',
        body: { inviteToken: rawCode.trim(), eventId: event.id },
      });

      if (res.alreadyCheckedIn) {
        setVerification({ kind: 'duplicate', guest: res.guest, eventName: res.eventName });
      } else if (res.declinedWarning) {
        setVerification({ kind: 'declined', guest: res.guest, eventName: res.eventName });
      } else {
        onGuestsChange(
          guests.some((g) => g.id === res.guest.id)
            ? guests.map((g) => (g.id === res.guest.id ? res.guest : g))
            : [res.guest, ...guests]
        );
        setVerification({ kind: 'verified', guest: res.guest, eventName: res.eventName });
      }
      setScanCode('');
    } catch (err) {
      setVerification({
        kind: 'denied',
        message: err instanceof Error ? err.message : 'Invalid or unauthorized QR pass.',
      });
    } finally {
      setVerifying(false);
    }
  }

  async function startCameraScanner() {
    setCameraError('');
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not available on this browser. Enter or scan the pass code manually below.');
      return;
    }
    const BarcodeDetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
        };
      }
    ).BarcodeDetector;
    if (!BarcodeDetectorCtor) {
      setCameraError(
        'Live QR camera detection is not supported in this browser. Use a handheld scanner or paste the guest pass code below.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOpen(true);

      // Wait briefly for video element mount
      window.setTimeout(() => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        void video.play();

        const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
        scanTimerRef.current = window.setInterval(async () => {
          if (!videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const barcodes = await detector.detect(videoRef.current);
            const value = barcodes[0]?.rawValue?.trim();
            if (value) {
              stopCamera();
              void verifyPassToken(value);
            }
          } catch {
            // Continue polling
          }
        }, 450);
      }, 100);
    } catch {
      setCameraError('Camera permission denied. You can still paste or type the pass code below.');
    }
  }

  async function handleModeChange(nextMode: 'open' | 'invite_only') {
    if (!event || nextMode === entryMode) return;
    setUpdatingMode(true);
    setError('');
    try {
      const res = await apiRequest<{ event: EventDoc }>(`/api/events/${event.id}`, {
        method: 'PATCH',
        body: { entryMode: nextMode },
      });
      onEventUpdated?.(res.event);
      setCheckInMsg(
        nextMode === 'invite_only'
          ? 'Switched to Invite-Only mode. Only guests with a unique personal QR invitation can enter.'
          : 'Switched to Open Entry mode. Attendees can scan the shared Event QR to check in.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update entry mode.');
    } finally {
      setUpdatingMode(false);
    }
  }

  if (!event) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#941C50] mb-1">Open & Invite-Only QR Access</p>
            <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
              Guests & QR Check-In
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {onLoadStarter && events.length === 0 && (
              <button
                type="button"
                onClick={onLoadStarter}
                disabled={loadingStarter}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/20 text-[#1A1614] text-xs font-semibold hover:bg-[#FDF7E4] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {loadingStarter ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4 text-[#941C50]" />
                )}
                Load Sample Events
              </button>
            )}
            {onOpenEvents && (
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

        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-10 text-center space-y-3">
          <Users className="w-8 h-8 text-[#941C50] mx-auto" />
          <h2 className="font-display text-2xl font-semibold text-[#1A1614]">
            No event selected yet
          </h2>
          <p className="text-sm text-[#1A1614]/70 max-w-lg mx-auto">
            Create or select an event to choose between an open Event QR for walk-ins or Invite-Only mode where every VIP guest receives a unique personal QR invitation verified at the entrance.
          </p>
        </div>
      </div>
    );
  }

  const accepted = guests
    .filter((g) => g.rsvpStatus === 'Accept')
    .reduce((s, g) => s + 1 + g.plusOnes, 0);
  const checkedIn = guests
    .filter((g) => g.checkedIn)
    .reduce((s, g) => s + 1 + g.plusOnes, 0);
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
        body: { name, email, phone, group, plusOnes: plusOnesInput },
      });
      if (!guests.some((g) => g.id === res.guest.id)) {
        onGuestsChange([res.guest, ...guests]);
      }
      setName('');
      setEmail('');
      setPhone('');
      setPlusOnesInput(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add guest.');
    } finally {
      setSaving(false);
    }
  }

  async function showQr(guest: GuestDoc) {
    const url = await QRCode.toDataURL(guest.inviteToken, {
      width: 280,
      margin: 2,
      color: { dark: '#1A1614', light: '#FFFFFF' },
    });
    setQrGuest({ guest, url });
  }

  function downloadGuestQr(guest: GuestDoc, dataUrl: string) {
    const link = document.createElement('a');
    link.href = dataUrl;
    const safeGuest = guest.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 28) || 'guest';
    link.download = `${safeGuest}-invite-qr.png`;
    link.click();
  }

  function copyJoinLink() {
    if (!joinUrl) return;
    navigator.clipboard?.writeText(joinUrl);
    setCopiedJoinLink(true);
    setTimeout(() => setCopiedJoinLink(false), 1800);
  }

  function downloadEventQr() {
    if (!eventQrUrl || !event) return;
    const link = document.createElement('a');
    link.href = eventQrUrl;
    const safeName = event.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32) || 'event';
    link.download = `${safeName}-checkin-qr.png`;
    link.click();
  }

  function copyInviteLink(guest: GuestDoc) {
    const link = `${window.location.origin}/rsvp/${guest.inviteToken}`;
    navigator.clipboard?.writeText(link);
    setCopiedId(guest.id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  async function handleCheckInSubmit(e: React.FormEvent) {
    e.preventDefault();
    await verifyPassToken(scanCode);
  }

  async function toggleCheckIn(guest: GuestDoc) {
    try {
      const res = await apiRequest<{ guest: GuestDoc }>(`/api/guests/${guest.id}`, {
        method: 'PATCH',
        body: { checkedIn: !guest.checkedIn },
      });
      onGuestsChange(guests.map((g) => (g.id === guest.id ? res.guest : g)));
      if (verification && 'guest' in verification && verification.guest.id === guest.id) {
        setVerification({ kind: 'verified', guest: res.guest, eventName: event?.name || '' });
      }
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
      setCheckInMsg(`Generated ${fresh.length} categorized guest entries with unique QR invitation passes.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate guest list.');
    } finally {
      setGeneratingGuests(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#941C50] mb-1">
            {event.name} · {entryMode === 'invite_only' ? 'Invite-Only (Unique Passes)' : 'Open Event QR'}
          </p>
          <h1 className="font-display text-3xl font-semibold text-[#1A1614] tracking-tight">
            Guests & QR Check-In
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {events.length > 0 && onSelectEvent && (
            <select
              aria-label="Select event for guests"
              value={event.id}
              onChange={(e) => onSelectEvent(e.target.value)}
              className="px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#1A1614]/15 text-xs font-medium text-[#1A1614] focus:outline-none focus:ring-2 focus:ring-[#941C50]/30"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          )}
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
            {generatingGuests ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            AI Generate Guest List
          </button>
        </div>
      </div>

      {/* Entry Mode Selector */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#1A1614]">Entrance Access Mode</p>
          <p className="text-xs text-[#1A1614]/65 mt-0.5">
            {entryMode === 'invite_only'
              ? 'Restricted: only invited guests with a unique personal QR invitation pass are verified and admitted.'
              : 'Open: attendees can scan the shared Event QR to check themselves in, or staff can verify individual passes.'}
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-[#FDF7E4] p-1 border border-[#1A1614]/10 shrink-0">
          <button
            type="button"
            disabled={updatingMode}
            onClick={() => handleModeChange('open')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              entryMode === 'open'
                ? 'bg-[#FFFFFF] text-[#1A1614] shadow-sm'
                : 'text-[#1A1614]/65 hover:text-[#1A1614]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Open Event QR
          </button>
          <button
            type="button"
            disabled={updatingMode}
            onClick={() => handleModeChange('invite_only')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              entryMode === 'invite_only'
                ? 'bg-[#941C50] text-[#FFFCF4] shadow-sm'
                : 'text-[#1A1614]/65 hover:text-[#1A1614]'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            Invite-Only (Unique Passes)
          </button>
        </div>
      </div>

      {/* Primary Verification Panel: Shared Event QR (Open mode) */}
      {entryMode === 'open' && (
        <div className="bg-[#FFFFFF] border border-[#941C50]/25 rounded-xl p-6 flex flex-col md:flex-row items-center gap-6">
          <div className="w-36 h-36 rounded-xl border border-[#1A1614]/12 bg-[#FFFFFF] p-2 shrink-0 flex items-center justify-center">
            {eventQrUrl ? (
              <img
                src={eventQrUrl}
                alt={`Event check-in QR code for ${event.name}`}
                className="w-full h-full object-contain"
              />
            ) : (
              <Loader2 className="w-6 h-6 animate-spin text-[#1A1614]/50" />
            )}
          </div>
          <div className="flex-1 text-center md:text-left space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#941C50] uppercase tracking-wider">
                Shared Event Check-In QR Code
              </p>
              <h2 className="font-display text-xl font-semibold text-[#1A1614] mt-0.5">
                Walk-in guests scan this to join live
              </h2>
              <p className="text-sm text-[#1A1614]/70 mt-1">
                When attendees scan this QR code and enter their details, they are checked in and listed right here in real time. For VIP concerts or private weddings, switch to <strong className="font-semibold text-[#1A1614]">Invite-Only</strong> above.
              </p>
            </div>
            <p className="font-mono text-[11px] text-[#1A1614]/60 break-all">{joinUrl}</p>
            <div className="flex flex-wrap justify-center md:justify-start gap-2.5">
              <button
                type="button"
                onClick={copyJoinLink}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] cursor-pointer"
              >
                {copiedJoinLink ? (
                  <Check className="w-3.5 h-3.5 text-[#E6C792]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedJoinLink ? 'Link Copied' : 'Copy Check-In Link'}
              </button>
              <button
                type="button"
                onClick={downloadEventQr}
                disabled={!eventQrUrl}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-[#1A1614] text-xs font-semibold hover:bg-[#FDF7E4] disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download QR
              </button>
              <a
                href={joinUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-[#1A1614] text-xs font-semibold hover:bg-[#FDF7E4]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Check-In Page
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Entrance Pass Scanner & Verifier (primary in Invite-Only mode, always available) */}
      <div className="bg-[#1A1614] text-[#FFFCF4] rounded-xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#E6C792] uppercase tracking-wider flex items-center gap-1.5">
              <ScanLine className="w-4 h-4" />
              Entrance QR Pass Verifier
            </p>
            <h2 className="font-display text-xl font-semibold mt-0.5">
              {entryMode === 'invite_only'
                ? 'Scan each guest’s unique QR invitation to verify entry'
                : 'Verify a personal guest QR pass or invitation code'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => (cameraOpen ? stopCamera() : startCameraScanner())}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            {cameraOpen ? 'Close Camera' : 'Scan QR with Camera'}
          </button>
        </div>

        {cameraOpen && (
          <div className="rounded-xl overflow-hidden border border-[#E6C792]/35 bg-black max-w-md">
            <video ref={videoRef} playsInline muted className="w-full aspect-video object-cover" />
            <p className="px-3 py-2 text-[11px] text-[#E6C792] text-center">
              Hold the guest’s unique invitation QR code inside the camera frame…
            </p>
          </div>
        )}

        {cameraError && (
          <p className="text-xs text-[#E6C792] bg-[#FFFCF4]/10 rounded-lg px-3.5 py-2.5">
            {cameraError}
          </p>
        )}

        <form onSubmit={handleCheckInSubmit} className="flex flex-col sm:flex-row gap-2.5">
          <input
            id="qr-code-input"
            value={scanCode}
            onChange={(e) => setScanCode(e.target.value)}
            placeholder="Scan or paste guest pass code or /rsvp/... invite link"
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg bg-[#14100F] border border-[#FFFCF4]/20 text-xs font-mono text-white placeholder:text-white/45 focus:outline-none focus:ring-2 focus:ring-[#C59E5B]/60"
          />
          <button
            type="submit"
            disabled={verifying || !scanCode.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {verifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Verify & Check In
          </button>
        </form>

        {/* Verification Result Banner */}
        {verification?.kind === 'verified' && (
          <div className="rounded-xl bg-emerald-950/75 border border-emerald-400/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="text-sm font-semibold text-emerald-200">
                  Entry Verified — {verification.guest.name}
                </p>
                <p className="text-emerald-100/85">
                  Group: <strong>{verification.guest.group}</strong> · Party:{' '}
                  <strong>{1 + verification.guest.plusOnes}</strong>
                  {verification.guest.plusOnes > 0 ? ` (+${verification.guest.plusOnes} allowed)` : ''}{' '}
                  · Meal: <strong>{verification.guest.mealPreference}</strong> · RSVP:{' '}
                  <strong>{verification.guest.rsvpStatus}</strong>
                </p>
                <p className="font-mono text-[11px] text-emerald-200/75">
                  Pass {verification.guest.inviteToken} · Checked in just now
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVerification(null)}
              className="text-emerald-200/70 hover:text-white self-end sm:self-center cursor-pointer"
              aria-label="Dismiss verification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {verification?.kind === 'duplicate' && (
          <div className="rounded-xl bg-amber-950/75 border border-amber-400/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="text-sm font-semibold text-amber-200">
                  Already Checked In — {verification.guest.name}
                </p>
                <p className="text-amber-100/85">
                  This unique QR pass ({verification.guest.inviteToken}) was already scanned
                  {verification.guest.checkedInAt
                    ? ` at ${new Date(verification.guest.checkedInAt).toLocaleTimeString()}`
                    : ''}. Confirm identity before allowing re-entry.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVerification(null)}
              className="text-amber-200/70 hover:text-white self-end sm:self-center cursor-pointer"
              aria-label="Dismiss warning"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {verification?.kind === 'declined' && (
          <div className="rounded-xl bg-amber-950/75 border border-amber-400/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="text-sm font-semibold text-amber-200">
                  Guest Previously Declined — {verification.guest.name}
                </p>
                <p className="text-amber-100/85">
                  Pass {verification.guest.inviteToken} ({verification.guest.group}) is valid, but RSVP status is Declined.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggleCheckIn(verification.guest)}
              className="px-3.5 py-2 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              Check In Anyway
            </button>
          </div>
        )}

        {verification?.kind === 'denied' && (
          <div className="rounded-xl bg-red-950/80 border border-red-400/45 p-4 flex items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldX className="w-5 h-5 text-red-300 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="text-sm font-semibold text-red-200">Entry Denied</p>
                <p className="text-red-100/85 mt-0.5">{verification.message}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setVerification(null)}
              className="text-red-200/70 hover:text-white cursor-pointer"
              aria-label="Dismiss error"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* RSVP Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-4">
          <p className="text-xs text-[#1A1614]/60">Confirmed Headcount</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#941C50] mt-1">
            {accepted}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-4">
          <p className="text-xs text-[#1A1614]/60">Checked In</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614] mt-1">
            {checkedIn}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-4">
          <p className="text-xs text-[#1A1614]/60">Maybe</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#9E7434] mt-1">
            {maybe}
          </p>
        </div>
        <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-4">
          <p className="text-xs text-[#1A1614]/60">Declined</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614]/60 mt-1">
            {declined}
          </p>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-[#FCE8E6] text-sm text-[#A50E0E]">{error}</div>}
      {checkInMsg && <div className="p-3.5 rounded-lg bg-[#F7E8EE]/50 text-sm text-[#1A1614]">{checkInMsg}</div>}

      {/* Add Invited Guest Form */}
      <form
        onSubmit={handleAddGuest}
        className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
      >
        <div className="lg:col-span-3">
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Guest Name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Meera Nair"
            className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
          />
        </div>
        <div className="lg:col-span-3">
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Optional"
            className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Group</label>
          <input
            value={group}
            onChange={(e) => setGroup(e.target.value)}
            placeholder="VIP / Family"
            className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-xs font-medium text-[#1A1614]/75 mb-1">Plus-Ones</label>
          <input
            type="number"
            min={0}
            max={10}
            value={plusOnesInput}
            onChange={(e) => setPlusOnesInput(Math.max(0, Math.min(10, Number(e.target.value) || 0)))}
            className="w-full px-3 py-2 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm font-mono tabular-nums"
          />
        </div>
        <div className="lg:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724] cursor-pointer whitespace-nowrap"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Issue QR Invite
          </button>
        </div>
      </form>

      {/* Live Guest Table */}
      <div className="bg-[#FFFFFF] border border-[#1A1614]/10 rounded-xl overflow-hidden">
        {guests.length === 0 ? (
          <p className="p-8 text-center text-sm text-[#1A1614]/65">
            {entryMode === 'invite_only'
              ? 'No invited guests yet. Add approved guests above to issue unique personal QR invitation passes.'
              : 'No guests yet. Share the Event QR code above or add invited guests manually to issue unique QR passes.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1A1614]/10 text-xs text-[#1A1614]/60 font-medium">
                  <th className="py-3.5 px-5">Guest</th>
                  <th className="py-3.5 px-4">RSVP</th>
                  <th className="py-3.5 px-4">Meal</th>
                  <th className="py-3.5 px-4">Unique Pass Code</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Personal QR Invite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A1614]/8 text-xs">
                {guests.map((g) => (
                  <tr key={g.id}>
                    <td className="py-3.5 px-5">
                      <p className="font-medium text-sm text-[#1A1614]">{g.name}</p>
                      <p className="text-[#1A1614]/60">
                        {g.group}
                        {g.plusOnes > 0 ? ` · +${g.plusOnes}` : ''}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-[#1A1614]">{g.rsvpStatus}</td>
                    <td className="py-3.5 px-4 text-[#1A1614]/70">{g.mealPreference}</td>
                    <td className="py-3.5 px-4 font-mono text-[#1A1614]/75">{g.inviteToken}</td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => toggleCheckIn(g)}
                        className={`px-2.5 py-1 rounded text-xs font-medium cursor-pointer ${
                          g.checkedIn
                            ? 'bg-[#F7E8EE] text-[#1A1614]'
                            : 'bg-[#FDF7E4] text-[#1A1614]/80 hover:bg-[#E8DECE]'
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
                        title="Copy personal RSVP / invitation link"
                      >
                        {copiedId === g.id ? (
                          <Check className="w-3.5 h-3.5 text-[#941C50]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedId === g.id ? 'Copied' : 'Invite Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => showQr(g)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-[#1A1614] text-[#FFFCF4] hover:bg-[#2E2724] cursor-pointer"
                        aria-label={`Show unique QR pass for ${g.name}`}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Pass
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

      {/* Personal Unique QR Invitation Pass Modal */}
      {qrGuest && (
        <div
          className="fixed inset-0 z-50 bg-[#14100F]/65 flex items-center justify-center p-4"
          onClick={() => setQrGuest(null)}
        >
          <div
            className="bg-[#FFFFFF] rounded-2xl max-w-sm w-full overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#1A1614] text-[#FFFCF4] px-6 py-4 flex items-center justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-[#E6C792]">
                  Personal Invitation Pass
                </p>
                <h3 className="font-display text-lg font-semibold">{event.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setQrGuest(null)}
                className="p-1 text-[#FFFCF4]/70 hover:text-white cursor-pointer"
                aria-label="Close QR"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 text-center space-y-4">
              <div>
                <p className="font-display text-xl font-semibold text-[#1A1614]">
                  {qrGuest.guest.name}
                </p>
                <p className="text-xs text-[#941C50] font-medium mt-0.5">
                  {qrGuest.guest.group}
                  {qrGuest.guest.plusOnes > 0 ? ` · Admit ${1 + qrGuest.guest.plusOnes}` : ' · Admit 1'}
                  {' · '}
                  {formatShortDate(event.date)}
                </p>
              </div>
              <img
                src={qrGuest.url}
                alt={`Unique QR invitation pass for ${qrGuest.guest.name}`}
                className="w-52 h-52 mx-auto rounded-lg border border-[#1A1614]/15"
              />
              <p className="font-mono text-xs text-[#1A1614]/75">
                Unique Code: {qrGuest.guest.inviteToken}
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => downloadGuestQr(qrGuest.guest, qrGuest.url)}
                  className="inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-[#1A1614] text-xs font-semibold hover:bg-[#FDF7E4] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PNG
                </button>
                <a
                  href={`/rsvp/${qrGuest.guest.inviteToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center py-2.5 rounded-lg bg-[#1A1614] text-[#FFFCF4] text-xs font-semibold hover:bg-[#2E2724]"
                >
                  Open Invite
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
