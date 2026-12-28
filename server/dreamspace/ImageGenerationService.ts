import { GoogleGenAI } from '@google/genai';
import { getDb, saveDb } from '../db.ts';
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

// Local existing ENE-Repeat assets strictly for clearly-labelled DEMO PREVIEW fallback
const DEMO_FALLBACK_IMAGES: Record<string, Record<DreamspaceAreaKey, string>> = {
  Wedding: {
    stage: '/src/assets/images/wedding_minimal_ivory_1798438435685.jpg',
    entrance: '/src/assets/images/entrance_royal_velvet_1798471863841.jpg',
    seating: '/src/assets/images/wedding_pastel_chandelier_1798438436143.jpg',
    dining: '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg',
    lighting_overall: '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg',
  },
  Engagement: {
    stage: '/src/assets/images/wedding_gothic_arch_1798438435046.jpg',
    entrance: '/src/assets/images/entrance_wisteria_tunnel_1798471865277.jpg',
    seating: '/src/assets/images/wedding_minimal_ivory_1798438435685.jpg',
    dining: '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg',
    lighting_overall: '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg',
  },
  Birthday: {
    stage: '/src/assets/images/birthday_pastel_rainbow_1798471535199.jpg',
    entrance: '/src/assets/images/entrance_fest_creative_1798471865787.jpg',
    seating: '/src/assets/images/birthday_boho_gold_1798471536750.jpg',
    dining: '/src/assets/images/birthday_garden_dining_1798471539500.jpg',
    lighting_overall: '/src/assets/images/birthday_purple_disco_1798471537805.jpg',
  },
  'College Fest': {
    stage: '/src/assets/images/fest_concert_stage_1798437781942.jpg',
    entrance: '/src/assets/images/entrance_fest_creative_1798471865787.jpg',
    seating: '/src/assets/images/fest_canopy_seating_1798437782065.jpg',
    dining: '/src/assets/images/fest_bazaar_courtyard_1798437783546.jpg',
    lighting_overall: '/src/assets/images/fest_cultural_lighting_1798437783667.jpg',
  },
  Farewell: {
    stage: '/src/assets/images/white_farewell_soiree_1798031855519.jpg',
    entrance: '/src/assets/images/entrance_wisteria_tunnel_1798471865277.jpg',
    seating: '/src/assets/images/white_rooftop_soiree_1798031857211.jpg',
    dining: '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg',
    lighting_overall: '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg',
  },
  'Corporate Event': {
    stage: '/src/assets/images/white_rooftop_soiree_1798031857211.jpg',
    entrance: '/src/assets/images/entrance_white_modern_1798471867381.jpg',
    seating: '/src/assets/images/white_college_fest_gala_1798031856775.jpg',
    dining: '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg',
    lighting_overall: '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg',
  },
  Conference: {
    stage: '/src/assets/images/white_rooftop_soiree_1798031857211.jpg',
    entrance: '/src/assets/images/entrance_white_modern_1798471867381.jpg',
    seating: '/src/assets/images/white_hero_wedding_courtyard_1798031854642.jpg',
    dining: '/src/assets/images/white_hero_waterfront_dinner_1798031856837.jpg',
    lighting_overall: '/src/assets/images/white_rooftop_soiree_1798031857211.jpg',
  },
  Other: {
    stage: '/src/assets/images/fest_cultural_lighting_1798437783667.jpg',
    entrance: '/src/assets/images/entrance_south_indian_1798471863673.jpg',
    seating: '/src/assets/images/fest_canopy_seating_1798437782065.jpg',
    dining: '/src/assets/images/fest_bazaar_courtyard_1798437783546.jpg',
    lighting_overall: '/src/assets/images/fest_concert_stage_1798437781942.jpg',
  },
};

const COLLEGE_FEST_CONCEPT_SETS: Array<Record<DreamspaceAreaKey, string>> = [
  {
    stage: '/src/assets/images/fest_concert_stage_1798437781942.jpg',
    entrance: '/src/assets/images/entrance_fest_creative_1798471865787.jpg',
    seating: '/src/assets/images/fest_canopy_seating_1798437782065.jpg',
    dining: '/src/assets/images/fest_bazaar_courtyard_1798437783546.jpg',
    lighting_overall: '/src/assets/images/fest_concert_stage_1798437781942.jpg',
  },
  {
    stage: '/src/assets/images/fest_bazaar_courtyard_1798437783546.jpg',
    entrance: '/src/assets/images/fest_ribbon_entrance_1798437781771.jpg',
    seating: '/src/assets/images/fest_canopy_seating_1798437782065.jpg',
    dining: '/src/assets/images/fest_bazaar_courtyard_1798437783546.jpg',
    lighting_overall: '/src/assets/images/fest_cultural_lighting_1798437783667.jpg',
  },
  {
    stage: '/src/assets/images/fest_cultural_lighting_1798437783667.jpg',
    entrance: '/src/assets/images/entrance_white_modern_1798471867381.jpg',
    seating: '/src/assets/images/fest_cultural_lighting_1798437783667.jpg',
    dining: '/src/assets/images/fest_canopy_seating_1798437782065.jpg',
    lighting_overall: '/src/assets/images/fest_concert_stage_1798437781942.jpg',
  },
];

const WEDDING_CONCEPT_SETS: Array<Record<DreamspaceAreaKey, string>> = [
  {
    stage: '/src/assets/images/wedding_minimal_ivory_1798438435685.jpg',
    entrance: '/src/assets/images/entrance_boho_pampas_1798471864392.jpg',
    seating: '/src/assets/images/wedding_minimal_ivory_1798438435685.jpg',
    dining: '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg',
    lighting_overall: '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg',
  },
  {
    stage: '/src/assets/images/wedding_gothic_arch_1798438435046.jpg',
    entrance: '/src/assets/images/entrance_wisteria_tunnel_1798471865277.jpg',
    seating: '/src/assets/images/wedding_pastel_chandelier_1798438436143.jpg',
    dining: '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg',
    lighting_overall: '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg',
  },
  {
    stage: '/src/assets/images/wedding_royal_red_1798438437852.jpg',
    entrance: '/src/assets/images/entrance_royal_velvet_1798471863841.jpg',
    seating: '/src/assets/images/wedding_pastel_chandelier_1798438436143.jpg',
    dining: '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg',
    lighting_overall: '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg',
  },
];

const BIRTHDAY_CONCEPT_SETS: Array<Record<DreamspaceAreaKey, string>> = [
  {
    stage: '/src/assets/images/birthday_boho_gold_1798471536750.jpg',
    entrance: '/src/assets/images/entrance_boho_pampas_1798471864392.jpg',
    seating: '/src/assets/images/birthday_white_silver_1798471538500.jpg',
    dining: '/src/assets/images/hero_land_birthday_table_1798034060888.jpg',
    lighting_overall: '/src/assets/images/birthday_boho_gold_1798471536750.jpg',
  },
  {
    stage: '/src/assets/images/birthday_pastel_rainbow_1798471535199.jpg',
    entrance: '/src/assets/images/entrance_fest_creative_1798471865787.jpg',
    seating: '/src/assets/images/birthday_pastel_rainbow_1798471535199.jpg',
    dining: '/src/assets/images/birthday_garden_dining_1798471539500.jpg',
    lighting_overall: '/src/assets/images/birthday_white_silver_1798471538500.jpg',
  },
  {
    stage: '/src/assets/images/birthday_purple_disco_1798471537805.jpg',
    entrance: '/src/assets/images/entrance_royal_velvet_1798471863841.jpg',
    seating: '/src/assets/images/birthday_black_gold_1798471539330.jpg',
    dining: '/src/assets/images/birthday_garden_dining_1798471539500.jpg',
    lighting_overall: '/src/assets/images/birthday_purple_disco_1798471537805.jpg',
  },
];

const GENERAL_CONCEPT_SETS: Array<Record<DreamspaceAreaKey, string>> = [
  {
    stage: '/src/assets/images/white_farewell_soiree_1798031855519.jpg',
    entrance: '/src/assets/images/entrance_white_modern_1798471867381.jpg',
    seating: '/src/assets/images/white_hero_garden_gala_1798031854088.jpg',
    dining: '/src/assets/images/white_hero_waterfront_dinner_1798031856837.jpg',
    lighting_overall: '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg',
  },
  {
    stage: '/src/assets/images/white_rooftop_soiree_1798031857211.jpg',
    entrance: '/src/assets/images/entrance_boho_pampas_1798471864392.jpg',
    seating: '/src/assets/images/white_hero_wedding_courtyard_1798031854642.jpg',
    dining: '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg',
    lighting_overall: '/src/assets/images/white_rooftop_soiree_1798031857211.jpg',
  },
  {
    stage: '/src/assets/images/white_college_fest_gala_1798031856775.jpg',
    entrance: '/src/assets/images/entrance_wisteria_tunnel_1798471865277.jpg',
    seating: '/src/assets/images/white_farewell_soiree_1798031855519.jpg',
    dining: '/src/assets/images/fest_bazaar_courtyard_1798437783546.jpg',
    lighting_overall: '/src/assets/images/entrance_royal_velvet_1798471863841.jpg',
  },
];

const BIRTHDAY_STAGE_POOL: string[] = [
  '/src/assets/images/birthday_white_silver_1798471538500.jpg',
  '/src/assets/images/birthday_boho_gold_1798471536750.jpg',
  '/src/assets/images/birthday_pastel_rainbow_1798471535199.jpg',
  '/src/assets/images/birthday_purple_disco_1798471537805.jpg',
  '/src/assets/images/birthday_black_gold_1798471539330.jpg',
  '/src/assets/images/birthday_garden_dining_1798471539500.jpg',
  '/src/assets/images/hero_land_birthday_table_1798034060888.jpg',
];

const WEDDING_STAGE_POOL: string[] = [
  '/src/assets/images/wedding_minimal_ivory_1798438435685.jpg',
  '/src/assets/images/wedding_gothic_arch_1798438435046.jpg',
  '/src/assets/images/wedding_royal_red_1798438437852.jpg',
  '/src/assets/images/wedding_pastel_chandelier_1798438436143.jpg',
  '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg',
  '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg',
];

const FEST_STAGE_POOL: string[] = [
  '/src/assets/images/fest_concert_stage_1798437781942.jpg',
  '/src/assets/images/fest_bazaar_courtyard_1798437783546.jpg',
  '/src/assets/images/fest_cultural_lighting_1798437783667.jpg',
  '/src/assets/images/fest_canopy_seating_1798437782065.jpg',
  '/src/assets/images/fest_ribbon_entrance_1798437781771.jpg',
];

const BIRTHDAY_ENTRANCE_POOL: string[] = [
  '/src/assets/images/entrance_fest_creative_1798471865787.jpg',
  '/src/assets/images/entrance_boho_pampas_1798471864392.jpg',
  '/src/assets/images/entrance_royal_velvet_1798471863841.jpg',
  '/src/assets/images/entrance_wisteria_tunnel_1798471865277.jpg',
  '/src/assets/images/entrance_white_modern_1798471867381.jpg',
  '/src/assets/images/entrance_south_indian_1798471863673.jpg',
];

const WEDDING_ENTRANCE_POOL: string[] = [
  '/src/assets/images/entrance_boho_pampas_1798471864392.jpg',
  '/src/assets/images/entrance_wisteria_tunnel_1798471865277.jpg',
  '/src/assets/images/entrance_royal_velvet_1798471863841.jpg',
  '/src/assets/images/entrance_south_indian_1798471863673.jpg',
  '/src/assets/images/entrance_white_modern_1798471867381.jpg',
];

const FEST_ENTRANCE_POOL: string[] = [
  '/src/assets/images/entrance_fest_creative_1798471865787.jpg',
  '/src/assets/images/fest_ribbon_entrance_1798437781771.jpg',
  '/src/assets/images/entrance_white_modern_1798471867381.jpg',
  '/src/assets/images/entrance_boho_pampas_1798471864392.jpg',
];

const GENERAL_ENTRANCE_POOL: string[] = [
  '/src/assets/images/entrance_white_modern_1798471867381.jpg',
  '/src/assets/images/entrance_boho_pampas_1798471864392.jpg',
  '/src/assets/images/entrance_wisteria_tunnel_1798471865277.jpg',
  '/src/assets/images/entrance_royal_velvet_1798471863841.jpg',
  '/src/assets/images/entrance_south_indian_1798471863673.jpg',
  '/src/assets/images/entrance_fest_creative_1798471865787.jpg',
];

function pickDistinctFromPool(primary: string, pool: string[], orderIndex: number, exactMatch: boolean): string {
  if (exactMatch || orderIndex <= 0) return primary;
  const unique = Array.from(new Set([primary, ...pool]));
  return unique[orderIndex % unique.length];
}

function isFestContext(eventType: string, eventName = ''): boolean {
  return (
    eventType === 'College Fest' ||
    /\b(fest|college|campus|freshers|annual day|cultural)\b/i.test(`${eventType} ${eventName}`)
  );
}

function isBirthdayContext(eventType: string, eventName = ''): boolean {
  return (
    eventType === 'Birthday' ||
    /\b(birthday|bday|milestone|1st|kids party)\b/i.test(`${eventType} ${eventName}`)
  );
}

function getEntrancePool(eventType: string, eventName: string): string[] {
  if (isFestContext(eventType, eventName)) return FEST_ENTRANCE_POOL;
  if (isBirthdayContext(eventType, eventName)) return BIRTHDAY_ENTRANCE_POOL;
  if (eventType === 'Wedding' || eventType === 'Engagement' || /wedding|marriage|reception|engagement|mandap/i.test(`${eventType} ${eventName}`)) {
    return WEDDING_ENTRANCE_POOL;
  }
  return GENERAL_ENTRANCE_POOL;
}

function matchEntranceImage(
  eventType: string,
  eventName: string,
  hint: string,
  orderIndex: number,
  exactMatch = false
): string | null {
  const combined = `${eventType} ${eventName} ${hint}`.toLowerCase();
  const pool = getEntrancePool(eventType, eventName);

  // Traditional South Indian / housewarming / pooja entrance cues
  if (/(south indian|coconut|palm leaf|jasmine|toran|mango leaf|housewarming|gruhapravesam|pooja|bell|banana leaf|temple|traditional home)/i.test(combined)) {
    return pickDistinctFromPool('/src/assets/images/entrance_south_indian_1798471863673.jpg', pool, orderIndex, exactMatch);
  }
  // Royal crimson velvet & Moroccan brass lanterns
  if (/(velvet|moroccan|crimson|maroon|persian|royal|palace|luxury lobby|brass lantern|grand red)/i.test(hint)) {
    return pickDistinctFromPool('/src/assets/images/entrance_royal_velvet_1798471863841.jpg', pool, orderIndex, exactMatch);
  }
  // Golden wisteria tunnel & red carpet
  if (/(wisteria|tunnel|edison|red carpet|hanging flower|crystal curtain|chandelier tunnel|walkway lights|fairy tunnel)/i.test(hint)) {
    return pickDistinctFromPool('/src/assets/images/entrance_wisteria_tunnel_1798471865277.jpg', pool, orderIndex, exactMatch);
  }
  // Boho ivory roses & dried pampas arch tunnel
  if (/(boho|pampas|terracotta|macrame|dried palm|rustic|beige|neutral|ivory arch)/i.test(hint)) {
    return pickDistinctFromPool('/src/assets/images/entrance_boho_pampas_1798471864392.jpg', pool, orderIndex, exactMatch);
  }
  // Modern white minimalist arch with coral/botanical accents
  if (/(modern|minimal|vip|corporate|white arch|coral|black palm|pavilion|sleek|clean white|contemporary)/i.test(hint)) {
    return pickDistinctFromPool('/src/assets/images/entrance_white_modern_1798471867381.jpg', pool, orderIndex, exactMatch);
  }
  // Vibrant colorful balloon & creative welcome arch
  if (/(balloon|colorful|colourful|creative|peach|tangerine|turquoise|teal|orange|kids|party|carnival|fest)/i.test(hint)) {
    return pickDistinctFromPool('/src/assets/images/entrance_fest_creative_1798471865787.jpg', pool, orderIndex, exactMatch);
  }

  // Fallback by event type + concept slot
  if (isFestContext(eventType, eventName)) {
    return COLLEGE_FEST_CONCEPT_SETS[orderIndex % COLLEGE_FEST_CONCEPT_SETS.length].entrance;
  }
  if (isBirthdayContext(eventType, eventName)) {
    return BIRTHDAY_CONCEPT_SETS[orderIndex % BIRTHDAY_CONCEPT_SETS.length].entrance;
  }
  if (eventType === 'Wedding' || eventType === 'Engagement' || /wedding|marriage|reception|engagement|mandap/i.test(`${eventType} ${eventName}`)) {
    return WEDDING_CONCEPT_SETS[orderIndex % WEDDING_CONCEPT_SETS.length].entrance;
  }
  return GENERAL_CONCEPT_SETS[orderIndex % GENERAL_CONCEPT_SETS.length].entrance;
}

export function getDemoImagePath(
  eventType: string,
  area: DreamspaceAreaKey,
  orderIndex: number,
  eventName = '',
  promptHint = '',
  exactMatch = false
): string {
  const fest = isFestContext(eventType, eventName);
  const hint = promptHint.toLowerCase();

  // Smart entrance selection across all 6 curated watermark-free entrance portals
  if (area === 'entrance') {
    const matchedEntrance = matchEntranceImage(eventType, eventName, hint, orderIndex, exactMatch);
    if (matchedEntrance) {
      return matchedEntrance;
    }
  }

  // Match explicit visual cues in user edits / prompts first for College Fest
  if (fest) {
    let matched: string | null = null;
    if (/(ribbon|streamer|walkway|draped trees|avenue)/i.test(hint)) {
      matched = '/src/assets/images/fest_ribbon_entrance_1798437781771.jpg';
    } else if (/(rainbow|radial|multicolor|canopy|umbrella|palm|tent)/i.test(hint)) {
      matched = '/src/assets/images/fest_canopy_seating_1798437782065.jpg';
    } else if (/(bazaar|stall|food|bunting|sunset|market|booth|craft)/i.test(hint)) {
      matched = '/src/assets/images/fest_bazaar_courtyard_1798437783546.jpg';
    } else if (/(cultural|dance|garba|twilight|fairy|string light|wooden stage|traditional)/i.test(hint)) {
      matched = '/src/assets/images/fest_cultural_lighting_1798437783667.jpg';
    } else if (/(concert|truss|spotlight|beam|confetti|dj|band|neon|headliner|arena|mainstage)/i.test(hint)) {
      matched = '/src/assets/images/fest_concert_stage_1798437781942.jpg';
    }
    if (matched) return pickDistinctFromPool(matched, FEST_STAGE_POOL, orderIndex, exactMatch);
    const set = COLLEGE_FEST_CONCEPT_SETS[orderIndex % COLLEGE_FEST_CONCEPT_SETS.length];
    return set[area];
  }

  // Match explicit wedding style requirements across the 6 distinct curated wedding styles
  if (eventType === 'Wedding' || eventType === 'Engagement' || /wedding|marriage|reception|engagement|mandap/i.test(`${eventType} ${eventName}`)) {
    let matched: string | null = null;
    if (/(gothic|cathedral|lavender|triple arch|black window|garden arch)/i.test(hint)) {
      matched = '/src/assets/images/wedding_gothic_arch_1798438435046.jpg';
    } else if (/(royal|crimson|red|velvet|heritage|temple|marigold|brass|traditional)/i.test(hint)) {
      matched = '/src/assets/images/wedding_royal_red_1798438437852.jpg';
    } else if (/(fairy|starlight|twilight|string light|canopy|night)/i.test(hint)) {
      matched = '/src/assets/images/wedding_fairy_canopy_1798438434562.jpg';
    } else if (/(pastel|blush|pink|chandelier|eucalyptus|tent|botanical)/i.test(hint)) {
      matched = '/src/assets/images/wedding_pastel_chandelier_1798438436143.jpg';
    } else if (/(dining|table|candle|lantern|banquet|wooden|buffet)/i.test(hint)) {
      matched = '/src/assets/images/wedding_outdoor_dining_1798438439023.jpg';
    } else if (/(minimal|ivory|pampas|cream|white|modern|champagne)/i.test(hint)) {
      matched = '/src/assets/images/wedding_minimal_ivory_1798438435685.jpg';
    }
    if (matched) return pickDistinctFromPool(matched, WEDDING_STAGE_POOL, orderIndex, exactMatch);
    const set = WEDDING_CONCEPT_SETS[orderIndex % WEDDING_CONCEPT_SETS.length];
    return set[area];
  }

  // Match explicit Birthday style cues across the 6 curated watermark-free Birthday themes
  if (isBirthdayContext(eventType, eventName)) {
    let matched: string | null = null;
    if (/(black|charcoal|glam|luxury|candle|champagne|dark)/i.test(hint)) {
      matched = '/src/assets/images/birthday_black_gold_1798471539330.jpg';
    } else if (/(purple|lilac|lavender|turquoise|rose gold|disco|fringe|neon|ombre|sequin|magenta|\bred\b)/i.test(hint)) {
      matched = '/src/assets/images/birthday_purple_disco_1798471537805.jpg';
    } else if (/(boho|beige|neutral|caramel|taupe|sand|brown|pampas|palm)/i.test(hint)) {
      matched = '/src/assets/images/birthday_boho_gold_1798471536750.jpg';
    } else if (/(white|silver|pearl|minimal|helium|lounge|modern)/i.test(hint)) {
      matched = '/src/assets/images/birthday_white_silver_1798471538500.jpg';
    } else if (/(pastel|rainbow|scallop|mint|peach|kids|candy|cute|1st|first)/i.test(hint)) {
      matched = '/src/assets/images/birthday_pastel_rainbow_1798471535199.jpg';
    } else if (/(garden|outdoor|dining|table|teal|coral|yellow|bright|paper fan|pergola|colorful|colourful)/i.test(hint)) {
      matched = '/src/assets/images/birthday_garden_dining_1798471539500.jpg';
    } else if (/gold/i.test(hint)) {
      matched = '/src/assets/images/birthday_boho_gold_1798471536750.jpg';
    }
    if (matched) return pickDistinctFromPool(matched, BIRTHDAY_STAGE_POOL, orderIndex, exactMatch);
    const set = BIRTHDAY_CONCEPT_SETS[orderIndex % BIRTHDAY_CONCEPT_SETS.length];
    return set[area];
  }

  return GENERAL_CONCEPT_SETS[orderIndex % GENERAL_CONCEPT_SETS.length][area] || (DEMO_FALLBACK_IMAGES[eventType] || DEMO_FALLBACK_IMAGES.Other)[area];
}

export function buildInitialPreviewImages(
  event: DreamspaceEventDoc,
  orderIndex: number,
  conceptName = '',
  themeDescription = ''
): Record<DreamspaceAreaKey, DreamspaceImageAsset> {
  const now = new Date().toISOString();
  const hasHf = Boolean(process.env.HF_TOKEN?.trim());
  const hint = [
    event.preferences.theme,
    event.preferences.colors,
    event.preferences.floralPreferences,
    event.preferences.lightingStyle,
    event.preferences.stageBackdrop,
    event.preferences.styleDirection,
    conceptName,
    themeDescription,
  ]
    .filter(Boolean)
    .join(' ');

  const make = (area: DreamspaceAreaKey): DreamspaceImageAsset => ({
    area,
    label: AREA_LABELS[area],
    status: 'ready',
    mode: 'demo',
    url: getDemoImagePath(
      event.eventType,
      area,
      orderIndex,
      event.eventName,
      area === 'stage' || area === 'entrance' ? hint : ''
    ),
    referenceUsed: false,
    labelText: hasHf
      ? 'Curated Preview — Click "Generate 5 Visuals" for custom AI render'
      : 'Curated Preview — Matched to your event & theme',
    updatedAt: now,
  });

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
  overridePrompt?: string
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
  return {
    area,
    label: AREA_LABELS[area],
    status: 'ready',
    mode: 'demo',
    url: getDemoImagePath(
      event.eventType,
      area,
      concept.orderIndex,
      event.eventName,
      overridePrompt || prompt,
      Boolean(overridePrompt)
    ),
    promptUsed: prompt,
    referenceUsed: false,
    labelText: hasHf
      ? 'Demo Preview — Hugging Face image generation unavailable'
      : 'Demo Preview — Add HF_TOKEN in Settings > Secrets for live AI images',
    error: lastProviderError,
    updatedAt: now,
  };
}

export function startConceptImagesJob(conceptId: string, userId: string, role: string) {
  const db = getDb();
  const concept = db.dreamspaceConcepts.find((c) => c.conceptId === conceptId);
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const event = db.dreamspaceEvents.find((e) => e.id === concept.dreamspaceEventId);
  if (!event) {
    throw new Error('Parent DreamSpace event not found.');
  }

  const existing = findActiveJob('concept_images', event.id, concept.conceptId);
  if (existing) return existing;

  const job = createJob({
    ownerId: concept.ownerId,
    dreamspaceEventId: event.id,
    conceptId: concept.conceptId,
    type: 'concept_images',
    stageMessage: 'Preparing 5 area visualization prompts...',
  });

  // Run asynchronously so HTTP request returns immediately
  void (async () => {
    const hasHf = Boolean(process.env.HF_TOKEN?.trim());
    const ai = getAiClient();
    const activeModel = getActiveImageModelLabel();

    updateJob(job.id, {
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
      updateJob(job.id, {
        progressPct: 12 + Math.round((i / AREA_ORDER.length) * 80),
        stageMessage: hasHf
          ? `Generating ${AREA_LABELS[area]} with Hugging Face (${i + 1}/5)...`
          : `Rendering ${AREA_LABELS[area]} (${i + 1}/5)...`,
      });

      const currentDb = getDb();
      const liveConcept = currentDb.dreamspaceConcepts.find((c) => c.conceptId === conceptId);
      const liveEvent = currentDb.dreamspaceEvents.find((e) => e.id === event.id);
      if (!liveConcept || !liveEvent) break;

      const asset = await generateSingleAreaImage(ai, liveEvent, liveConcept, area);
      liveConcept.images[area] = asset;
      liveConcept.updatedAt = new Date().toISOString();
      saveDb(currentDb);

      if (asset.mode === 'live') liveCount++;
      else demoCount++;
      if (asset.error) lastError = asset.error;
    }

    const mode: 'live' | 'demo' = liveCount > 0 ? 'live' : 'demo';
    updateJob(job.id, {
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
  const db = getDb();
  const concept = db.dreamspaceConcepts.find((c) => c.conceptId === conceptId);
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const event = db.dreamspaceEvents.find((e) => e.id === concept.dreamspaceEventId);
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
          saveDb(db);
          return editedAsset;
        }
      } catch {
        // Fall through to standard regeneration below
      }
    }
  }

  const asset = await generateSingleAreaImage(ai, event, concept, area, updatedPrompt);
  concept.imageGenerationPrompts[area] = updatedPrompt;
  concept.images[area] = asset;
  concept.updatedAt = new Date().toISOString();
  saveDb(db);
  return asset;
}
