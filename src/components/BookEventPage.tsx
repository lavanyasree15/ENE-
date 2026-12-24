import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Clock,
  Loader2,
  MapPin,
  Sparkles,
  Users,
} from 'lucide-react';
import { formatINR, formatShortDate } from '../lib/format';
import {
  CINEMATIC_REEL_SCENES,
  EVENT_MEDIA,
  THEME_OPTIONS,
  getCategoryImage,
} from '../lib/media';
import type { EventCategory } from '../lib/types';
import { CinematicReel } from './CinematicReel';
import type { BookEventPreset } from './LandingPage';
import { MediaImage } from './MediaImage';

export interface BookingDraft {
  name: string;
  category: EventCategory;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  location: string;
  expectedGuests: number;
  venueCapacity: number;
  preferredLanguage: 'English' | 'Telugu' | 'Hindi';
  themePreferences: string;
  audienceType: string;
  purpose: string;
  packageId: PackageId;
  addonIds: string[];
  budget: number;
  includeGst: boolean;
}

type PackageId = 'essential' | 'signature' | 'bespoke';

interface BookEventPageProps {
  preset?: BookEventPreset;
  isAuthenticated: boolean;
  onBackHome: () => void;
  onOpenAuth: (mode: 'login' | 'register', pendingDraft?: BookingDraft) => void;
  onConfirmBooking: (draft: BookingDraft) => Promise<void>;
}

const BOOKING_CATEGORIES: Array<{
  category: EventCategory;
  label: string;
  tagline: string;
  multiplier: number;
  image: string;
}> = [
  { category: 'Wedding', label: 'Wedding', tagline: 'Multi-day mandaps & receptions', multiplier: 1.85, image: EVENT_MEDIA.wedding },
  { category: 'College Fest', label: 'College Fest', tagline: 'Stages, live sound & QR entry', multiplier: 1.0, image: EVENT_MEDIA.collegeFest },
  { category: 'Farewell Party', label: 'Farewell Party', tagline: 'Tribute nights & twilight lounges', multiplier: 0.85, image: EVENT_MEDIA.farewell },
  { category: 'Corporate Event', label: 'Corporate Event', tagline: 'Keynotes, AV & executive dining', multiplier: 1.35, image: EVENT_MEDIA.corporate },
  { category: 'Birthday', label: 'Birthday', tagline: 'Rooftops & milestone dinners', multiplier: 0.75, image: EVENT_MEDIA.birthday },
  { category: 'Cultural Gala', label: 'Cultural Gala', tagline: 'Waterfront dinners & performances', multiplier: 1.4, image: EVENT_MEDIA.heroCoastal },
  { category: 'Conference', label: 'Conference', tagline: 'Summits, tracks & check-in desks', multiplier: 1.3, image: EVENT_MEDIA.corporate },
  { category: 'Celebration', label: 'Celebration', tagline: 'Custom gatherings & family events', multiplier: 1.0, image: EVENT_MEDIA.heroGala },
];

const PACKAGES: Array<{
  id: PackageId;
  name: string;
  subtitle: string;
  basePrice: number;
  perGuestRate: number;
  badge?: string;
  highlights: string[];
}> = [
  {
    id: 'essential',
    name: 'Essential Coordination',
    subtitle: 'Ideal for intimate gatherings or teams who already have a venue.',
    basePrice: 65000,
    perGuestRate: 320,
    highlights: [
      'Event DNA creative brief & palette board',
      'Structured run-of-show timeline & checklist',
      'Budget allocation tracker & over-spend alerts',
      'Shareable RSVP invite link & guest list',
    ],
  },
  {
    id: 'signature',
    name: 'Signature Experience',
    subtitle: 'Our most-booked end-to-end plan with design, invites, and on-site flow.',
    basePrice: 145000,
    perGuestRate: 580,
    badge: 'Most Popular',
    highlights: [
      'Everything in Essential Coordination',
      'Custom stage, lighting & floral mood direction',
      'Poster & WhatsApp invite studio (4 formats)',
      'QR-based guest attendance check-in desk',
      'Dedicated vendor budget & task sync',
    ],
  },
  {
    id: 'bespoke',
    name: 'Bespoke Grand Production',
    subtitle: 'Full multi-day creative direction for weddings, fests, and flagship summits.',
    basePrice: 290000,
    perGuestRate: 920,
    highlights: [
      'Everything in Signature Experience',
      'Multi-venue seating, power & contingency plan',
      'What-If headcount & weather backup blueprint',
      'Post-event feedback sentiment & PDF summary',
      'Priority live production coordination',
    ],
  },
];

const ADDONS: Array<{
  id: string;
  title: string;
  description: string;
  price: number;
  perGuest?: number;
}> = [
  {
    id: 'film-reel',
    title: 'Cinematic Film & Drone Reel',
    description: 'Full-day coverage, aerial venue sweeps, and 2-minute highlight film.',
    price: 45000,
  },
  {
    id: 'poster-suite',
    title: 'Poster & Invitation Suite',
    description: 'Print-ready posters, Instagram stories, and personalized WhatsApp cards.',
    price: 12000,
  },
  {
    id: 'live-music',
    title: 'Live Acoustic Set / DJ Rig',
    description: 'Curated sound engineering, warm stage lighting, and live performance.',
    price: 38000,
  },
  {
    id: 'qr-checkin',
    title: 'QR Check-In & Welcome Desk',
    description: 'Instant scannable passes, host tablet check-in, and welcome hampers.',
    price: 18000,
    perGuest: 90,
  },
  {
    id: 'lighting-upgrade',
    title: 'Architectural Fairy & Floral Upgrade',
    description: 'Warm festoon canopies, brass lanterns, and centerpiece upgrades.',
    price: 32000,
  },
  {
    id: 'emergency-backup',
    title: 'Rain & Contingency Readiness',
    description: 'Covered canopy hold, backup generator allocation, and alternate schedule.',
    price: 22000,
  },
];

const STEPS = [
  { id: 1, label: 'Event Essentials' },
  { id: 2, label: 'Select Package' },
  { id: 3, label: 'Custom Add-Ons' },
  { id: 4, label: 'Review & Confirm' },
] as const;

export function BookEventPage({
  preset,
  isAuthenticated,
  onBackHome,
  onOpenAuth,
  onConfirmBooking,
}: BookEventPageProps) {
  const initialCategory = preset?.category ?? 'Wedding';
  const initialGuests = preset?.guests ?? (initialCategory === 'Wedding' ? 300 : 180);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<EventCategory>(initialCategory);
  const [date, setDate] = useState(() => new Date(Date.now() + 45 * 86400000).toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('17:30');
  const [endTime, setEndTime] = useState('22:30');
  const [expectedGuests, setExpectedGuests] = useState(initialGuests);
  const [location, setLocation] = useState('Hyderabad');
  const [venue, setVenue] = useState('');
  const [themePreferences, setThemePreferences] = useState<string>(
    initialCategory === 'Wedding' ? 'Ivory Silk & Royal Burgundy' : THEME_OPTIONS[0]
  );
  const [preferredLanguage, setPreferredLanguage] = useState<'English' | 'Telugu' | 'Hindi'>('English');
  const [audienceType, setAudienceType] = useState(
    initialCategory === 'College Fest' ? 'College students & faculty' : 'Family, friends & guests'
  );
  const [purpose, setPurpose] = useState('');
  const [packageId, setPackageId] = useState<PackageId>('signature');
  const [addonIds, setAddonIds] = useState<string[]>(['poster-suite']);
  const [includeGst, setIncludeGst] = useState(true);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const categoryMeta = useMemo(
    () => BOOKING_CATEGORIES.find((c) => c.category === category) ?? BOOKING_CATEGORIES[0],
    [category]
  );

  const reelScenes = useMemo(() => {
    const preferredIdx = CINEMATIC_REEL_SCENES.findIndex((s) => s.category === category);
    if (preferredIdx <= 0) return CINEMATIC_REEL_SCENES;
    return [
      CINEMATIC_REEL_SCENES[preferredIdx],
      ...CINEMATIC_REEL_SCENES.filter((_, idx) => idx !== preferredIdx),
    ];
  }, [category]);

  const estimate = useMemo(() => {
    const pkg = PACKAGES.find((p) => p.id === packageId) ?? PACKAGES[1];
    const scaledBase = Math.round(pkg.basePrice * categoryMeta.multiplier);
    const guestCost = Math.round(expectedGuests * pkg.perGuestRate * Math.min(1.25, Math.max(0.85, categoryMeta.multiplier * 0.78)));
    const selectedAddons = ADDONS.filter((a) => addonIds.includes(a.id));
    const addonsTotal = selectedAddons.reduce(
      (sum, a) => sum + a.price + (a.perGuest ? a.perGuest * expectedGuests : 0),
      0
    );
    const subtotal = scaledBase + guestCost + addonsTotal;
    const gstAmount = includeGst ? Math.round(subtotal * 0.18) : 0;
    const total = subtotal + gstAmount;
    return {
      pkg,
      scaledBase,
      guestCost,
      selectedAddons,
      addonsTotal,
      subtotal,
      gstAmount,
      total,
      perGuest: Math.round(total / Math.max(1, expectedGuests)),
    };
  }, [packageId, categoryMeta, expectedGuests, addonIds, includeGst]);

  function toggleAddon(id: string) {
    setAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function buildDraft(): BookingDraft {
    const eventTitle = name.trim() || `${category} at ${location.trim() || 'Venue'}`;
    return {
      name: eventTitle,
      category,
      date,
      startTime,
      endTime,
      venue: venue.trim() || `${location.trim() || 'Hyderabad'} Signature Venue`,
      location: location.trim() || 'Hyderabad',
      expectedGuests,
      venueCapacity: Math.max(expectedGuests + 60, Math.round(expectedGuests * 1.25)),
      preferredLanguage,
      themePreferences,
      audienceType: audienceType.trim() || 'Family, friends & guests',
      purpose:
        purpose.trim() ||
        `${estimate.pkg.name} booking${estimate.selectedAddons.length ? ` with ${estimate.selectedAddons.map((a) => a.title).join(', ')}` : ''}.`,
      packageId,
      addonIds,
      budget: estimate.total,
      includeGst,
    };
  }

  function handleNext() {
    setError('');
    if (step === 1) {
      if (!date) {
        setError('Please pick your event date before continuing.');
        return;
      }
      if (location.trim().length < 2) {
        setError('Please enter your city or location.');
        return;
      }
    }
    setStep((prev) => (prev < 4 ? ((prev + 1) as 1 | 2 | 3 | 4) : 4));
    window.scrollTo({ top: 320, behavior: 'smooth' });
  }

  async function handleConfirm() {
    setError('');
    const draft = buildDraft();
    if (!isAuthenticated) {
      onOpenAuth('register', draft);
      return;
    }
    setSubmitting(true);
    try {
      await onConfirmBooking(draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save your booking right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFFCF4] text-[#1A1614] pb-28 lg:pb-16">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 bg-[#1A1614] text-[#FFFFFF] border-b border-[#E6C792]/18">
        <div className="max-w-7xl mx-auto px-6 h-[72px] flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={onBackHome}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer text-left"
          >
            <span
              aria-hidden="true"
              className="w-8 h-8 rounded-lg bg-[#C59E5B] text-[#14100F] font-display font-bold text-base flex items-center justify-center shrink-0"
            >
              E
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-bold tracking-tight text-[#FFFFFF] whitespace-nowrap">
                ENE-Repeat
              </span>
              <span className="text-[10px] font-medium tracking-[0.04em] text-[#E6C792] whitespace-nowrap mt-0.5">
                Event N Experiences
              </span>
            </span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#FFFCF4]/85">
            <button
              type="button"
              onClick={onBackHome}
              className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => setStep(1)}
              className={`hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                step === 1 ? 'text-[#C59E5B]' : ''
              }`}
            >
              Essentials
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className={`hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                step === 2 ? 'text-[#C59E5B]' : ''
              }`}
            >
              Packages
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className={`hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                step === 3 ? 'text-[#C59E5B]' : ''
              }`}
            >
              Add-Ons
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onOpenAuth('login', buildDraft())}
            className="px-4 py-2 rounded-lg border border-[#FFFCF4]/28 text-[#FFFFFF] text-xs font-semibold hover:bg-[#FFFCF4]/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAuthenticated ? 'Workspace' : 'Sign In'}
          </button>
        </div>
      </header>

      {/* Split-Screen Hero with Framed Cinematic Reel */}
      <section className="bg-[#1A1614] text-[#FFFFFF] border-b border-[#E6C792]/15">
        <div className="max-w-7xl mx-auto px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E6C792] hover:text-[#FFFFFF] mb-5 w-fit cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Home / Book Event
            </button>
            <h1 className="font-display text-[clamp(2.1rem,4vw,3.4rem)] leading-[1.08] font-semibold tracking-tight mb-4">
              Design & Book Your Celebration
            </h1>
            <p className="text-sm sm:text-base text-[#FFFCF4]/82 leading-relaxed max-w-xl mb-6">
              Select your celebration style, date, start and end timings, compare transparent INR packages, and layer
              custom add-ons. Every selection flows directly into your live ENE-Repeat planning workspace.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#FFFCF4]/75">
              <span>Transparent INR pricing</span>
              <span aria-hidden="true">·</span>
              <span>No login needed to estimate</span>
              <span aria-hidden="true">·</span>
              <span>Editable anytime in workspace</span>
            </div>
          </div>

          <div className="lg:col-span-6 min-h-[260px] lg:min-h-[320px]">
            <CinematicReel
              scenes={reelScenes}
              intervalMs={4600}
              showControls={false}
              className="w-full h-full rounded-2xl border border-[#FFFCF4]/15 shadow-xl"
            >
              <div className="relative z-10 h-full flex flex-col justify-end p-5">
                <p className="text-xs font-medium text-[#E6C792]">{category} Preview Reel</p>
                <p className="font-display text-lg font-semibold text-[#FFFFFF]">
                  {reelScenes[0].title}
                </p>
              </div>
            </CinematicReel>
          </div>
        </div>
      </section>

      {/* Wizard Progress Strip */}
      <div className="bg-[#FFFFFF] border-b border-[#1A1614]/10">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center gap-2 sm:gap-6 overflow-x-auto">
          {STEPS.map((s) => {
            const active = s.id === step;
            const completed = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className="flex items-center gap-2.5 shrink-0 cursor-pointer group"
              >
                <span
                  className={`w-7 h-7 rounded-full text-xs font-mono font-semibold flex items-center justify-center transition-colors ${
                    active
                      ? 'bg-[#1A1614] text-[#C59E5B]'
                      : completed
                      ? 'bg-[#941C50] text-[#FFFFFF]'
                      : 'bg-[#FDF7E4] text-[#1A1614]/65'
                  }`}
                >
                  {completed ? <Check className="w-3.5 h-3.5" /> : s.id}
                </span>
                <span
                  className={`text-xs sm:text-sm font-medium whitespace-nowrap ${
                    active ? 'text-[#1A1614]' : 'text-[#1A1614]/60 group-hover:text-[#1A1614]'
                  }`}
                >
                  {s.label}
                </span>
                {s.id < 4 && (
                  <span className="hidden sm:inline-block w-8 h-px bg-[#1A1614]/15 ml-2" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Two-Column Booking Grid */}
      <div className="max-w-7xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-[#FCE8E6] border border-[#D93025]/25 text-sm text-[#A50E0E]">
              {error}
            </div>
          )}

          {/* STEP 1: Essentials */}
          {step === 1 && (
            <div className="space-y-8">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1A1614] mb-1">
                  1. What are we celebrating?
                </h2>
                <p className="text-sm text-[#1A1614]/65 mb-5">
                  Choose an event type to tailor package pricing and showcase previews.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {BOOKING_CATEGORIES.map((item) => {
                    const selected = category === item.category;
                    return (
                      <button
                        key={item.category}
                        type="button"
                        onClick={() => setCategory(item.category)}
                        className={`text-left rounded-xl overflow-hidden border transition-all cursor-pointer flex flex-col bg-[#FFFFFF] ${
                          selected
                            ? 'border-[#1A1614] ring-2 ring-[#C59E5B]/55 shadow-sm'
                            : 'border-[#1A1614]/12 hover:border-[#1A1614]/35'
                        }`}
                      >
                        <div className="relative h-24 w-full bg-[#1A1614]">
                          <MediaImage
                            src={item.image}
                            alt={item.label}
                            className="w-full h-full object-cover"
                            fallbackLabel={item.label}
                          />
                          {selected && (
                            <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-[#C59E5B] text-[#14100F] flex items-center justify-center">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                        <div className="p-3">
                          <p className="font-display text-sm font-semibold text-[#1A1614]">{item.label}</p>
                          <p className="text-[11px] text-[#1A1614]/60 mt-0.5 line-clamp-1">{item.tagline}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="bg-[#FFFFFF] p-6 sm:p-7 rounded-2xl border border-[#1A1614]/10 space-y-5">
                <h3 className="font-display text-xl font-semibold text-[#1A1614]">Event Details & Schedule</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="book-name" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                      Event Name
                    </label>
                    <input
                      id="book-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={`e.g. Ananya & Rohan ${category}`}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                    />
                  </div>

                  <div>
                    <label htmlFor="book-date" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                      Event Date
                    </label>
                    <input
                      id="book-date"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="book-start" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                        Start Time
                      </label>
                      <input
                        id="book-start"
                        type="time"
                        value={startTime}
                        onChange={(e) => setStartTime(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                      />
                    </div>
                    <div>
                      <label htmlFor="book-end" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                        End Time
                      </label>
                      <input
                        id="book-end"
                        type="time"
                        value={endTime}
                        onChange={(e) => setEndTime(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="book-location" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                      City / Location
                    </label>
                    <input
                      id="book-location"
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Hyderabad, Goa, Bengaluru..."
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                    />
                  </div>

                  <div>
                    <label htmlFor="book-venue" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                      Venue (optional)
                    </label>
                    <input
                      id="book-venue"
                      type="text"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      placeholder="Courtyard, banquet hall, campus lawn"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                    />
                  </div>

                  <div>
                    <label htmlFor="book-theme" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                      Theme Preference
                    </label>
                    <select
                      id="book-theme"
                      value={themePreferences}
                      onChange={(e) => setThemePreferences(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                    >
                      {THEME_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="book-lang" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                      Preferred Language
                    </label>
                    <select
                      id="book-lang"
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value as 'English' | 'Telugu' | 'Hindi')}
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                    >
                      <option value="English">English</option>
                      <option value="Telugu">Telugu</option>
                      <option value="Hindi">Hindi</option>
                    </select>
                  </div>
                </div>

                {/* Guest Count Slider */}
                <div className="pt-2">
                  <div className="flex items-center justify-between text-sm mb-2">
                    <label htmlFor="book-guests" className="font-medium text-[#1A1614]">
                      Expected Guest Count
                    </label>
                    <span className="font-mono tabular-nums font-semibold text-[#1A1614]">
                      {expectedGuests} guests
                    </span>
                  </div>
                  <input
                    id="book-guests"
                    type="range"
                    min={30}
                    max={1500}
                    step={10}
                    value={expectedGuests}
                    onChange={(e) => setExpectedGuests(Number(e.target.value))}
                    className="ene-slider"
                  />
                  <div className="flex justify-between text-[11px] font-mono text-[#1A1614]/50 mt-1.5">
                    <span>30</span>
                    <span>350</span>
                    <span>750</span>
                    <span>1,500</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Packages */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1A1614] mb-1">
                  2. Choose your experience package
                </h2>
                <p className="text-sm text-[#1A1614]/65">
                  Pricing is calculated for {expectedGuests} guests and tailored to a {category.toLowerCase()}.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-5">
                {PACKAGES.map((pkg) => {
                  const selected = packageId === pkg.id;
                  const price =
                    Math.round(pkg.basePrice * categoryMeta.multiplier) +
                    Math.round(
                      expectedGuests *
                        pkg.perGuestRate *
                        Math.min(1.25, Math.max(0.85, categoryMeta.multiplier * 0.78))
                    );

                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setPackageId(pkg.id)}
                      className={`text-left p-6 rounded-2xl border transition-all cursor-pointer bg-[#FFFFFF] ${
                        selected
                          ? 'border-[#1A1614] ring-2 ring-[#C59E5B]/55 shadow-sm'
                          : 'border-[#1A1614]/12 hover:border-[#1A1614]/35'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#1A1614]/10">
                        <div>
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <h3 className="font-display text-xl font-semibold text-[#1A1614]">{pkg.name}</h3>
                            {pkg.badge && (
                              <span className="text-xs font-medium text-[#941C50]">· {pkg.badge}</span>
                            )}
                          </div>
                          <p className="text-sm text-[#1A1614]/68 mt-1">{pkg.subtitle}</p>
                        </div>
                        <div className="text-left sm:text-right shrink-0">
                          <p className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614]">
                            {formatINR(price)}
                          </p>
                          <p className="text-xs text-[#1A1614]/55 mt-0.5">
                            {selected ? 'Selected' : 'Click to select'}
                          </p>
                        </div>
                      </div>

                      <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm text-[#1A1614]/82">
                        {pkg.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <Check className="w-4 h-4 text-[#941C50] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: Add-Ons */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1A1614] mb-1">
                  3. Layer custom add-ons
                </h2>
                <p className="text-sm text-[#1A1614]/65">
                  Optional production upgrades that reflect instantly in your estimate summary.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {ADDONS.map((addon) => {
                  const selected = addonIds.includes(addon.id);
                  const addonCost = addon.price + (addon.perGuest ? addon.perGuest * expectedGuests : 0);
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`text-left p-5 rounded-2xl border transition-all cursor-pointer bg-[#FFFFFF] flex flex-col justify-between gap-4 ${
                        selected
                          ? 'border-[#1A1614] ring-2 ring-[#C59E5B]/55'
                          : 'border-[#1A1614]/12 hover:border-[#1A1614]/35'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-base font-semibold text-[#1A1614]">{addon.title}</h3>
                          <p className="text-xs text-[#1A1614]/68 mt-1 leading-relaxed">{addon.description}</p>
                        </div>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 border ${
                            selected
                              ? 'bg-[#1A1614] border-[#1A1614] text-[#C59E5B]'
                              : 'border-[#1A1614]/25 text-transparent'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-[#1A1614]/10 text-xs">
                        <span className="font-mono tabular-nums font-semibold text-[#1A1614]">
                          +{formatINR(addonCost)}
                        </span>
                        <span className="text-[#1A1614]/55">
                          {addon.perGuest ? `Includes ${formatINR(addon.perGuest)}/guest` : 'Flat package fee'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 4: Review & Confirm */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#1A1614] mb-1">
                  4. Review your event booking
                </h2>
                <p className="text-sm text-[#1A1614]/65">
                  {isAuthenticated
                    ? 'Confirm to save this event and launch straight into your live planning workspace.'
                    : 'Confirm to sign in or create a free organizer account — we will save this exact booking automatically.'}
                </p>
              </div>

              <div className="bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/10 overflow-hidden">
                <div className="relative h-44 w-full bg-[#1A1614]">
                  <MediaImage
                    src={getCategoryImage(category)}
                    alt={category}
                    className="w-full h-full object-cover"
                    fallbackLabel={category}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#14100F]/82 via-[#14100F]/25 to-transparent" />
                  <div className="absolute bottom-4 left-6 right-6 text-[#FFFFFF]">
                    <p className="text-xs text-[#E6C792] font-medium">{category} · {themePreferences}</p>
                    <h3 className="font-display text-2xl font-semibold mt-0.5">
                      {name.trim() || `${category} at ${location.trim() || 'Hyderabad'}`}
                    </h3>
                  </div>
                </div>

                <div className="p-6 space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="flex items-start gap-2.5">
                      <CalendarDays className="w-4 h-4 text-[#941C50] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-[#1A1614]/55">Date</p>
                        <p className="font-medium text-[#1A1614]">{formatShortDate(date)}</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Clock className="w-4 h-4 text-[#941C50] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-[#1A1614]/55">Schedule</p>
                        <p className="font-mono tabular-nums font-medium text-[#1A1614]">
                          {startTime} – {endTime}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <MapPin className="w-4 h-4 text-[#941C50] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-[#1A1614]/55">Location & Venue</p>
                        <p className="font-medium text-[#1A1614]">
                          {venue.trim() ? `${venue.trim()}, ${location}` : `${location} (Venue TBD)`}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Users className="w-4 h-4 text-[#941C50] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-xs text-[#1A1614]/55">Expected Guests & Package</p>
                        <p className="font-medium text-[#1A1614]">
                          {expectedGuests} guests · {estimate.pkg.name}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[#1A1614]/10">
                    <div>
                      <label htmlFor="book-audience" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                        Audience Type
                      </label>
                      <input
                        id="book-audience"
                        type="text"
                        value={audienceType}
                        onChange={(e) => setAudienceType(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                      />
                    </div>
                    <div>
                      <label htmlFor="book-purpose" className="block text-xs font-medium text-[#1A1614]/80 mb-1.5">
                        Vision / Special Notes
                      </label>
                      <input
                        id="book-purpose"
                        type="text"
                        value={purpose}
                        onChange={(e) => setPurpose(e.target.value)}
                        placeholder="Key rituals, music vibe, catering notes..."
                        className="w-full px-3.5 py-2.5 rounded-lg bg-[#FFFCF4] border border-[#1A1614]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#941C50]/40"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => (step === 1 ? onBackHome() : setStep((prev) => ((prev - 1) as 1 | 2 | 3 | 4)))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#1A1614]/20 text-sm font-medium text-[#1A1614] hover:bg-[#FDF7E4]/60 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {step === 1 ? 'Back to Home' : 'Previous Step'}
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#1A1614] text-[#FFFFFF] text-sm font-semibold hover:bg-[#941C50] transition-colors cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleConfirm}
                disabled={submitting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#C59E5B] text-[#14100F] text-sm font-semibold hover:bg-[#D6B06E] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                {isAuthenticated ? 'Save Event to Workspace' : 'Continue to Sign In & Book'}
              </button>
            )}
          </div>
        </div>

        {/* Sticky Desktop Estimate Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-[96px]">
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#1A1614]/12 p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#1A1614]/10">
              <div>
                <p className="text-xs font-medium text-[#941C50]">Live Booking Summary</p>
                <h3 className="font-display text-lg font-semibold text-[#1A1614] mt-0.5">
                  {category} · {expectedGuests} guests
                </h3>
                <p className="text-xs text-[#1A1614]/60 mt-1">
                  {formatShortDate(date)} · {startTime} – {endTime}
                </p>
              </div>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#1A1614]/75">{estimate.pkg.name} (base)</span>
                <span className="font-mono tabular-nums font-medium text-[#1A1614]">
                  {formatINR(estimate.scaledBase)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#1A1614]/75">Guest scaling ({expectedGuests})</span>
                <span className="font-mono tabular-nums font-medium text-[#1A1614]">
                  {formatINR(estimate.guestCost)}
                </span>
              </div>
              {estimate.selectedAddons.map((addon) => {
                const cost = addon.price + (addon.perGuest ? addon.perGuest * expectedGuests : 0);
                return (
                  <div key={addon.id} className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#1A1614]/70 truncate">{addon.title}</span>
                    <span className="font-mono tabular-nums text-[#1A1614]/85 shrink-0">
                      +{formatINR(cost)}
                    </span>
                  </div>
                );
              })}

              <label className="pt-3 border-t border-[#1A1614]/10 flex items-center justify-between gap-2 text-xs text-[#1A1614]/75 cursor-pointer">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeGst}
                    onChange={(e) => setIncludeGst(e.target.checked)}
                    className="rounded border-[#1A1614]/30 text-[#1A1614]"
                  />
                  Include estimated GST (18%)
                </span>
                <span className="font-mono tabular-nums">
                  {includeGst ? formatINR(estimate.gstAmount) : formatINR(0)}
                </span>
              </label>
            </div>

            <div className="pt-4 border-t border-[#1A1614]/12">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-[#1A1614]">Estimated Total</span>
                <span className="font-mono tabular-nums text-2xl font-semibold text-[#1A1614]">
                  {formatINR(estimate.total)}
                </span>
              </div>
              <p className="text-xs text-[#941C50] font-mono tabular-nums mt-1 text-right">
                ~{formatINR(estimate.perGuest)} per guest
              </p>
            </div>

            <button
              type="button"
              onClick={step < 4 ? handleNext : handleConfirm}
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-[#1A1614] text-[#FFFFFF] text-sm font-semibold hover:bg-[#941C50] disabled:opacity-60 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {step < 4
                ? `Continue to ${STEPS.find((s) => s.id === step + 1)?.label ?? 'Next Step'}`
                : isAuthenticated
                ? 'Save Event to Workspace'
                : 'Sign In & Confirm Booking'}
            </button>

            <p className="text-[11px] text-[#1A1614]/55 leading-relaxed">
              This is an interactive budget estimate you can fine-tune inside the Budget Magic Slider once your event is saved.
            </p>
          </div>
        </aside>
      </div>

      {/* Compact Sticky Bottom Summary Bar on Mobile */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#1A1614] text-[#FFFFFF] border-t border-[#E6C792]/20 px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] text-[#E6C792]">Estimated total</p>
          <p className="font-mono tabular-nums text-base font-semibold">{formatINR(estimate.total)}</p>
        </div>
        <button
          type="button"
          onClick={step < 4 ? handleNext : handleConfirm}
          disabled={submitting}
          className="px-4 py-2 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          {step < 4 ? 'Next Step' : isAuthenticated ? 'Save Event' : 'Book Now'}
        </button>
      </div>
    </div>
  );
}
