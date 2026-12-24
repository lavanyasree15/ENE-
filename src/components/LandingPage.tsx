import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Check, Play, X } from 'lucide-react';
import { formatINR } from '../lib/format';
import { CINEMATIC_REEL_SCENES, EVENT_MEDIA } from '../lib/media';
import type { EventCategory } from '../lib/types';
import { CinematicReel } from './CinematicReel';
import { HowItWorksSection } from './HowItWorksSection';
import { MediaImage } from './MediaImage';

export interface BookEventPreset {
  category?: EventCategory;
  budget?: number;
  guests?: number;
}

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register', presetCategory?: EventCategory) => void;
  onOpenBookEvent: (preset?: BookEventPreset) => void;
}

const SHOWCASE_CATEGORIES: Array<{
  category: EventCategory;
  title: string;
  subtitle: string;
  meta: string;
  startingPrice: number;
  image: string;
  span: string;
}> = [
  {
    category: 'Wedding',
    title: 'Weddings & Receptions',
    subtitle: 'Palace courtyards, brass & silk mandaps, multi-day choreography, catering counts, and family RSVP tables.',
    meta: 'Courtyard · Heritage · Coastal',
    startingPrice: 450000,
    image: EVENT_MEDIA.wedding,
    span: 'md:col-span-2',
  },
  {
    category: 'College Fest',
    title: 'College Festivals',
    subtitle: 'Amphitheater stages, sound rigs, sponsorship allocation, and instant QR student entry passes.',
    meta: 'Amphitheater · 300–2,500 guests',
    startingPrice: 180000,
    image: EVENT_MEDIA.collegeFest,
    span: 'md:col-span-1',
  },
  {
    category: 'Farewell Party',
    title: 'Farewell Evenings',
    subtitle: 'Candlelit archways, tribute timelines, acoustic sets, memory walls, and batch-wide RSVP links.',
    meta: 'Dusk Lounge · Keepsake Cards',
    startingPrice: 120000,
    image: EVENT_MEDIA.farewell,
    span: 'md:col-span-1',
  },
  {
    category: 'Corporate Event',
    title: 'Summits & Conferences',
    subtitle: 'Auditorium sightlines, AV schedules, speaker briefings, and post-event sentiment reports.',
    meta: 'Keynotes · Roundtables',
    startingPrice: 260000,
    image: EVENT_MEDIA.corporate,
    span: 'md:col-span-1',
  },
  {
    category: 'Birthday',
    title: 'Milestone Birthdays',
    subtitle: 'Candlelit tables, golden balloons, custom music cues, and sharable invitations.',
    meta: 'Intimate · 25–150 guests',
    startingPrice: 85000,
    image: '/src/assets/images/hero_land_birthday_table_1798034060888.jpg',
    span: 'md:col-span-1',
  },
];

const FEATURE_STORIES = [
  {
    id: 'story-courtyard',
    category: 'Wedding' as EventCategory,
    title: 'The Courtyard Vows',
    location: 'Hyderabad · 450 Guests',
    duration: 'Multi-day reel preview',
    summary: 'Fairy-lit stone arches, reflective pool seating, jasmine mandap drapery, and warm brass acoustics planned down to the minute.',
    image: EVENT_MEDIA.heroCourtyard,
    sceneIndex: 0,
  },
  {
    id: 'story-coastal',
    category: 'Cultural Gala' as EventCategory,
    title: 'Twilight by the Water',
    location: 'Goa & Visakhapatnam · 280 Guests',
    duration: 'Evening gala preview',
    summary: 'Long linen dining tables under amber festoon lights, coastal breezes, live strings, and sunset cocktail choreography.',
    image: EVENT_MEDIA.heroCoastal,
    sceneIndex: 2,
  },
  {
    id: 'story-lawn',
    category: 'Celebration' as EventCategory,
    title: 'Garden Acoustic Pavilion',
    location: 'Bengaluru · 220 Guests',
    duration: 'Open-air reel preview',
    summary: 'Floral welcome archways, live unplugged stage sets, effortless guest flow, and candlelit dinner tables.',
    image: EVENT_MEDIA.heroGala,
    sceneIndex: 1,
  },
];

const CAPABILITIES = [
  {
    num: '01.',
    title: 'Event DNA & Vibe Matcher',
    desc: 'Generate a cohesive creative direction tailored to budget, audience, and language—complete with palette swatches, decor direction, dress code, music cues, and invitation style.',
  },
  {
    num: '02.',
    title: 'Voice-to-Event Drafting (English & Telugu)',
    desc: 'Speak naturally about guest count, venue, and budget in lakhs. ENE-Repeat extracts structured form fields for you to review and confirm before generating the plan.',
  },
  {
    num: '03.',
    title: 'Budget Magic & What-If Simulator',
    desc: 'Adjust spending sliders or test sudden headcount shifts to see exact catering plates, seating tables, venue utilization, crew needs, and over-budget alerts.',
  },
  {
    num: '04.',
    title: 'Poster Studio, RSVP Links & Live Tasks',
    desc: 'Compose downloadable posters in Instagram and WhatsApp formats, share login-free RSVP links with QR check-in passes, and synchronize tasks in real time.',
  },
];

const SAMPLE_SPLITS = [
  { label: 'Food & Catering', pct: 30, color: '#941C50' },
  { label: 'Venue & Power', pct: 22, color: '#1A1614' },
  { label: 'Decoration & Light', pct: 18, color: '#C59E5B' },
  { label: 'Entertainment & Sound', pct: 16, color: '#A46C6A' },
  { label: 'Photography & Media', pct: 9, color: '#6E5F58' },
  { label: 'Contingency Reserve', pct: 5, color: '#D7C7B7' },
];

export function LandingPage({ onOpenAuth, onOpenBookEvent }: LandingPageProps) {
  const [scrolled, setScrolled] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [previewStory, setPreviewStory] = useState<(typeof FEATURE_STORIES)[number] | null>(null);
  const [sampleBudget, setSampleBudget] = useState(350000);
  const [sampleGuests, setSampleGuests] = useState(250);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 56);
    }
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const currentScene = CINEMATIC_REEL_SCENES[heroIndex];

  return (
    <div className="min-h-screen bg-[#FFFCF4] text-[#1A1614]">
      {/* Transparent-to-Solid Luxury Sticky Header */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
          scrolled
            ? 'bg-[#1A1614]/96 backdrop-blur-lg border-b border-[#C59E5B]/25 shadow-sm'
            : 'bg-gradient-to-b from-[#14100F]/75 via-[#14100F]/25 to-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 h-[72px] flex items-center justify-between gap-8">
          <a href="#top" className="flex items-center gap-2.5 shrink-0 group">
            <span
              aria-hidden="true"
              className="w-8 h-8 rounded-lg bg-[#941C50] border border-[#C59E5B]/60 text-[#FFFCF4] font-display font-bold text-base flex items-center justify-center shrink-0"
            >
              E
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-lg font-bold tracking-tight text-[#FFFCF4] whitespace-nowrap">
                ENE-Repeat
              </span>
              <span className="text-[10px] font-medium tracking-[0.04em] text-[#E6C792] whitespace-nowrap mt-0.5">
                Event N Experiences
              </span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#FFFCF4]/90">
            <a href="#stories" className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0">
              Stories
            </a>
            <a href="#how-it-works" className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#celebrations" className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0">
              Celebrations
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onOpenBookEvent()}
            className="px-4 py-2 rounded-lg bg-[#C59E5B] text-[#14100F] text-sm font-semibold hover:bg-[#D6B06E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Plan an Event
          </button>
        </div>
      </header>

      {/* Full-Bleed Cinematic Motion Hero */}
      <section id="top" className="relative w-full min-h-[100svh] flex flex-col justify-end">
        <CinematicReel
          scenes={CINEMATIC_REEL_SCENES}
          activeIndex={heroIndex}
          onIndexChange={setHeroIndex}
          intervalMs={6000}
          showControls={false}
          className="absolute inset-0 w-full h-full min-h-[100svh]"
          scrimClassName="bg-gradient-to-t from-[#14100F]/88 via-[#1A1614]/32 to-[#14100F]/46"
        />

        <div className="relative z-10 w-full max-w-7xl mx-auto px-6 pt-36 pb-10 lg:pb-12">
          <div className="max-w-3xl">
            <motion.p
              key={`kicker-${currentScene.id}`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="text-sm font-medium text-[#E6C792] tracking-wide mb-3"
            >
              {currentScene.title} · {currentScene.location}
            </motion.p>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
              className="font-display text-[#FFFFFF] text-[clamp(2.6rem,5.4vw,4.75rem)] leading-[1.04] font-semibold tracking-tight mb-5"
            >
              Imagine It. Plan It. Experience It.
            </motion.h1>

            <p className="text-[#FFFCF4]/88 text-base sm:text-lg leading-relaxed max-w-2xl mb-8">
              From heritage courtyard weddings and amphitheater college fests to coastal farewells and summits — explore
              signature celebration stories, compare transparent packages, and reserve your entire event in minutes.
            </p>

            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => onOpenBookEvent({ category: currentScene.category })}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#941C50] text-[#FFFCF4] border border-[#C59E5B]/45 text-sm font-semibold hover:bg-[#AD2460] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Plan an Event
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#how-it-works"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#FFFCF4] border-b border-[#C59E5B]/80 pb-0.5 hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0"
              >
                See How It Works
              </a>
            </div>
          </div>

          {/* Clean Slide Dots */}
          <div className="mt-12 flex items-center justify-center gap-2.5" role="tablist" aria-label="Showcase slides">
            {CINEMATIC_REEL_SCENES.map((scene, idx) => {
              const active = idx === heroIndex;
              return (
                <button
                  key={scene.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show ${scene.chapter}`}
                  onClick={() => setHeroIndex(idx)}
                  className={`rounded-full transition-all duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E6C792] ${
                    active
                      ? 'w-2.5 h-2.5 bg-[#C59E5B]'
                      : 'w-2 h-2 bg-[#FFFCF4]/42 hover:bg-[#FFFCF4]/78'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* Signature Stories */}
      <section id="stories" className="max-w-7xl mx-auto px-6 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-sm font-medium text-[#941C50] mb-2">Signature stories</p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#1A1614] tracking-tight">
              Preview the mood before you book the date
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenBookEvent()}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#941C50] border-b border-[#941C50]/40 pb-0.5 hover:border-[#941C50] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Custom Booking
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {FEATURE_STORIES.map((story) => (
            <button
              key={story.id}
              type="button"
              onClick={() => setPreviewStory(story)}
              className="group text-left bg-[#FFFFFF] rounded-2xl overflow-hidden border border-[#1A1614]/10 hover:border-[#C59E5B] transition-colors cursor-pointer flex flex-col"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#1A1614]">
                <MediaImage
                  src={story.image}
                  alt={story.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  fallbackLabel={story.title}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#14100F]/68 via-transparent to-transparent" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-[#FFFCF4]/92 text-[#941C50] flex items-center justify-center shadow-md group-hover:scale-110 transition-transform">
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </span>
                </span>
                <span className="absolute bottom-3 left-4 text-xs font-medium text-[#FFFCF4]/95">
                  {story.location} · {story.duration}
                </span>
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-display text-xl font-semibold text-[#1A1614] mb-2">
                    {story.title}
                  </h3>
                  <p className="text-sm text-[#5E544F] leading-relaxed">{story.summary}</p>
                </div>
                <p className="mt-5 text-xs font-semibold text-[#941C50] inline-flex items-center gap-1">
                  Open Showcase Preview
                  <ArrowRight className="w-3.5 h-3.5" />
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* How It Works — Vertical 3-Step Interactive Layout */}
      <HowItWorksSection
        onStartPlanning={() => onOpenBookEvent()}
        onOpenAuth={() => onOpenAuth('register')}
      />

      {/* Event Categories Showcase */}
      <section id="celebrations" className="max-w-7xl mx-auto px-6 py-20 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-sm font-medium text-[#941C50] mb-2">Curated experiences</p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#1A1614] tracking-tight">
              Choose your celebration to explore packages
            </h2>
          </div>
          <p className="text-sm text-[#5E544F] max-w-md leading-relaxed">
            Every card opens our interactive booking builder pre-filled with category pricing, decor styles, and custom
            add-ons.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {SHOWCASE_CATEGORIES.map((item, idx) => (
            <motion.button
              key={item.category}
              type="button"
              onClick={() => onOpenBookEvent({ category: item.category, budget: item.startingPrice })}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.45, delay: idx * 0.05 }}
              className={`group text-left bg-[#FFFFFF] rounded-2xl overflow-hidden border border-[#1A1614]/10 hover:border-[#C59E5B] transition-colors cursor-pointer flex flex-col ${item.span}`}
            >
              <div className="relative h-64 overflow-hidden bg-[#1A1614]">
                <MediaImage
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                  fallbackLabel={item.title}
                />
              </div>
              <div className="p-6 flex flex-col flex-1 justify-between">
                <div>
                  <p className="text-xs text-[#9E7434] font-medium mb-2">{item.meta}</p>
                  <div className="flex items-start justify-between gap-4">
                    <h3 className="font-display text-xl font-semibold text-[#1A1614] leading-snug">
                      {item.title}
                    </h3>
                    <ArrowUpRight className="w-4 h-4 text-[#1A1614]/45 group-hover:text-[#941C50] shrink-0 mt-1 transition-colors" />
                  </div>
                  <p className="text-sm text-[#5E544F] mt-2 leading-relaxed">{item.subtitle}</p>
                </div>
                <div className="mt-5 pt-4 border-t border-[#1A1614]/10 flex items-center justify-between text-xs">
                  <span className="font-mono tabular-nums text-[#5E544F]">
                    Starting from {formatINR(item.startingPrice)}
                  </span>
                  <span className="font-semibold text-[#941C50] group-hover:text-[#AD2460] transition-colors">
                    Configure & Book
                  </span>
                </div>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* Capabilities Band */}
      <section id="capabilities" className="bg-[#1A1614] text-[#FFFCF4] py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#E6C792] mb-2">Inside the studio</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight leading-tight">
                Timeless hospitality backed by an intelligent workspace
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onOpenAuth('register')}
              className="px-5 py-2.5 rounded-lg border border-[#C59E5B]/55 text-sm font-medium text-[#FFFCF4] hover:bg-[#C59E5B]/14 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Organizer Workspace
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-14 gap-y-12">
            {CAPABILITIES.map((cap) => (
              <div key={cap.num} className="border-t border-[#FFFCF4]/15 pt-6">
                <span className="font-mono text-sm text-[#C59E5B] tabular-nums">{cap.num}</span>
                <h3 className="font-display text-2xl font-semibold mt-2 mb-3 text-[#FFFFFF]">
                  {cap.title}
                </h3>
                <p className="text-[#FFFCF4]/76 text-[15px] leading-relaxed">{cap.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Interactive Live Budget Preview */}
      <section id="budget-preview" className="max-w-7xl mx-auto px-6 py-20 lg:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#941C50] mb-2">Quick estimate</p>
            <h2 className="font-display text-3xl md:text-4xl font-semibold text-[#1A1614] tracking-tight mb-4">
              Estimate your celebration before choosing a package
            </h2>
            <p className="text-sm text-[#5E544F] leading-relaxed mb-8">
              Slide budget and headcount to preview category allocations and per-guest costs. Continue directly to Book
              Event with your numbers carried over.
            </p>

            <div className="space-y-6 bg-[#FFFFFF] p-6 rounded-2xl border border-[#1A1614]/10">
              <div>
                <div className="flex items-center justify-between text-sm mb-2">
                  <label htmlFor="preview-budget" className="font-medium text-[#1A1614]">
                    Total Event Budget
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#941C50]">
                    {formatINR(sampleBudget)}
                  </span>
                </div>
                <input
                  id="preview-budget"
                  type="range"
                  min={50000}
                  max={2500000}
                  step={25000}
                  value={sampleBudget}
                  onChange={(e) => setSampleBudget(Number(e.target.value))}
                  className="ene-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-sm mb-2">
                  <label htmlFor="preview-guests" className="font-medium text-[#1A1614]">
                    Expected Guests
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#1A1614]">
                    {sampleGuests} guests
                  </span>
                </div>
                <input
                  id="preview-guests"
                  type="range"
                  min={30}
                  max={1000}
                  step={10}
                  value={sampleGuests}
                  onChange={(e) => setSampleGuests(Number(e.target.value))}
                  className="ene-slider"
                />
              </div>

              <div className="pt-4 border-t border-[#1A1614]/10 flex items-center justify-between">
                <span className="text-sm text-[#5E544F]">Estimated per guest</span>
                <span className="font-mono tabular-nums text-lg font-semibold text-[#941C50]">
                  {formatINR(Math.round(sampleBudget / sampleGuests))}
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#FFFFFF] p-7 rounded-2xl border border-[#1A1614]/10">
            <div className="flex items-baseline justify-between mb-6 pb-4 border-b border-[#1A1614]/10">
              <h3 className="font-display text-xl font-semibold text-[#1A1614]">
                Suggested Category Breakdown
              </h3>
              <span className="font-mono text-xs text-[#5E544F] tabular-nums">100% allocated</span>
            </div>

            <div className="space-y-4">
              {SAMPLE_SPLITS.map((row) => {
                const amount = Math.round((sampleBudget * row.pct) / 100);
                return (
                  <div key={row.label}>
                    <div className="flex items-center justify-between text-sm mb-1.5">
                      <span className="font-medium text-[#1A1614]">{row.label}</span>
                      <span className="font-mono tabular-nums text-[#5E544F]">
                        {row.pct}% · {formatINR(amount)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#FDF7E4] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${row.pct * 2.6}%`, maxWidth: '100%', backgroundColor: row.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-8 pt-6 border-t border-[#1A1614]/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-[#5E544F]">
                <Check className="w-4 h-4 text-[#941C50]" />
                <span>Recommended catering buffer: {Math.ceil(sampleGuests * 1.12)} plates</span>
              </div>
              <button
                type="button"
                onClick={() => onOpenBookEvent({ budget: sampleBudget, guests: sampleGuests })}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#941C50] text-[#FFFCF4] text-xs font-semibold hover:bg-[#AD2460] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Continue to Plan Event
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="max-w-7xl mx-auto px-6 pb-20">
        <div className="rounded-2xl bg-[#941C50] text-[#FFFCF4] px-8 py-14 md:px-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-8 border border-[#FFFCF4]/15 selection:bg-[#FFFCF4]/25 selection:text-[#FFFCF4]">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight mb-3 bg-transparent text-[#FFFCF4]">
              Ready to plan your next celebration?
            </h2>
            <p className="text-[#FFFCF4]/82 text-sm leading-relaxed">
              Configure your event date, timings, guest count, package tier, and custom add-ons in four guided steps —
              then launch straight into your live planning workspace.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => onOpenBookEvent()}
              className="px-6 py-3 rounded-lg bg-[#FFFCF4] text-[#941C50] text-sm font-semibold hover:bg-[#FDF7E4] transition-colors whitespace-nowrap cursor-pointer"
            >
              Plan an Event
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-5 py-3 rounded-lg border border-[#FFFCF4]/35 text-[#FFFCF4] text-sm font-medium hover:bg-[#FFFCF4]/10 transition-colors whitespace-nowrap cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </section>

      {/* Quiet Luxury Footer */}
      <footer className="border-t border-[#1A1614]/10 bg-[#FFFFFF] py-10">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#5E544F]">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-[#1A1614]">ENE-Repeat</span>
            <span aria-hidden="true">·</span>
            <span>Event N Experiences</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#stories" className="hover:text-[#941C50] transition-colors">Stories</a>
            <a href="#how-it-works" className="hover:text-[#941C50] transition-colors">How It Works</a>
            <a href="#celebrations" className="hover:text-[#941C50] transition-colors">Celebrations</a>
            <button
              type="button"
              onClick={() => onOpenBookEvent()}
              className="hover:text-[#941C50] transition-colors cursor-pointer"
            >
              Plan Event
            </button>
          </div>
        </div>
      </footer>

      {/* Story Reel Preview Modal */}
      {previewStory && (
        <div
          className="fixed inset-0 z-50 bg-[#14100F]/84 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={previewStory.title}
          onClick={() => setPreviewStory(null)}
        >
          <div
            className="w-full max-w-4xl bg-[#1A1614] rounded-2xl overflow-hidden border border-[#C59E5B]/30 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative aspect-[16/9]">
              <CinematicReel
                scenes={[
                  CINEMATIC_REEL_SCENES[previewStory.sceneIndex],
                  CINEMATIC_REEL_SCENES[(previewStory.sceneIndex + 1) % CINEMATIC_REEL_SCENES.length],
                  CINEMATIC_REEL_SCENES[(previewStory.sceneIndex + 2) % CINEMATIC_REEL_SCENES.length],
                ]}
                intervalMs={4200}
                showControls={false}
                className="w-full h-full"
              />
              <button
                type="button"
                onClick={() => setPreviewStory(null)}
                aria-label="Close preview"
                className="absolute top-4 right-4 z-30 w-9 h-9 rounded-full bg-[#14100F]/75 text-[#FFFCF4] hover:bg-[#14100F] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6 text-[#FFFCF4]">
              <div className="max-w-xl">
                <p className="text-xs font-medium text-[#E6C792] mb-1">
                  {previewStory.location} · Showcase Reel
                </p>
                <h3 className="font-display text-2xl font-semibold text-[#FFFFFF] mb-2">
                  {previewStory.title}
                </h3>
                <p className="text-sm text-[#FFFCF4]/75 leading-relaxed">{previewStory.summary}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const category = previewStory.category;
                  setPreviewStory(null);
                  onOpenBookEvent({ category });
                }}
                className="px-6 py-3 rounded-lg bg-[#C59E5B] text-[#14100F] text-sm font-semibold hover:bg-[#D6B06E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Book Similar Style
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
