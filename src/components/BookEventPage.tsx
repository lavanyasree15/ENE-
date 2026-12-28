import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight } from 'lucide-react';
import { CINEMATIC_REEL_SCENES, EVENT_MEDIA } from '../lib/media';
import type { EventCategory } from '../lib/types';
import { CinematicReel } from './CinematicReel';
import type { BookEventPreset } from './LandingPage';
import { MediaImage } from './MediaImage';

type PackageId = 'essential' | 'signature' | 'bespoke';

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
  preferredLanguage: 'English' | 'Telugu' | 'Hindi' | 'Tamil' | 'Kannada';
  themePreferences: string;
  audienceType: string;
  purpose: string;
  packageId: PackageId;
  addonIds: string[];
  budget: number;
  includeGst: boolean;
}

interface BookEventPageProps {
  preset?: BookEventPreset;
  isAuthenticated: boolean;
  onBackHome: () => void;
  onOpenAuth: (mode: 'login' | 'register', pendingDraft?: BookingDraft, selectedCategory?: EventCategory) => void;
  onConfirmBooking?: (draft: BookingDraft) => Promise<void>;
}

const BOOKING_CATEGORIES: Array<{
  category: EventCategory;
  label: string;
  tagline: string;
  image: string;
}> = [
  { category: 'Wedding', label: 'Wedding', tagline: 'Multi-day mandaps & receptions', image: EVENT_MEDIA.wedding },
  { category: 'College Fest', label: 'College Fest', tagline: 'Stages, live sound & QR entry', image: EVENT_MEDIA.collegeFest },
  { category: 'Farewell Party', label: 'Farewell Party', tagline: 'Tribute nights & twilight lounges', image: EVENT_MEDIA.farewell },
  { category: 'Corporate Event', label: 'Corporate Event', tagline: 'Keynotes, AV & executive dining', image: EVENT_MEDIA.corporate },
  { category: 'Birthday', label: 'Birthday', tagline: 'Rooftops & milestone dinners', image: EVENT_MEDIA.birthday },
  { category: 'Workshop', label: 'Workshop', tagline: 'Hands-on labs & learning sessions', image: EVENT_MEDIA.heroGala },
  { category: 'Cultural Gala', label: 'Cultural Gala', tagline: 'Waterfront dinners & performances', image: EVENT_MEDIA.heroCoastal },
  { category: 'Conference', label: 'Conference', tagline: 'Summits, tracks & check-in desks', image: EVENT_MEDIA.corporate },
  { category: 'Celebration', label: 'Celebration', tagline: 'Custom gatherings & family events', image: EVENT_MEDIA.heroGala },
];

export function BookEventPage({
  preset,
  isAuthenticated,
  onBackHome,
  onOpenAuth,
}: BookEventPageProps) {
  const [hoveredCategory, setHoveredCategory] = useState<EventCategory>(preset?.category ?? 'Wedding');

  const reelScenes = useMemo(() => {
    const preferredIdx = CINEMATIC_REEL_SCENES.findIndex((s) => s.category === hoveredCategory);
    if (preferredIdx <= 0) return CINEMATIC_REEL_SCENES;
    return [
      CINEMATIC_REEL_SCENES[preferredIdx],
      ...CINEMATIC_REEL_SCENES.filter((_, idx) => idx !== preferredIdx),
    ];
  }, [hoveredCategory]);

  function handleSelectCategory(selected: EventCategory) {
    onOpenAuth('login', undefined, selected);
  }

  return (
    <div className="min-h-screen bg-[#FFFCF4] text-[#1A1614]">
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
              className="w-8 h-8 rounded-lg bg-[#941C50] border border-[#C59E5B]/60 text-[#FFFCF4] font-display font-bold text-base flex items-center justify-center shrink-0"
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
            <a
              href="#event-types"
              className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0"
            >
              Event Types
            </a>
          </nav>

          <button
            type="button"
            onClick={() => onOpenAuth('login', undefined, hoveredCategory)}
            className="px-4 py-2 rounded-lg bg-[#C59E5B] text-[#14100F] text-xs font-semibold hover:bg-[#D6B06E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
              Home / Plan an Event
            </button>
            <h1 className="font-display text-[clamp(2.1rem,4vw,3.4rem)] leading-[1.08] font-semibold tracking-tight mb-4">
              Plan Your Celebration
            </h1>
            <p className="text-sm sm:text-base text-[#FFFCF4]/82 leading-relaxed max-w-xl mb-6">
              Choose the type of event you are organizing to sign in and launch straight into your personalized
              ENE-Repeat planning workspace with AI themes, budgets, decor concepts, schedules, and invitations.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#FFFCF4]/75">
              <span>9 celebration styles</span>
              <span aria-hidden="true">·</span>
              <span>Instant sign-in flow</span>
              <span aria-hidden="true">·</span>
              <span>Full AI workspace inside</span>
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
                <p className="text-xs font-medium text-[#E6C792]">{hoveredCategory} Preview Reel</p>
                <p className="font-display text-lg font-semibold text-[#FFFFFF]">
                  {reelScenes[0].title}
                </p>
              </div>
            </CinematicReel>
          </div>
        </div>
      </section>

      {/* Event Type Selector — Clicking any card navigates directly to Sign In */}
      <section id="event-types" className="max-w-6xl mx-auto px-6 py-14 lg:py-16">
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#941C50] mb-1.5">Choose your celebration</p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1A1614] tracking-tight">
              What are we celebrating?
            </h2>
          </div>
          <p className="text-sm text-[#5E544F] max-w-md">
            Select any event type below to continue straight to the Sign In page and start planning in your workspace.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {BOOKING_CATEGORIES.map((item) => (
            <button
              key={item.category}
              type="button"
              onMouseEnter={() => setHoveredCategory(item.category)}
              onFocus={() => setHoveredCategory(item.category)}
              onClick={() => handleSelectCategory(item.category)}
              className="group text-left rounded-2xl overflow-hidden border border-[#1A1614]/12 hover:border-[#C59E5B] bg-[#FFFFFF] transition-all cursor-pointer flex flex-col shadow-[0_4px_20px_rgba(26,22,20,0.03)] hover:shadow-[0_12px_30px_rgba(26,22,20,0.08)]"
            >
              <div className="relative h-44 w-full overflow-hidden bg-[#1A1614]">
                <MediaImage
                  src={item.image}
                  alt={item.label}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                  fallbackLabel={item.label}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-xl font-semibold text-[#1A1614] group-hover:text-[#941C50] transition-colors">
                      {item.label}
                    </h3>
                    <ArrowUpRight className="w-4 h-4 text-[#1A1614]/45 group-hover:text-[#941C50] shrink-0 mt-1 transition-colors" />
                  </div>
                  <p className="text-sm text-[#5E544F] mt-1">{item.tagline}</p>
                </div>
                <span className="text-xs font-semibold text-[#941C50] pt-3 border-t border-[#1A1614]/8">
                  Continue to Sign In →
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Bottom Call to Action Section */}
      <section className="max-w-6xl mx-auto px-6 pb-20">
        <div className="rounded-2xl bg-[#941C50] text-[#FFFCF4] px-8 py-14 md:px-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 border border-[#C59E5B]/30">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight mb-3 text-[#FFFCF4]">
              Ready to plan your next celebration?
            </h2>
            <p className="text-[#FFFCF4]/82 text-sm leading-relaxed">
              Sign in or create a free organizer account to unlock DreamSpace AI decor concepts, budget intelligence,
              multilingual invitations, schedules, menus, and QR RSVP tracking.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('login', undefined, hoveredCategory)}
              className="px-6 py-3 rounded-lg bg-[#FFFCF4] text-[#941C50] text-sm font-semibold hover:bg-[#FDF7E4] transition-colors whitespace-nowrap cursor-pointer"
            >
              {isAuthenticated ? 'Open Workspace' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('register', undefined, hoveredCategory)}
              className="px-5 py-3 rounded-lg border border-[#FFFCF4]/35 text-[#FFFCF4] text-sm font-medium hover:bg-[#FFFCF4]/10 transition-colors whitespace-nowrap cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
