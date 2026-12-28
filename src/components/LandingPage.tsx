import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ArrowUpRight, Globe, Languages, Mail, MapPin } from 'lucide-react';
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
    span: 'md:col-span-1',
  },
  {
    category: 'Workshop',
    title: 'Workshops & Masterclasses',
    subtitle: 'Hands-on session schedules, breakout seating, participant kits, coffee breaks, and digital certificates.',
    meta: 'Interactive · 20–200 learners',
    startingPrice: 65000,
    image: EVENT_MEDIA.heroGala,
    span: 'md:col-span-1',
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

const CAPABILITIES = [
  {
    num: '01.',
    title: 'Vibe Matcher',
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

export function LandingPage({ onOpenAuth, onOpenBookEvent }: LandingPageProps) {
  const [scrolled, setScrolled] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [aboutExpanded, setAboutExpanded] = useState(false);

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
          <a href="#home" className="flex items-center gap-2.5 shrink-0 group">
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
            <a href="#home" className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0">
              Home
            </a>
            <a href="#how-it-works" className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0">
              How It Works
            </a>
            <a href="#celebrations" className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0">
              Celebrations
            </a>
            <a href="#about" className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0">
              About
            </a>
            <button
              type="button"
              onClick={() => onOpenBookEvent()}
              className="hover:text-[#E6C792] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Plan an Event
            </button>
          </nav>

          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="px-4 py-2 rounded-lg bg-[#C59E5B] text-[#14100F] text-sm font-semibold hover:bg-[#D6B06E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In
          </button>
        </div>
      </header>

      {/* Full-Bleed Cinematic Motion Hero */}
      <section id="home" className="relative w-full min-h-[100svh] flex flex-col justify-end">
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
              curated celebration styles, compare transparent packages, and reserve your entire event in minutes.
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
      <section id="capabilities" className="bg-[#FDF7E4] text-[#1A1614] border-t border-[#1A1614]/10 py-20 lg:py-24">
        <div className="max-w-7xl mx-auto px-6">
          <div className="mb-14">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-[#941C50] mb-2">Inside the studio</p>
              <h2 className="font-display text-3xl md:text-4xl font-semibold tracking-tight leading-tight text-[#1A1614]">
                Timeless hospitality backed by an intelligent workspace
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-14 gap-y-12">
            {CAPABILITIES.map((cap) => (
              <div key={cap.num} className="border-t border-[#C59E5B]/50 pt-6">
                <span className="font-mono text-sm font-medium text-[#9E7434] tabular-nums">{cap.num}</span>
                <h3 className="font-display text-2xl font-semibold mt-2 mb-3 text-[#1A1614]">
                  {cap.title}
                </h3>
                <p className="text-[#5E544F] text-[15px] leading-relaxed">{cap.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About Section with Soft Blush Arch */}
      <section id="about" className="relative bg-[#FFFFFF] scroll-mt-[72px]">
        {/* Gentle Curved Arch Transition */}
        <div className="bg-[#FDF7E4] leading-none overflow-hidden">
          <svg
            viewBox="0 0 1440 120"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="block w-full h-[56px] sm:h-[84px] md:h-[104px]"
          >
            <path
              d="M0,120 L0,104 C280,104 490,10 720,10 C950,10 1160,104 1440,104 L1440,120 Z"
              fill="#F7E8EE"
            />
          </svg>
        </div>

        {/* Soft Blush Content Band */}
        <div className="bg-[#F7E8EE] pt-2 pb-16 lg:pb-20 px-6">
          <div className="max-w-5xl mx-auto">
            <h2 className="font-display text-[clamp(2rem,4vw,3.1rem)] font-semibold tracking-tight text-[#1A1614] text-center mb-10">
              About ENE-Repeat
            </h2>

            <div className="max-w-4xl mx-auto text-[#1A1614]">
              <h3 className="font-sans text-xl md:text-2xl font-semibold text-[#1A1614] mb-4">
                End-to-End AI Event Planning
              </h3>
              <p className="text-sm sm:text-[15px] text-[#352E2B] leading-relaxed mb-4">
                ENE-Repeat (Event N Experiences) is here to help you design, coordinate, and run your celebration
                without scattered spreadsheets or last-minute guesswork. From weddings and milestone birthdays to
                workshops, college festivals, farewells, and corporate summits, we turn your idea into a structured,
                ready-to-share event plan.
              </p>
              <p className="text-sm sm:text-[15px] text-[#352E2B] leading-relaxed">
                We understand that organizing an event involves dozens of moving parts. Our{' '}
                <a
                  href="#capabilities"
                  className="text-[#941C50] font-medium hover:text-[#AD2460] underline decoration-[#941C50]/40 underline-offset-4 transition-colors"
                >
                  end-to-end planning workspace
                </a>{' '}
                brings together creative themes, budget breakdowns, detailed schedules, curated food menus, vendor and
                resource checklists, multilingual invitations, and live task tracking—so you can focus on hosting the
                people who matter most.
              </p>

              <AnimatePresence initial={false}>
                {aboutExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="pt-5 space-y-4 text-sm sm:text-[15px] text-[#352E2B] leading-relaxed border-t border-[#941C50]/15 mt-5">
                      <p>
                        Inside <span className="font-semibold text-[#1A1614]">DreamSpace AI</span>, you can enter your
                        decor budget, guest count, and venue photographs to explore three distinct decoration concepts,
                        compare category-wise INR allocations, preview area visuals and walkthroughs, and refine
                        individual zones while staying aligned with your budget.
                      </p>
                      <p>
                        ENE-Repeat also generates digital posters for WhatsApp and Instagram, welcome speeches and
                        announcements, event-specific games and entertainment ideas, login-free RSVP links with QR
                        check-in passes, and downloadable management reports in English, Telugu, Hindi, Tamil, and
                        Kannada.
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <button
                type="button"
                onClick={() => setAboutExpanded((prev) => !prev)}
                aria-expanded={aboutExpanded}
                className="mt-7 text-sm font-medium text-[#941C50] hover:text-[#AD2460] border-b border-[#941C50] pb-0.5 transition-colors cursor-pointer"
              >
                {aboutExpanded ? 'Read less' : 'Read more'}
              </button>
            </div>
          </div>
        </div>

        {/* Centered Brand Emblem Strip above Footer */}
        <div className="bg-[#FFFFFF] py-12 px-6 flex flex-col items-center justify-center text-center">
          <svg
            viewBox="0 0 64 64"
            aria-hidden="true"
            className="w-11 h-11 text-[#941C50] mb-3"
            fill="currentColor"
          >
            {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
              <ellipse
                key={angle}
                cx="32"
                cy="14"
                rx="4.6"
                ry="10"
                transform={`rotate(${angle} 32 32)`}
              />
            ))}
            <circle cx="32" cy="32" r="4.2" fill="#C59E5B" />
          </svg>
          <p className="font-display text-xl sm:text-2xl font-semibold text-[#941C50] tracking-tight">
            ENE-Repeat
          </p>
          <p className="text-xs font-medium tracking-[0.06em] text-[#9E7434] mt-1">
            Event N Experiences
          </p>
        </div>
      </section>

      {/* Editorial 4-Column Footer */}
      <footer className="border-t border-[#C59E5B]/40 bg-gradient-to-b from-[#FDF7E4] via-[#FDF4E7] to-[#F7E8EE] text-[#1A1614]">
        <div className="max-w-7xl mx-auto px-6 pt-16 pb-12">
          {/* Top Intro Row */}
          <div className="max-w-3xl pb-12 border-b border-[#C59E5B]/35">
            <h2 className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#1A1614]">
              Plan Your Next Celebration With Us
            </h2>
            <p className="mt-3 text-sm text-[#5E544F] leading-relaxed">
              ENE-Repeat (Event N Experiences) is your end-to-end event planning studio. From selecting themes, budgets,
              and DreamSpace AI decor concepts to creating multilingual invitations, schedules, menus, guest RSVPs, and
              complete management reports — we bring every detail of your celebration into one calm workspace.
            </p>
          </div>

          {/* 4-Column Directory */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-10 py-12">
            {/* Column 1: Platform */}
            <div>
              <h3 className="text-sm font-semibold text-[#941C50] mb-5">Platform</h3>
              <ul className="space-y-3 text-sm text-[#1A1614]">
                <li>
                  <a href="#home" className="hover:text-[#941C50] transition-colors">Home</a>
                </li>
                <li>
                  <a href="#how-it-works" className="hover:text-[#941C50] transition-colors">How It Works</a>
                </li>
                <li>
                  <a href="#celebrations" className="hover:text-[#941C50] transition-colors">Celebrations</a>
                </li>
                <li>
                  <a href="#about" className="hover:text-[#941C50] transition-colors">About</a>
                </li>
                <li>
                  <a href="#capabilities" className="hover:text-[#941C50] transition-colors">AI Planning Studios</a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenBookEvent()}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    Plan an Event
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    Organizer Sign In
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    Create Free Account
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 2: Explore */}
            <div>
              <h3 className="text-sm font-semibold text-[#941C50] mb-5">Explore</h3>
              <ul className="space-y-3 text-sm text-[#1A1614]">
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenBookEvent({ category: 'Wedding' })}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    Weddings &amp; Receptions
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenBookEvent({ category: 'Workshop' })}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    Workshops &amp; Masterclasses
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenBookEvent({ category: 'College Fest' })}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    College Festivals
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenBookEvent({ category: 'Farewell Party' })}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    Farewell Evenings
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenBookEvent({ category: 'Corporate Event' })}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    Summits &amp; Conferences
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenBookEvent({ category: 'Birthday' })}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    Milestone Birthdays
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    DreamSpace AI Decor Studio
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="hover:text-[#941C50] transition-colors cursor-pointer text-left"
                  >
                    Invitation &amp; Poster Studio
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 3: Platform Details / Contact */}
            <div className="space-y-5">
              <h3 className="text-sm font-semibold text-[#941C50]">Planning Info</h3>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#9E7434]">Workspace Support</p>
                <p className="flex items-center gap-2 text-sm text-[#1A1614]">
                  <Mail className="w-4 h-4 text-[#941C50] shrink-0" />
                  <span>In-app Organizer Workspace</span>
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#9E7434]">Languages Supported</p>
                <p className="flex items-start gap-2 text-sm text-[#1A1614] leading-snug">
                  <Languages className="w-4 h-4 text-[#941C50] shrink-0 mt-0.5" />
                  <span>English, Telugu, Hindi, Tamil &amp; Kannada</span>
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#9E7434]">Planning Coverage</p>
                <p className="flex items-start gap-2 text-sm text-[#1A1614] leading-snug">
                  <MapPin className="w-4 h-4 text-[#941C50] shrink-0 mt-0.5" />
                  <span>Tailored for Indian weddings, campuses, corporate teams &amp; private celebrations</span>
                </p>
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-[#9E7434]">Availability</p>
                <p className="flex items-center gap-2 text-sm text-[#1A1614]">
                  <Globe className="w-4 h-4 text-[#941C50] shrink-0" />
                  <span>24/7 Self-Service AI Planning</span>
                </p>
              </div>
            </div>

            {/* Column 4: Follow Us On */}
            <div>
              <h3 className="text-sm font-semibold text-[#941C50] mb-5">Follow Us On</h3>
              <ul className="space-y-3.5 text-sm text-[#1A1614]">
                {[
                  {
                    label: 'Instagram',
                    svg: (
                      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9">
                        <rect x="3" y="3" width="18" height="18" rx="5" />
                        <circle cx="12" cy="12" r="4" />
                        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                      </svg>
                    ),
                  },
                  {
                    label: 'Facebook',
                    svg: (
                      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                        <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2.4H8.1v3h2.5V21h2.9Z" />
                      </svg>
                    ),
                  },
                  {
                    label: 'YouTube',
                    svg: (
                      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                        <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.9 12 4.9 12 4.9s-6 0-7.7.4a2.7 2.7 0 0 0-1.9 1.9A28 28 0 0 0 2 12a28 28 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.4 7.7.4 7.7.4s6 0 7.7-.4a2.7 2.7 0 0 0 1.9-1.9A28 28 0 0 0 22 12a28 28 0 0 0-.4-4.8ZM10 15.2V8.8l5.2 3.2-5.2 3.2Z" />
                      </svg>
                    ),
                  },
                  {
                    label: 'LinkedIn',
                    svg: (
                      <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
                        <path d="M6.5 8.5a1.8 1.8 0 1 1 0-3.6 1.8 1.8 0 0 1 0 3.6ZM5 19.5h3v-9.5H5v9.5Zm5-9.5h2.9v1.3h.1c.4-.8 1.4-1.6 2.9-1.6 3.1 0 3.6 2 3.6 4.7v5.1h-3v-4.5c0-1.1 0-2.5-1.5-2.5s-1.7 1.2-1.7 2.4v4.6h-3v-9.5Z" />
                      </svg>
                    ),
                  },
                  {
                    label: 'X',
                    svg: (
                      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor">
                        <path d="M18.2 3h2.9l-6.3 7.2L22 21h-5.8l-4.5-6-5.2 6H3.6l6.7-7.7L3.3 3h5.9l4.1 5.4L18.2 3Zm-1 16.3h1.6L8.2 4.6H6.5l10.7 14.7Z" />
                      </svg>
                    ),
                  },
                ].map((item) => (
                  <li key={item.label}>
                    <a
                      href="#home"
                      aria-label={item.label}
                      className="inline-flex items-center gap-3 text-[#1A1614] hover:text-[#941C50] transition-colors group"
                    >
                      <span className="w-8 h-8 rounded-full border border-[#C59E5B]/55 bg-[#FFFFFF] flex items-center justify-center text-[#1A1614] group-hover:border-[#941C50] group-hover:bg-[#941C50] group-hover:text-[#FFFCF4] transition-colors shrink-0">
                        {item.svg}
                      </span>
                      <span>{item.label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Disclaimer & Bottom Brand Line */}
          <div className="pt-8 border-t border-[#C59E5B]/35 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-[#5E544F]">
            <p className="max-w-3xl leading-relaxed">
              Disclaimer: Budget breakdowns, material quantities, menus, and vendor suggestions generated by ENE-Repeat
              and DreamSpace AI are planning estimates to assist coordination — please confirm final pricing and
              availability directly with your local vendors.
            </p>
            <div className="flex items-center gap-2 shrink-0 text-[#1A1614]">
              <span className="font-display font-bold">ENE-Repeat</span>
              <span aria-hidden="true" className="text-[#C59E5B]">·</span>
              <span className="text-[#5E544F]">Event N Experiences</span>
            </div>
          </div>
        </div>
      </footer>

    </div>
  );
}
