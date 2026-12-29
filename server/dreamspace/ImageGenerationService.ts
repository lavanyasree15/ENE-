import { GoogleGenAI } from '@google/genai';
import { getCollections } from '../db.ts';
import { formatGeminiError } from './aiErrors.ts';
import type {
  DreamspaceAreaKey,
  DreamspaceConceptDoc,
  DreamspaceEventDoc,
  DreamspaceImageAsset,
} from '../types.ts';
import { createJob, findActiveJob, updateJob } from './jobs.ts';
import { readMediaAsBase64, saveGeneratedBinary, signMediaUrl } from './storage.ts';

export const IMAGE_MODEL = 'gemini-3.1-flash-lite-image';

export const AREA_ORDER: DreamspaceAreaKey[] = [
  'stage',
  'entrance',
  'seating',
  'dining',
  'lighting_overall',
];

const AREA_LABELS: Record<DreamspaceAreaKey, string> = {
  stage: 'Main Stage / Mandap',
  entrance: 'Entrance Welcome',
  seating: 'Guest Seating',
  dining: 'Dining & Buffet',
  lighting_overall: 'Lighting & Overall Ambience',
};

interface CatalogEntry {
  url: string;
  eventTypes?: string[];
  tags: string[];
}

const STAGE_CATALOG: CatalogEntry[] = [
  // Wedding / Engagement stages
  { url: '/src/assets/images/wedding_royal_red_1798438437852.jpg', eventTypes: ['Wedding', 'Engagement'], tags: ['royal', 'red', 'crimson', 'maroon', 'heritage', 'temple', 'marigold', 'brass', 'traditional', 'palace', 'grand', 'kumkum', 'burgundy', 'statement'] },
  { url: '/src/assets/images/wedding_gothic_arch_1798438435046.jpg', eventTypes: ['Wedding', 'Engagement'], tags: ['gothic', 'lavender', 'lilac', 'triple arch', 'black', 'dark', 'dramatic', 'luxury', 'obsidian', 'garden', 'outdoor', 'charcoal', 'gold'] },
  { url: '/src/assets/images/wedding_pastel_chandelier_1798438436143.jpg', eventTypes: ['Wedding', 'Engagement'], tags: ['pastel', 'blush', 'pink', 'chandelier', 'botanical', 'floral', 'tent', 'indoor', 'eucalyptus', 'soft', 'romantic', 'rose'] },
  { url: '/src/assets/images/wedding_minimal_ivory_1798438435685.jpg', eventTypes: ['Wedding', 'Engagement'], tags: ['minimal', 'ivory', 'white', 'cream', 'pampas', 'modern', 'champagne', 'indoor', 'ballroom', 'clean', 'refined'] },
  { url: '/src/assets/images/hero_land_heritage_stage_1798034059537.jpg', eventTypes: ['Wedding', 'Engagement'], tags: ['heritage', 'traditional', 'brass', 'gold', 'royal', 'luxury', 'black', 'amber', 'palace', 'warm'] },
  { url: '/src/assets/images/hero_land_ivory_lotus_1798034062260.jpg', eventTypes: ['Wedding', 'Engagement'], tags: ['ivory', 'lotus', 'white', 'cream', 'minimal', 'modern', 'gold', 'floral', 'elegant'] },
  { url: '/src/assets/images/hero_land_beach_mandap_1798034057637.jpg', eventTypes: ['Wedding', 'Engagement'], tags: ['coastal', 'beach', 'outdoor', 'ocean', 'warm', 'lantern', 'sand', 'driftwood', 'mandap'] },
  { url: '/src/assets/images/hero_land_muggu_mandap_1798034061320.jpg', eventTypes: ['Wedding', 'Engagement'], tags: ['south indian', 'traditional', 'cultural', 'marigold', 'turmeric', 'banana', 'temple', 'morning'] },
  { url: '/src/assets/images/hero_land_ring_reception_1798034061082.jpg', eventTypes: ['Wedding', 'Engagement'], tags: ['engagement', 'ring', 'reception', 'modern', 'gold', 'champagne', 'glam', 'evening'] },
  // Birthday stages
  { url: '/src/assets/images/birthday_white_silver_1798471538500.jpg', eventTypes: ['Birthday'], tags: ['white', 'silver', 'minimal', 'modern', 'pearl', 'clean', 'recessed', 'indoor', 'sleek', 'sage', 'refined'] },
  { url: '/src/assets/images/birthday_boho_gold_1798471536750.jpg', eventTypes: ['Birthday'], tags: ['boho', 'beige', 'neutral', 'gold', 'champagne', 'caramel', 'sand', 'pampas', 'taupe', 'warm', 'linen'] },
  { url: '/src/assets/images/birthday_pastel_rainbow_1798471535199.jpg', eventTypes: ['Birthday'], tags: ['pastel', 'rainbow', 'mint', 'peach', 'pink', 'kids', 'cute', 'scallop', 'colorful', 'colourful', '1st', 'first', 'blush', 'lilac'] },
  { url: '/src/assets/images/birthday_black_gold_1798471539330.jpg', eventTypes: ['Birthday', 'Farewell'], tags: ['black', 'obsidian', 'charcoal', 'dark', 'luxury', 'glam', 'gold', 'candle', 'statement', 'night', 'gala'] },
  { url: '/src/assets/images/birthday_purple_disco_1798471537805.jpg', eventTypes: ['Birthday', 'Farewell'], tags: ['purple', 'lilac', 'lavender', 'disco', 'neon', 'magenta', 'red', 'pink', 'party', 'sequin', 'vibrant', 'retro'] },
  { url: '/src/assets/images/birthday_garden_dining_1798471539500.jpg', eventTypes: ['Birthday'], tags: ['garden', 'outdoor', 'bright', 'yellow', 'teal', 'coral', 'colorful', 'colourful', 'botanical', 'day'] },
  // College Fest / Cultural / Other stages
  { url: '/src/assets/images/fest_concert_stage_1798437781942.jpg', eventTypes: ['College Fest', 'Other'], tags: ['concert', 'truss', 'neon', 'cyan', 'magenta', 'headliner', 'dj', 'band', 'arena', 'campus', 'mainstage', 'spotlight', 'night'] },
  { url: '/src/assets/images/fest_bazaar_courtyard_1798437783546.jpg', eventTypes: ['College Fest', 'Other'], tags: ['bazaar', 'lantern', 'coastal', 'warm', 'outdoor', 'sunset', 'craft', 'market', 'bunting', 'boho', 'street'] },
  { url: '/src/assets/images/fest_cultural_lighting_1798437783667.jpg', eventTypes: ['College Fest', 'Other', 'Farewell'], tags: ['cultural', 'traditional', 'fairy', 'twilight', 'wooden', 'dance', 'garba', 'warm', 'lantern', 'edison', 'courtyard', 'outdoor'] },
  // Corporate / Conference / Farewell stages
  { url: '/src/assets/images/white_college_fest_gala_1798031856775.jpg', eventTypes: ['Corporate Event', 'Conference', 'Farewell', 'College Fest', 'Other'], tags: ['gala', 'modern', 'stage', 'navy', 'gold', 'awards', 'evening', 'executive', 'luxury', 'indoor'] },
  { url: '/src/assets/images/white_farewell_soiree_1798031855519.jpg', eventTypes: ['Farewell', 'Corporate Event', 'Conference', 'Other'], tags: ['courtyard', 'coastal', 'lantern', 'warm', 'ivory', 'white', 'string light', 'arch', 'romantic', 'vintage'] },
  { url: '/src/assets/images/white_rooftop_soiree_1798031857211.jpg', eventTypes: ['Corporate Event', 'Conference', 'Farewell', 'Birthday', 'Other'], tags: ['rooftop', 'skyline', 'modern', 'minimal', 'glass', 'pendant', 'amber', 'executive', 'night', 'urban'] },
];

const ENTRANCE_CATALOG: CatalogEntry[] = [
  { url: '/src/assets/images/entrance_royal_velvet_1798471863841.jpg', eventTypes: ['Wedding', 'Engagement', 'Farewell'], tags: ['royal', 'velvet', 'crimson', 'maroon', 'burgundy', 'black', 'luxury', 'gold', 'brass', 'lantern', 'moroccan', 'grand', 'palace', 'statement', 'traditional', 'obsidian'] },
  { url: '/src/assets/images/entrance_wisteria_tunnel_1798471865277.jpg', eventTypes: ['Wedding', 'Engagement', 'Farewell', 'Birthday'], tags: ['wisteria', 'tunnel', 'gold', 'champagne', 'fairy', 'edison', 'romantic', 'floral', 'chandelier', 'luxury', 'red carpet', 'warm', 'lantern'] },
  { url: '/src/assets/images/entrance_south_indian_1798471863673.jpg', eventTypes: ['Wedding', 'Engagement', 'Other'], tags: ['south indian', 'traditional', 'cultural', 'jasmine', 'toran', 'mango', 'palm', 'coconut', 'temple', 'marigold', 'turmeric', 'heritage', 'housewarming', 'brass'] },
  { url: '/src/assets/images/entrance_boho_pampas_1798471864392.jpg', eventTypes: ['Wedding', 'Engagement', 'Birthday', 'Other'], tags: ['boho', 'pampas', 'ivory', 'beige', 'sand', 'neutral', 'coastal', 'terracotta', 'linen', 'rustic', 'warm', 'botanical', 'garden', 'pastel'] },
  { url: '/src/assets/images/entrance_white_modern_1798471867381.jpg', eventTypes: ['Corporate Event', 'Conference', 'Birthday', 'Wedding', 'Farewell'], tags: ['modern', 'minimal', 'white', 'clean', 'vip', 'corporate', 'conference', 'sleek', 'sage', 'contemporary', 'executive', 'monochrome'] },
  { url: '/src/assets/images/entrance_fest_creative_1798471865787.jpg', eventTypes: ['College Fest', 'Birthday', 'Other'], tags: ['fest', 'college', 'campus', 'creative', 'colorful', 'colourful', 'balloon', 'pastel', 'rainbow', 'peach', 'teal', 'turquoise', 'orange', 'kids', 'party', 'neon', 'vibrant'] },
  { url: '/src/assets/images/fest_ribbon_entrance_1798437781771.jpg', eventTypes: ['College Fest', 'Other', 'Birthday'], tags: ['ribbon', 'streamer', 'avenue', 'outdoor', 'campus', 'fest', 'colorful', 'walkway', 'day', 'bazaar'] },
];

const SEATING_CATALOG: CatalogEntry[] = [
  { url: '/src/assets/images/white_hero_wedding_courtyard_1798031854642.jpg', eventTypes: ['Wedding', 'Engagement', 'Other'], tags: ['royal', 'heritage', 'palace', 'courtyard', 'luxury', 'gold', 'lantern', 'fairy', 'twilight', 'traditional', 'evening', 'water', 'grand', 'warm'] },
  { url: '/src/assets/images/white_hero_garden_gala_1798031854088.jpg', eventTypes: ['Wedding', 'Engagement', 'Corporate Event', 'Conference', 'Farewell'], tags: ['garden', 'outdoor', 'botanical', 'conservatory', 'floral', 'ivory', 'white', 'minimal', 'chandelier', 'luxury', 'black', 'gold', 'champagne', 'gala'] },
  { url: '/src/assets/images/wedding_minimal_ivory_1798438435685.jpg', eventTypes: ['Wedding', 'Engagement', 'Corporate Event'], tags: ['minimal', 'ivory', 'white', 'modern', 'indoor', 'ballroom', 'champagne', 'gold', 'clean', 'rows', 'chairs'] },
  { url: '/src/assets/images/wedding_pastel_chandelier_1798438436143.jpg', eventTypes: ['Wedding', 'Engagement', 'Birthday'], tags: ['pastel', 'blush', 'pink', 'chandelier', 'tent', 'soft', 'romantic', 'floral', 'indoor', 'round table'] },
  { url: '/src/assets/images/white_rooftop_soiree_1798031857211.jpg', eventTypes: ['Corporate Event', 'Conference', 'Farewell', 'Birthday', 'Other'], tags: ['modern', 'minimal', 'rooftop', 'skyline', 'black', 'gold', 'luxury', 'urban', 'night', 'glass', 'pendant', 'coastal', 'amber', 'executive'] },
  { url: '/src/assets/images/white_farewell_soiree_1798031855519.jpg', eventTypes: ['Farewell', 'Wedding', 'Birthday', 'Other'], tags: ['coastal', 'courtyard', 'warm', 'lantern', 'ivory', 'linen', 'vintage', 'retro', 'romantic', 'string light', 'boho', 'outdoor'] },
  { url: '/src/assets/images/fest_canopy_seating_1798437782065.jpg', eventTypes: ['College Fest', 'Other', 'Birthday'], tags: ['fest', 'college', 'campus', 'canopy', 'rainbow', 'colorful', 'colourful', 'outdoor', 'umbrella', 'casual', 'lounge', 'day', 'bazaar'] },
  { url: '/src/assets/images/birthday_white_silver_1798471538500.jpg', eventTypes: ['Birthday'], tags: ['white', 'silver', 'minimal', 'modern', 'lounge', 'clean', 'balloon', 'indoor'] },
  { url: '/src/assets/images/birthday_boho_gold_1798471536750.jpg', eventTypes: ['Birthday'], tags: ['boho', 'beige', 'gold', 'warm', 'neutral', 'coastal', 'linen', 'lounge'] },
  { url: '/src/assets/images/hero_land_birthday_table_1798034060888.jpg', eventTypes: ['Birthday', 'Farewell'], tags: ['birthday', 'warm', 'table', 'intimate', 'pastel', 'candle', 'garden', 'soft'] },
  { url: '/src/assets/images/white_hero_waterfront_dinner_1798031856837.jpg', eventTypes: ['Wedding', 'Engagement', 'Farewell', 'Corporate Event', 'Other'], tags: ['coastal', 'waterfront', 'ocean', 'navy', 'warm', 'lantern', 'outdoor', 'twilight', 'sand', 'driftwood', 'luxury'] },
];

const DINING_CATALOG: CatalogEntry[] = [
  { url: '/src/assets/images/dining_sunset_floral_arch_1798473443070.jpg', eventTypes: ['Wedding', 'Engagement', 'Birthday', 'Farewell'], tags: ['sunset', 'garden', 'outdoor', 'floral', 'glass', 'gold', 'warm', 'romantic', 'botanical', 'coral', 'rose', 'lawn', 'ivory'] },
  { url: '/src/assets/images/dining_rustic_barn_1798473446483.jpg', eventTypes: ['Wedding', 'Engagement', 'Farewell', 'Other'], tags: ['rustic', 'vintage', 'retro', 'barn', 'timber', 'fairy', 'string light', 'coastal', 'warm', 'lantern', 'indoor', 'lace', 'boho', 'sage'] },
  { url: '/src/assets/images/dining_tropical_courtyard_1798473445469.jpg', eventTypes: ['College Fest', 'Wedding', 'Other', 'Birthday'], tags: ['tropical', 'courtyard', 'pool', 'coastal', 'fern', 'orange', 'amber', 'warm', 'lantern', 'boho', 'cultural', 'haldi', 'mehendi', 'outdoor', 'marigold'] },
  { url: '/src/assets/images/dining_purple_ballroom_1798473446247.jpg', eventTypes: ['Wedding', 'Engagement', 'Birthday', 'Farewell', 'College Fest'], tags: ['purple', 'violet', 'magenta', 'ballroom', 'gala', 'luxury', 'black', 'obsidian', 'dark', 'gold', 'disco', 'neon', 'royal', 'glam', 'sangeet', 'night', 'statement'] },
  { url: '/src/assets/images/dining_modern_yellow_1798473447653.jpg', eventTypes: ['Corporate Event', 'Conference', 'Birthday', 'Other'], tags: ['modern', 'minimal', 'white', 'yellow', 'clean', 'corporate', 'conference', 'marigold', 'gallery', 'bright', 'contemporary', 'executive'] },
  { url: '/src/assets/images/dining_farmhouse_peach_1798473448474.jpg', eventTypes: ['Birthday', 'Other'], tags: ['peach', 'pastel', 'balloon', 'paper lantern', 'farmhouse', 'backyard', 'kids', 'party', 'cute', 'colorful', 'colourful', 'warm', 'dessert'] },
  { url: '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg', eventTypes: ['Wedding', 'Engagement', 'Farewell'], tags: ['luxury', 'black', 'gold', 'candle', 'lantern', 'champagne', 'outdoor', 'evening', 'royal', 'banquet', 'warm'] },
  { url: '/src/assets/images/white_hero_waterfront_dinner_1798031856837.jpg', eventTypes: ['Wedding', 'Corporate Event', 'Farewell', 'Other'], tags: ['coastal', 'waterfront', 'ocean', 'navy', 'warm', 'lantern', 'twilight', 'driftwood', 'outdoor'] },
];

const LIGHTING_CATALOG: CatalogEntry[] = [
  { url: '/src/assets/images/lighting_fairy_box_1798473749233.jpg', tags: ['fairy', 'curtain', 'canopy', 'box', 'pergola', 'candle', 'starlight', 'twilight', 'romantic', 'warm', 'golden', 'outdoor', 'dining', 'soft', 'cozy'] },
  { url: '/src/assets/images/lighting_led_triangles_1798473749850.jpg', tags: ['triangle', 'geometric', 'led', 'recessed', 'architectural', 'modern', 'minimal', 'clean', 'corporate', 'conference', 'red carpet', 'walkway', 'key light', 'crisp', 'sleek'] },
  { url: '/src/assets/images/lighting_edison_globes_1798473750447.jpg', tags: ['edison', 'globe', 'pendant', 'glass', 'vintage', 'retro', 'amber', 'filament', 'lantern', 'brass', 'coastal', 'warm', 'bulb', 'chandelier', 'industrial'] },
  { url: '/src/assets/images/lighting_stage_uplights_1798473751686.jpg', tags: ['uplight', 'shimmer', 'magenta', 'purple', 'violet', 'pink', 'stage', 'lattice', 'paper lantern', 'sangeet', 'bistro', 'disco', 'concert', 'dramatic', 'pin-spot', 'beam', 'party'] },
  { url: '/src/assets/images/lighting_gold_tunnel_1798473750739.jpg', tags: ['gold', 'champagne', 'luxury', 'black', 'royal', 'grand', 'palace', 'tunnel', 'arch', 'midnight', 'shimmer', 'warm', 'statement', 'wedding', 'glam'] },
  { url: '/src/assets/images/lighting_cyan_tunnel_1798473750378.jpg', tags: ['cyan', 'turquoise', 'aqua', 'blue', 'neon', 'futuristic', 'tech', 'college', 'fest', 'campus', 'glow', 'tunnel', 'led strip', 'electric'] },
];

const AREA_CATALOGS: Record<DreamspaceAreaKey, CatalogEntry[]> = {
  stage: STAGE_CATALOG,
  entrance: ENTRANCE_CATALOG,
  seating: SEATING_CATALOG,
  dining: DINING_CATALOG,
  lighting_overall: LIGHTING_CATALOG,
};

function isFestContext(eventType: string, eventName = ''): boolean {
  return (
    eventType === 'College Fest' ||
    /\b(fest|college|campus|freshers|annual day|cultural)\b/i.test(`${eventType} ${eventName}`)
  );
}

function normalizeEventTypeForScoring(eventType: string, eventName: string): string {
  if (isFestContext(eventType, eventName)) return 'College Fest';
  if (/\b(birthday|bday|milestone|1st|kids party)\b/i.test(`${eventType} ${eventName}`)) return 'Birthday';
  if (/wedding|marriage|reception|engagement|mandap/i.test(`${eventType} ${eventName}`)) return 'Wedding';
  return eventType || 'Other';
}

interface WeightedTerm {
  text: string;
  weight: number;
}

function countTagScore(entry: CatalogEntry, terms: WeightedTerm[]): number {
  let score = 0;
  for (const term of terms) {
    const raw = term.text.trim().toLowerCase();
    if (!raw) continue;
    for (const tag of entry.tags) {
      if (tag.includes(' ')) {
        if (raw.includes(tag)) score += term.weight * 1.4;
      } else {
        const re = new RegExp(`\\b${tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
        if (re.test(raw)) score += term.weight;
      }
    }
  }
  return score;
}

function buildAreaTerms(
  event: Pick<DreamspaceEventDoc, 'eventType' | 'eventName' | 'indoorOutdoor' | 'venueType' | 'preferences'>,
  area: DreamspaceAreaKey,
  conceptName = ''
): WeightedTerm[] {
  const p = event.preferences;
  const venue = `${event.indoorOutdoor || ''} ${event.venueType || ''}`;
  switch (area) {
    case 'lighting_overall':
      return [
        { text: p.lightingStyle || '', weight: 6 },
        { text: p.theme || '', weight: 3 },
        { text: p.colors || '', weight: 2 },
        { text: venue, weight: 1 },
        { text: conceptName, weight: 0.5 },
      ];
    case 'entrance':
      return [
        { text: p.theme || '', weight: 5 },
        { text: p.floralPreferences || '', weight: 3 },
        { text: p.colors || '', weight: 3 },
        { text: p.styleDirection || '', weight: 2 },
        { text: venue, weight: 1 },
        { text: conceptName, weight: 0.5 },
      ];
    case 'seating':
      return [
        { text: p.theme || '', weight: 5 },
        { text: p.colors || '', weight: 3 },
        { text: venue, weight: 2.5 },
        { text: p.styleDirection || '', weight: 1.5 },
        { text: conceptName, weight: 0.5 },
      ];
    case 'dining':
      return [
        { text: p.theme || '', weight: 5 },
        { text: p.colors || '', weight: 3 },
        { text: venue, weight: 2 },
        { text: p.styleDirection || '', weight: 1.5 },
        { text: conceptName, weight: 0.5 },
      ];
    case 'stage':
    default:
      return [
        { text: p.stageBackdrop || '', weight: 4.5 },
        { text: p.theme || '', weight: 5 },
        { text: p.colors || '', weight: 3.5 },
        { text: p.floralPreferences || '', weight: 2 },
        { text: p.styleDirection || '', weight: 1.5 },
        { text: venue, weight: 1 },
        { text: conceptName, weight: 0.5 },
      ];
  }
}

export function resolveAreaDemoImage(params: {
  eventType: string;
  eventName?: string;
  area: DreamspaceAreaKey;
  orderIndex: number;
  terms: WeightedTerm[];
  usedInConcept?: Set<string>;
  usedAcrossConcepts?: Set<string>;
  exactMatch?: boolean;
}): string {
  const {
    eventType,
    eventName = '',
    area,
    orderIndex,
    terms,
    usedInConcept,
    usedAcrossConcepts,
    exactMatch = false,
  } = params;
  const catalog = AREA_CATALOGS[area];
  const normalizedType = normalizeEventTypeForScoring(eventType, eventName);

  const ranked = catalog
    .map((entry, idx) => {
      const eventBonus =
        area === 'lighting_overall'
          ? 0
          : !entry.eventTypes
          ? 1
          : entry.eventTypes.includes(normalizedType) || entry.eventTypes.includes(eventType)
          ? 12
          : -6;
      const tagScore = countTagScore(entry, terms);
      // Small deterministic tie-breaker per concept slot so unrelated ties rotate nicely
      const tie = ((idx + orderIndex * 2) % catalog.length) * 0.01;
      return { url: entry.url, score: eventBonus + tagScore + tie, rawTagScore: tagScore };
    })
    .sort((a, b) => b.score - a.score);

  if (exactMatch) {
    return ranked[0]?.url || catalog[0].url;
  }

  // Deduplicate URLs preserving best relevance order
  const uniqueRanked = Array.from(new Set(ranked.map((r) => r.url)));

  // Pick a distinct image for Concept 0, 1, 2 within the top relevant matches
  const startIdx = Math.max(0, orderIndex) % uniqueRanked.length;
  const rotated = [...uniqueRanked.slice(startIdx), ...uniqueRanked.slice(0, startIdx)];

  if (usedInConcept || usedAcrossConcepts) {
    const unusedBoth = rotated.find(
      (u) => !usedInConcept?.has(u) && !usedAcrossConcepts?.has(u)
    );
    if (unusedBoth) return unusedBoth;
    const unusedInConcept = rotated.find((u) => !usedInConcept?.has(u));
    if (unusedInConcept) return unusedInConcept;
  }
  return rotated[0] || catalog[0].url;
}

export function getDemoImagePath(
  eventType: string,
  area: DreamspaceAreaKey,
  orderIndex: number,
  eventName = '',
  promptHint = '',
  exactMatch = false
): string {
  const terms: WeightedTerm[] = promptHint
    ? [{ text: promptHint, weight: 5 }]
    : [];
  return resolveAreaDemoImage({
    eventType,
    eventName,
    area,
    orderIndex,
    terms,
    exactMatch,
  });
}

export function buildInitialPreviewImages(
  event: DreamspaceEventDoc,
  orderIndex: number,
  conceptName = '',
  _themeDescription = '',
  usedByArea?: Record<DreamspaceAreaKey, Set<string>>
): Record<DreamspaceAreaKey, DreamspaceImageAsset> {
  const now = new Date().toISOString();
  const hasHf = Boolean(process.env.HF_TOKEN?.trim());
  const usedInConcept = new Set<string>();

  const make = (area: DreamspaceAreaKey): DreamspaceImageAsset => {
    const usedAcrossConcepts = usedByArea?.[area];
    const url = resolveAreaDemoImage({
      eventType: event.eventType,
      eventName: event.eventName,
      area,
      orderIndex,
      terms: buildAreaTerms(event, area, conceptName),
      usedInConcept,
      usedAcrossConcepts,
    });
    usedInConcept.add(url);
    usedAcrossConcepts?.add(url);
    return {
      area,
      label: AREA_LABELS[area],
      status: 'ready',
      mode: 'demo',
      url,
      referenceUsed: false,
      labelText: hasHf
        ? 'Curated Preview — Click "Generate 5 Visuals" for custom AI render'
        : 'Curated Preview — Matched to your event & theme',
      updatedAt: now,
    };
  };

  return {
    stage: make('stage'),
    entrance: make('entrance'),
    seating: make('seating'),
    dining: make('dining'),
    lighting_overall: make('lighting_overall'),
  };
}

export const HF_DEFAULT_IMAGE_MODEL = 'black-forest-labs/FLUX.1-schnell';

export function getActiveImageModelLabel(): string {
  if (process.env.HF_TOKEN?.trim()) {
    return process.env.HF_IMAGE_MODEL?.trim() || HF_DEFAULT_IMAGE_MODEL;
  }
  return IMAGE_MODEL;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const HF_FALLBACK_IMAGE_MODEL = 'stabilityai/stable-diffusion-xl-base-1.0';

function formatHfError(status: number, bodyText: string): string {
  if (status === 401 || status === 403) {
    return 'HF_TOKEN was rejected by Hugging Face. Create a token with "Make calls to Inference Providers" permission and update HF_TOKEN in Settings > Secrets.';
  }
  if (status === 402 || status === 429) {
    return 'Hugging Face free inference credit/rate limit reached. Please retry shortly.';
  }
  if (status === 404) {
    return 'Hugging Face model endpoint unavailable right now. Please try again shortly.';
  }
  try {
    const parsed = JSON.parse(bodyText) as { error?: string };
    if (parsed?.error) return `Hugging Face error: ${String(parsed.error).slice(0, 140)}`;
  } catch {
    // Plain text fallback
  }
  return `Hugging Face image error (HTTP ${status}).`;
}

async function callHuggingFaceModel(
  model: string,
  token: string,
  prompt: string,
  includeParams: boolean,
  attempt = 0
): Promise<{ buffer: Buffer; mimeType: string; model: string }> {
  const encodedModel = model.split('/').map(encodeURIComponent).join('/');
  const endpoint = `https://router.huggingface.co/hf-inference/models/${encodedModel}`;
  const isSchnell = model.toLowerCase().includes('schnell');

  const payload = includeParams
    ? {
        inputs: prompt,
        parameters: isSchnell ? { num_inference_steps: 4 } : { guidance_scale: 7 },
      }
    : { inputs: prompt };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'image/*',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60000),
  });

  // Some routed backends reject extra parameters — retry once with bare { inputs }
  if ((response.status === 400 || response.status === 422) && includeParams) {
    return callHuggingFaceModel(model, token, prompt, false, attempt);
  }

  // Handle model cold starts once
  if (response.status === 503 && attempt < 1) {
    const text = await response.text().catch(() => '');
    let waitMs = 6000;
    try {
      const parsed = JSON.parse(text) as { estimated_time?: number };
      if (parsed?.estimated_time && Number.isFinite(parsed.estimated_time)) {
        waitMs = Math.min(12000, Math.max(3000, Math.round(parsed.estimated_time * 1000)));
      }
    } catch {
      // default wait
    }
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    return callHuggingFaceModel(model, token, prompt, includeParams, attempt + 1);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    const err = Object.assign(new Error(formatHfError(response.status, text)), {
      status: response.status,
    });
    throw err;
  }

  const contentType = response.headers.get('content-type') || 'image/png';
  if (!contentType.startsWith('image/')) {
    const text = await response.text().catch(() => '');
    throw new Error(formatHfError(502, text || 'Model did not return an image.'));
  }

  const arrayBuf = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuf);
  if (buffer.length < 512) {
    throw new Error('Hugging Face returned an empty image payload.');
  }
  return { buffer, mimeType: contentType.split(';')[0].trim() || 'image/png', model };
}

async function generateWithHuggingFace(
  prompt: string
): Promise<{ buffer: Buffer; mimeType: string; model: string }> {
  const token = process.env.HF_TOKEN?.trim();
  if (!token) {
    throw new Error('HF_TOKEN is not configured in Settings > Secrets.');
  }
  const primaryModel = process.env.HF_IMAGE_MODEL?.trim() || HF_DEFAULT_IMAGE_MODEL;
  try {
    return await callHuggingFaceModel(primaryModel, token, prompt, true);
  } catch (err) {
    const status =
      typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: unknown }).status)
        : 0;
    // Try secondary open-weight model if primary endpoint is unavailable
    if (
      primaryModel !== HF_FALLBACK_IMAGE_MODEL &&
      (status === 404 || status === 500 || status === 502 || status === 504)
    ) {
      return await callHuggingFaceModel(HF_FALLBACK_IMAGE_MODEL, token, prompt, false);
    }
    throw err;
  }
}

export async function generateSingleAreaImage(
  ai: GoogleGenAI | null,
  event: DreamspaceEventDoc,
  concept: DreamspaceConceptDoc,
  area: DreamspaceAreaKey,
  overridePrompt?: string,
  editInstruction?: string
): Promise<DreamspaceImageAsset> {
  const now = new Date().toISOString();
  const prompt = overridePrompt || concept.imageGenerationPrompts[area];
  const hasHf = Boolean(process.env.HF_TOKEN?.trim());
  let lastProviderError: string | undefined;

  // 1) Prefer Hugging Face FLUX.1-schnell when HF_TOKEN is configured
  if (hasHf) {
    try {
      const hfResult = await generateWithHuggingFace(prompt);
      const saved = saveGeneratedBinary(
        event.id,
        hfResult.buffer,
        hfResult.mimeType,
        `${concept.conceptId}_${area}`
      );
      return {
        area,
        label: AREA_LABELS[area],
        status: 'ready',
        mode: 'live',
        filename: saved.filename,
        url: signMediaUrl(event.id, saved.filename, event.ownerId),
        promptUsed: prompt,
        referenceUsed: false,
        labelText: `AI Visualization · Hugging Face (${hfResult.model.split('/').pop()})`,
        updatedAt: now,
      };
    } catch (err) {
      lastProviderError = err instanceof Error ? err.message : 'Hugging Face generation failed.';
    }
  }

  // 2) Fallback to Gemini image generation if configured
  if (ai) {
    try {
      // Load up to 2 uploaded venue reference images to preserve real architecture
      const refParts: Array<{ type: 'image'; data: string; mime_type: string }> = [];
      for (const vImg of event.venueImages.slice(0, 2)) {
        const loaded = readMediaAsBase64(event.id, vImg.filename);
        if (loaded) {
          refParts.push({ type: 'image', data: loaded.base64, mime_type: loaded.mimeType });
        }
      }

      const input =
        refParts.length > 0
          ? [
              ...refParts,
              {
                type: 'text' as const,
                text: `${prompt} Keep the exact physical room, walls, pillars, ceiling height, windows, and flooring from the reference venue photos intact — only add the planned event decorations seamlessly.`,
              },
            ]
          : prompt;

      const interaction = await ai.interactions.create({
        model: IMAGE_MODEL,
        input,
        response_format: { type: 'image', aspect_ratio: '16:9' },
        store: false,
      });

      const out = interaction.output_image;
      if (!out?.data) {
        throw new Error('Image model returned no image data.');
      }
      const buffer = Buffer.from(out.data, 'base64');
      const saved = saveGeneratedBinary(
        event.id,
        buffer,
        out.mime_type || 'image/png',
        `${concept.conceptId}_${area}`
      );

      return {
        area,
        label: AREA_LABELS[area],
        status: 'ready',
        mode: 'live',
        filename: saved.filename,
        url: signMediaUrl(event.id, saved.filename, event.ownerId),
        promptUsed: prompt,
        referenceUsed: refParts.length > 0,
        labelText: refParts.length > 0
          ? 'AI Visualization (venue photo preserved)'
          : 'AI Visualization (generated concept)',
        updatedAt: now,
      };
    } catch (err) {
      lastProviderError = lastProviderError || formatGeminiError(err, 'Image generation failed.');
    }
  }

  // 3) Honest Demo Preview fallback when neither Hugging Face nor Gemini succeeds
  const isCustomEdit = Boolean(editInstruction?.trim() || overridePrompt);
  const usedInConcept = new Set<string>(
    isCustomEdit
      ? []
      : AREA_ORDER.filter((k) => k !== area)
          .map((k) => concept.images[k]?.url)
          .filter((u): u is string => Boolean(u))
  );
  const demoUrl = isCustomEdit
    ? resolveAreaDemoImage({
        eventType: event.eventType,
        eventName: event.eventName,
        area,
        orderIndex: concept.orderIndex,
        terms: [
          { text: editInstruction || overridePrompt || '', weight: 10 },
          ...buildAreaTerms(event, area, concept.conceptName).map((t) => ({ ...t, weight: t.weight * 0.25 })),
        ],
        exactMatch: true,
      })
    : resolveAreaDemoImage({
        eventType: event.eventType,
        eventName: event.eventName,
        area,
        orderIndex: concept.orderIndex,
        terms: buildAreaTerms(event, area, concept.conceptName),
        usedInConcept,
      });

  return {
    area,
    label: AREA_LABELS[area],
    status: 'ready',
    mode: 'demo',
    url: demoUrl,
    ...(isCustomEdit ? { promptUsed: editInstruction || overridePrompt } : {}),
    referenceUsed: false,
    labelText: isCustomEdit
      ? 'Curated Preview — Custom area edit matched'
      : hasHf
      ? 'Curated Preview — Hugging Face image generation unavailable'
      : 'Curated Preview — Matched to your event & theme',
    error: lastProviderError,
    updatedAt: now,
  };
}

export async function startConceptImagesJob(conceptId: string, userId: string, role: string) {
  const { dreamspaceConcepts, dreamspaceEvents } = await getCollections();
  const concept = await dreamspaceConcepts.findOne({ conceptId }, { projection: { _id: 0 } });
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const event = await dreamspaceEvents.findOne({ id: concept.dreamspaceEventId }, { projection: { _id: 0 } });
  if (!event) {
    throw new Error('Parent DreamSpace event not found.');
  }

  const existing = await findActiveJob('concept_images', event.id, concept.conceptId);
  if (existing) return existing;

  const job = await createJob({
    ownerId: concept.ownerId,
    dreamspaceEventId: event.id,
    conceptId: concept.conceptId,
    type: 'concept_images',
    stageMessage: 'Preparing 5 area visualization prompts...',
  });

  // Run asynchronously so HTTP request returns immediately
  void (async () => {
    try {
      const hasHf = Boolean(process.env.HF_TOKEN?.trim());
      const ai = getAiClient();
      const activeModel = getActiveImageModelLabel();

      await updateJob(job.id, {
        status: 'running',
        progressPct: 10,
        stageMessage: hasHf
          ? `Generating 5 custom decor visuals via Hugging Face (${activeModel})...`
          : ai
          ? `Generating 5 consistent visualizations via ${IMAGE_MODEL}...`
          : 'Preparing labelled demo preview images (HF_TOKEN not configured)...',
      });

      let liveCount = 0;
      let demoCount = 0;
      let lastError: string | undefined;

      for (let i = 0; i < AREA_ORDER.length; i++) {
        const area = AREA_ORDER[i];
        await updateJob(job.id, {
          progressPct: 12 + Math.round((i / AREA_ORDER.length) * 80),
          stageMessage: hasHf
            ? `Generating ${AREA_LABELS[area]} with Hugging Face (${i + 1}/5)...`
            : `Rendering ${AREA_LABELS[area]} (${i + 1}/5)...`,
        });

        const cols = await getCollections();
        const liveConcept = await cols.dreamspaceConcepts.findOne({ conceptId }, { projection: { _id: 0 } });
        const liveEvent = await cols.dreamspaceEvents.findOne({ id: event.id }, { projection: { _id: 0 } });
        if (!liveConcept || !liveEvent) break;

        const asset = await generateSingleAreaImage(ai, liveEvent, liveConcept, area);
        const now = new Date().toISOString();
        await cols.dreamspaceConcepts.updateOne(
          { conceptId },
          { $set: { [`images.${area}`]: asset, updatedAt: now } }
        );

        if (asset.mode === 'live') liveCount++;
        else demoCount++;
        if (asset.error) lastError = asset.error;
      }

      const mode: 'live' | 'demo' = liveCount > 0 ? 'live' : 'demo';
      await updateJob(job.id, {
        status: 'completed',
        progressPct: 100,
        mode,
        stageMessage:
          liveCount === AREA_ORDER.length
            ? hasHf
              ? 'All 5 custom decor images generated via Hugging Face.'
              : 'All 5 AI visualizations generated.'
            : liveCount > 0
            ? `${liveCount} live AI images generated, ${demoCount} in demo preview.`
            : hasHf
            ? 'Could not generate images from Hugging Face. Showing demo previews.'
            : 'Loaded 5 demo previews. Add HF_TOKEN in Settings > Secrets for live Hugging Face images.',
        error: lastError,
      });
    } catch (err) {
      await updateJob(job.id, {
        status: 'failed',
        progressPct: 100,
        stageMessage: 'Image generation job failed.',
        error: err instanceof Error ? err.message : 'Unexpected job error',
      }).catch(() => {});
    }
  })();

  return job;
}

function buildEditedAreaPrompt(
  event: DreamspaceEventDoc,
  concept: DreamspaceConceptDoc,
  area: DreamspaceAreaKey,
  instruction: string
): string {
  const areaFocus: Record<DreamspaceAreaKey, string> = {
    stage: 'main event stage and focal backdrop',
    entrance: 'welcome entrance arch and arrival pathway',
    seating: 'guest seating rows and aisle styling looking toward the stage',
    dining: 'decorated dining tables, centrepieces, and buffet counters',
    lighting_overall: 'wide evening venue lighting, canopy strings, and overall ambience',
  };
  const paletteNames = concept.colorPalette
    .slice(0, 4)
    .map((c) => c.name)
    .join(', ');
  const venueLabel = `${event.indoorOutdoor.toLowerCase()} ${event.venueType.toLowerCase()}`;
  const cleanInstruction = instruction.trim().replace(/\s+/g, ' ').slice(0, 220);

  return [
    `Photorealistic event decoration photograph of the ${areaFocus[area]}.`,
    `Key requested design change: ${cleanInstruction}.`,
    `Event: ${event.eventType} (${concept.styleTier} style) inside a ${venueLabel} in ${event.location}.`,
    paletteNames ? `Coordinated colour palette: ${paletteNames}.` : '',
    `Warm realistic architectural lighting, editorial photography, crisp textures, wide 16:9 composition, no text overlays, no watermarks.`,
  ]
    .filter(Boolean)
    .join(' ');
}

export async function regenerateAreaImage(
  conceptId: string,
  area: DreamspaceAreaKey,
  instruction: string,
  userId: string,
  role: string
): Promise<DreamspaceImageAsset> {
  const { dreamspaceConcepts, dreamspaceEvents } = await getCollections();
  const concept = await dreamspaceConcepts.findOne({ conceptId }, { projection: { _id: 0 } });
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const event = await dreamspaceEvents.findOne({ id: concept.dreamspaceEventId }, { projection: { _id: 0 } });
  if (!event) {
    throw new Error('Parent DreamSpace event not found.');
  }

  const ai = getAiClient();
  const updatedPrompt = buildEditedAreaPrompt(event, concept, area, instruction);

  // Also pass existing area image if live for true localized edit consistency
  const existingAsset = concept.images[area];
  if (ai && existingAsset?.mode === 'live' && existingAsset.filename) {
    const loadedExisting = readMediaAsBase64(event.id, existingAsset.filename);
    if (loadedExisting) {
      try {
        const interaction = await ai.interactions.create({
          model: IMAGE_MODEL,
          input: [
            { type: 'image', data: loadedExisting.base64, mime_type: loadedExisting.mimeType },
            {
              type: 'text',
              text: `Edit only the requested element in this event decoration photo: "${instruction}". Preserve the exact venue structure, camera angle, and unrelated areas.`,
            },
          ],
          response_format: { type: 'image', aspect_ratio: '16:9' },
          store: false,
        });
        const out = interaction.output_image;
        if (out?.data) {
          const saved = saveGeneratedBinary(
            event.id,
            Buffer.from(out.data, 'base64'),
            out.mime_type || 'image/png',
            `${concept.conceptId}_${area}_edit`
          );
          const editedAsset: DreamspaceImageAsset = {
            area,
            label: AREA_LABELS[area],
            status: 'ready',
            mode: 'live',
            filename: saved.filename,
            url: signMediaUrl(event.id, saved.filename, event.ownerId),
            promptUsed: updatedPrompt,
            referenceUsed: true,
            labelText: 'AI Edited Visualization (localized edit)',
            updatedAt: new Date().toISOString(),
          };
          concept.imageGenerationPrompts[area] = updatedPrompt;
          concept.images[area] = editedAsset;
          concept.updatedAt = new Date().toISOString();
          await dreamspaceConcepts.updateOne(
            { conceptId },
            {
              $set: {
                [`imageGenerationPrompts.${area}`]: updatedPrompt,
                [`images.${area}`]: editedAsset,
                updatedAt: concept.updatedAt,
              },
            }
          );
          return editedAsset;
        }
      } catch {
        // Fall through to standard regeneration below
      }
    }
  }

  const asset = await generateSingleAreaImage(ai, event, concept, area, updatedPrompt, instruction);
  concept.imageGenerationPrompts[area] = updatedPrompt;
  concept.images[area] = asset;
  concept.updatedAt = new Date().toISOString();
  await dreamspaceConcepts.updateOne(
    { conceptId },
    {
      $set: {
        [`imageGenerationPrompts.${area}`]: updatedPrompt,
        [`images.${area}`]: asset,
        updatedAt: concept.updatedAt,
      },
    }
  );
  return asset;
}
