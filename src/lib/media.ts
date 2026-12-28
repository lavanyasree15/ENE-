import type { EventCategory } from './types';

export const EVENT_MEDIA = {
  heroGala: '/src/assets/images/white_hero_garden_gala_1798031854088.jpg',
  heroCourtyard: '/src/assets/images/white_hero_wedding_courtyard_1798031854642.jpg',
  heroCoastal: '/src/assets/images/white_hero_waterfront_dinner_1798031856837.jpg',
  wedding: '/src/assets/images/white_hero_wedding_courtyard_1798031854642.jpg',
  collegeFest: '/src/assets/images/white_college_fest_gala_1798031856775.jpg',
  corporate: '/src/assets/images/white_rooftop_soiree_1798031857211.jpg',
  birthday: '/src/assets/images/white_hero_garden_gala_1798031854088.jpg',
  farewell: '/src/assets/images/white_farewell_soiree_1798031855519.jpg',
} as const;

export interface ReelScene {
  id: string;
  chapter: string;
  title: string;
  location: string;
  category: EventCategory;
  image: string;
  /** Optional Tailwind object-position class for best framing */
  objectPosition?: string;
  /** Optional real MP4 video URL (e.g. generated via Gemini Omni Flash) */
  videoSrc?: string;
  /** Gentle Ken Burns motion vector */
  motionFrom: { scale: number; x: string; y: string };
  motionTo: { scale: number; x: string; y: string };
}

export const CINEMATIC_REEL_SCENES: ReelScene[] = [
  {
    id: 'beach-white-mandap',
    chapter: 'Beach Mandap',
    title: 'All-White Coastal Floral Mandap',
    location: 'Goa · Visakhapatnam · Oceanfront',
    category: 'Wedding',
    image: '/src/assets/images/hero_land_beach_mandap_1798034057637.jpg',
    objectPosition: 'object-center',
    motionFrom: { scale: 1.0, x: '0%', y: '0%' },
    motionTo: { scale: 1.035, x: '0%', y: '0%' },
  },
  {
    id: 'heritage-banana-stage',
    chapter: 'Heritage Stage',
    title: 'Banana-Leaf & Temple Door Stage',
    location: 'South Indian Traditional · Brass & Florals',
    category: 'Wedding',
    image: '/src/assets/images/hero_land_heritage_stage_1798034059537.jpg',
    objectPosition: 'object-center',
    motionFrom: { scale: 1.035, x: '0%', y: '0%' },
    motionTo: { scale: 1.0, x: '0%', y: '0%' },
  },
  {
    id: 'pastel-ring-reception',
    chapter: 'Reception',
    title: 'Pastel Marble Ring Reception Stage',
    location: 'Chandeliers · Floral Arches',
    category: 'Wedding',
    image: '/src/assets/images/hero_land_ring_reception_1798034061082.jpg',
    objectPosition: 'object-center',
    motionFrom: { scale: 1.0, x: '0%', y: '0%' },
    motionTo: { scale: 1.035, x: '0%', y: '0%' },
  },
  {
    id: 'muggu-jasmine-mandap',
    chapter: 'Traditional',
    title: 'Sage & Jasmine Muggu Mandap',
    location: 'Telugu Muhurtham · Garland Backdrop',
    category: 'Wedding',
    image: '/src/assets/images/hero_land_muggu_mandap_1798034061320.jpg',
    objectPosition: 'object-center',
    motionFrom: { scale: 1.035, x: '0%', y: '0%' },
    motionTo: { scale: 1.0, x: '0%', y: '0%' },
  },
  {
    id: 'ivory-lotus-backdrop',
    chapter: 'Pellikuthuru',
    title: 'Ivory & Lotus Floral Backdrop',
    location: 'Intimate Ceremonies · Hanging Garlands',
    category: 'Celebration',
    image: '/src/assets/images/hero_land_ivory_lotus_1798034062260.jpg',
    objectPosition: 'object-center',
    motionFrom: { scale: 1.0, x: '0%', y: '0%' },
    motionTo: { scale: 1.035, x: '0%', y: '0%' },
  },
  {
    id: 'candlelit-birthday',
    chapter: 'Birthdays',
    title: 'Candlelit Intimate Birthday Setup',
    location: 'Taper Candles · Golden Balloons',
    category: 'Birthday',
    image: '/src/assets/images/hero_land_birthday_table_1798034060888.jpg',
    objectPosition: 'object-center',
    motionFrom: { scale: 1.035, x: '0%', y: '0%' },
    motionTo: { scale: 1.0, x: '0%', y: '0%' },
  },
];

export const THEME_OPTIONS = [
  'All-White & Champagne Gold',
  'Ivory Silk & Royal Burgundy',
  'Minimalist Modern White',
  'Garden Botanical Ivory',
  'Twilight Courtyard White',
  'Festive Campus Gold & Ivory',
  'Vintage Retro Classic',
  'Blush Rose & Pearl White',
  'Luxury Charcoal & Gold',
  'Traditional Heritage Ivory',
  'Boho Candlelit Linen',
  'Surprise Me (AI Choice)',
] as const;

export const POSTER_BACKDROPS = [
  { id: 'heroCourtyard', label: 'Ivory Courtyard Mandap', src: EVENT_MEDIA.heroCourtyard },
  { id: 'heroGala', label: 'White Glasshouse Pavilion', src: EVENT_MEDIA.heroGala },
  { id: 'heroCoastal', label: 'Waterfront White Canopy', src: EVENT_MEDIA.heroCoastal },
  { id: 'collegeFest', label: 'Ivory Stage Gala', src: EVENT_MEDIA.collegeFest },
  { id: 'farewell', label: 'White Rose Archway', src: EVENT_MEDIA.farewell },
  { id: 'corporate', label: 'Rooftop Orchid Dinner', src: EVENT_MEDIA.corporate },
] as const;

export function getCategoryImage(category: EventCategory): string {
  switch (category) {
    case 'Wedding':
      return EVENT_MEDIA.wedding;
    case 'College Fest':
      return EVENT_MEDIA.collegeFest;
    case 'Workshop':
    case 'Corporate Event':
    case 'Conference':
      return EVENT_MEDIA.corporate;
    case 'Birthday':
      return EVENT_MEDIA.birthday;
    case 'Farewell Party':
      return EVENT_MEDIA.farewell;
    case 'Cultural Gala':
      return EVENT_MEDIA.heroCoastal;
    case 'Celebration':
    default:
      return EVENT_MEDIA.heroGala;
  }
}
