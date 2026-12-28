import {
  DREAMSPACE_EVENT_TYPES,
  type BudgetPlanDoc,
  type DreamspaceEventType,
  type EventDoc,
} from './types';

export interface DecorThemePreset {
  theme: string;
  colors: string;
  floralPreferences: string;
  lightingStyle: string;
  stageBackdrop: string;
  styleDirection: 'Traditional' | 'Modern' | 'Fusion';
  indoorOutdoor: 'Indoor' | 'Outdoor' | 'Hybrid';
}

export const THEME_DECOR_PRESETS: Record<string, DecorThemePreset> = {
  'Warm Lanterns & Coastal': {
    theme: 'Warm Lanterns & Coastal',
    colors: 'Ivory linen, ocean navy, warm brass, driftwood sand',
    floralPreferences: 'White roses, jasmine strands, eucalyptus foliage',
    lightingStyle: 'Warm fairy canopy with hanging brass lanterns & Edison bulbs',
    stageBackdrop: 'Curved linen arch backdrop with layered sheer drapes and lantern clusters',
    styleDirection: 'Fusion',
    indoorOutdoor: 'Hybrid',
  },
  'Royal Heritage & Brass': {
    theme: 'Royal Heritage & Brass',
    colors: 'Royal burgundy, antique gold, ivory silk, marigold saffron',
    floralPreferences: 'Marigold garlands, red roses, lotus accents & jasmine mogra',
    lightingStyle: 'Warm amber architectural uplights with brass diyas & temple lamps',
    stageBackdrop: 'Carved heritage arch pillars with velvet drapery and brass urulis',
    styleDirection: 'Traditional',
    indoorOutdoor: 'Indoor',
  },
  'Minimalist Modern': {
    theme: 'Minimalist Modern',
    colors: 'Warm white, charcoal slate, champagne gold, sage mist',
    floralPreferences: 'Single-stem white orchids, olive branches, restrained greens',
    lightingStyle: 'Crisp recessed key lighting with clean architectural LED wash',
    stageBackdrop: 'Matte geometric asymmetric panels with subtle concealed backlighting',
    styleDirection: 'Modern',
    indoorOutdoor: 'Indoor',
  },
  'Garden Botanical': {
    theme: 'Garden Botanical',
    colors: 'Ivory cream, sage green, soft blush, muted gold',
    floralPreferences: 'Lush ferns, hydrangeas, baby breath, eucalyptus & garden roses',
    lightingStyle: 'Overhead festoon string bulbs with dappled lantern highlights',
    stageBackdrop: 'Open botanical hoop arch wrapped in foliage and suspended glass votives',
    styleDirection: 'Fusion',
    indoorOutdoor: 'Outdoor',
  },
  'Twilight Courtyard': {
    theme: 'Twilight Courtyard',
    colors: 'Deep indigo, warm amber, pearl ivory, burnished copper',
    floralPreferences: 'White rajnigandha, tuberose trails, trailing ivy',
    lightingStyle: 'Starlight fairy web, uplighted courtyard trees & candlelit pathway jars',
    stageBackdrop: 'Layered arch colonnade with soft backlit voile curtains',
    styleDirection: 'Fusion',
    indoorOutdoor: 'Outdoor',
  },
  'Festive Campus Neon': {
    theme: 'Festive Campus Neon',
    colors: 'Midnight obsidian, electric magenta, cyan glow, warm amber',
    floralPreferences: 'Minimal geometric greenery with illuminated acrylic props',
    lightingStyle: 'Dynamic LED pixel bars, concert beam washes & neon quote signage',
    stageBackdrop: 'Angular truss stage wings with illuminated event typography wall',
    styleDirection: 'Modern',
    indoorOutdoor: 'Hybrid',
  },
  'Vintage Retro Classic': {
    theme: 'Vintage Retro Classic',
    colors: 'Antique cream, terracotta rust, mustard gold, espresso brown',
    floralPreferences: 'Dried pampas grass, terracotta roses, golden marigolds',
    lightingStyle: 'Amber filament bulbs, vintage chandelier accents & warm spotlights',
    stageBackdrop: 'Framed wooden arch wall with vinyl/cassette accents and pleated drapes',
    styleDirection: 'Fusion',
    indoorOutdoor: 'Indoor',
  },
  'Pastel Floral Elegance': {
    theme: 'Pastel Floral Elegance',
    colors: 'Powder blush, ivory silk, lilac mist, soft champagne',
    floralPreferences: 'Pastel carnations, blush peonies, white roses & baby breath',
    lightingStyle: 'Soft diffused warm chandeliers with delicate pin-spots',
    stageBackdrop: 'Scalloped pastel twin-arch wall with cascading floral runners',
    styleDirection: 'Modern',
    indoorOutdoor: 'Indoor',
  },
  'Luxury Black & Gold': {
    theme: 'Luxury Black & Gold',
    colors: 'Obsidian black, champagne gold, ivory pearl, smoked bronze',
    floralPreferences: 'White calla lilies, dark foliage, gilded leaf accents',
    lightingStyle: 'Dramatic pin-spot table beams, gold shimmer uplights & chandeliers',
    stageBackdrop: 'Matte obsidian monolith backdrop framed in brushed gold geometric arches',
    styleDirection: 'Modern',
    indoorOutdoor: 'Indoor',
  },
  'Traditional Cultural': {
    theme: 'Traditional Cultural',
    colors: 'Kumkum red, turmeric gold, banana-leaf green, ivory cream',
    floralPreferences: 'Fresh mango leaves, marigold torans, jasmine & chrysanthemum',
    lightingStyle: 'Brass hanging deepams, warm amber washes & diya pathways',
    stageBackdrop: 'Traditional temple-inspired carved frame with fresh floral curtain wall',
    styleDirection: 'Traditional',
    indoorOutdoor: 'Hybrid',
  },
  'Boho Candlelit Lounge': {
    theme: 'Boho Candlelit Lounge',
    colors: 'Sand linen, warm terracotta, blush clay, sage olive',
    floralPreferences: 'Pampas plumes, dried palms, cream roses & soft eucalyptus',
    lightingStyle: 'Clustered pillar candles, woven rattan pendants & warm fairy trails',
    stageBackdrop: 'Macramé layered arch with low lounge rugs, poufs & terracotta vases',
    styleDirection: 'Fusion',
    indoorOutdoor: 'Outdoor',
  },
  'Ivory Silk & Royal Burgundy': {
    theme: 'Ivory Silk & Royal Burgundy',
    colors: 'Ivory silk, royal burgundy, antique gold, soft blush',
    floralPreferences: 'Deep burgundy dahlias, cream roses, jasmine & eucalyptus',
    lightingStyle: 'Warm chandelier glow with soft burgundy ambient uplights',
    stageBackdrop: 'Layered ivory silk drapery framed with burgundy floral swags and brass accents',
    styleDirection: 'Fusion',
    indoorOutdoor: 'Indoor',
  },
  'Surprise Me (AI Choice)': {
    theme: 'Curated Signature Direction',
    colors: 'Ivory cream, antique gold, royal burgundy, warm blush',
    floralPreferences: 'Seasonal local Indian blooms balanced with lush greenery',
    lightingStyle: 'Layered warm fairy lighting, pin-spots & soft stage washes',
    stageBackdrop: 'Signature sculptural arch tailored to the venue proportions',
    styleDirection: 'Fusion',
    indoorOutdoor: 'Indoor',
  },
};

export function mapCategoryToDreamspace(cat?: string): DreamspaceEventType {
  if (!cat) return 'Wedding';
  if (cat === 'Farewell Party') return 'Farewell';
  if (cat === 'Workshop' || cat === 'Cultural Gala' || cat === 'Celebration') return 'Other';
  if (DREAMSPACE_EVENT_TYPES.includes(cat as DreamspaceEventType)) return cat as DreamspaceEventType;
  return 'Other';
}

export function getDecorPresetForEvent(
  category?: string,
  themePreference?: string
): DecorThemePreset {
  const key = (themePreference || '').trim();
  if (key && THEME_DECOR_PRESETS[key]) {
    return THEME_DECOR_PRESETS[key];
  }
  const lowered = key.toLowerCase();
  if (lowered) {
    const matched = Object.values(THEME_DECOR_PRESETS).find(
      (p) =>
        p.theme.toLowerCase().includes(lowered) || lowered.includes(p.theme.toLowerCase().split(' ')[0])
    );
    if (matched) return matched;
  }

  // Category-matched fallback presets when no theme is explicitly chosen
  if (category === 'Wedding' || category === 'Engagement') {
    return THEME_DECOR_PRESETS['Royal Heritage & Brass'];
  }
  if (category === 'College Fest' || category === 'Farewell Party') {
    return THEME_DECOR_PRESETS['Festive Campus Neon'];
  }
  if (category === 'Corporate Event' || category === 'Conference' || category === 'Workshop') {
    return THEME_DECOR_PRESETS['Minimalist Modern'];
  }
  if (category === 'Birthday') {
    return THEME_DECOR_PRESETS['Pastel Floral Elegance'];
  }
  return THEME_DECOR_PRESETS['Warm Lanterns & Coastal'];
}

export function resolveDecorBudget(
  event?: EventDoc | null,
  budgetPlan?: BudgetPlanDoc | null
): number {
  const decorAlloc = budgetPlan?.allocations?.find((a) => a.category === 'Decoration')?.plannedAmount;
  if (decorAlloc && decorAlloc > 0) {
    return Math.max(25000, Math.min(2500000, Math.round(decorAlloc)));
  }
  if (event?.budget && event.budget > 0) {
    return Math.max(25000, Math.min(2500000, Math.round(event.budget * 0.18)));
  }
  return 300000;
}
