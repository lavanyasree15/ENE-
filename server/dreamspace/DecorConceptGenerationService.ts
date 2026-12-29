import { GoogleGenAI } from '@google/genai';
import { getCollections, makeId } from '../db.ts';
import type {
  DreamspaceAreaKey,
  DreamspaceBudgetCategory,
  DreamspaceColorSwatch,
  DreamspaceConceptDoc,
  DreamspaceEventDoc,
  DreamspaceSectionDetail,
  DreamspaceStoryboardScene,
} from '../types.ts';
import {
  BUDGET_CATEGORIES,
  BUDGET_DISCLAIMER,
  enforceBudgetOnCosts,
} from './BudgetCalculationService.ts';
import { callGroqStructuredJson, isGroqConfigured } from '../groq.ts';
import { createInitialVersionIfMissing } from './DesignVersionService.ts';
import { hydrateConceptUrls } from './EventDetailsService.ts';
import { AREA_ORDER, buildInitialPreviewImages } from './ImageGenerationService.ts';

const TEXT_MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function buildDefaultStoryboard(
  event: DreamspaceEventDoc,
  conceptName: string,
  themeDescription: string
): DreamspaceStoryboardScene[] {
  return [
    {
      sceneNumber: 1,
      title: 'Original Venue Establishing Shot',
      cameraMovement: 'Slow wide static reveal transitioning into gentle dolly-in',
      durationSec: 3,
      areaKey: 'venue_original',
      narration: `Beginning inside your ${event.venueType.toLowerCase()} in ${event.location} before transformation.`,
      prompt: `Wide establishing view of the original ${event.indoorOutdoor.toLowerCase()} ${event.venueType.toLowerCase()} ready for "${conceptName}".`,
    },
    {
      sceneNumber: 2,
      title: 'Entrance Welcome Reveal',
      cameraMovement: 'Smooth forward tracking through the welcome arch',
      durationSec: 4,
      areaKey: 'entrance',
      narration: `Guests arrive through a curated entrance setting the mood for ${event.eventName}.`,
      prompt: `Smooth dolly-in through the decorated entrance arch for "${conceptName}" at a ${event.eventType}.`,
    },
    {
      sceneNumber: 3,
      title: 'Approach to Focal Stage',
      cameraMovement: 'Sweeping aisle glide toward the main focal structure',
      durationSec: 4,
      areaKey: 'stage',
      narration: 'Camera glides down the central aisle unveiling the signature focal framing.',
      prompt: `Sweeping camera glide along the aisle revealing the stage of "${conceptName}" (${themeDescription}).`,
    },
    {
      sceneNumber: 4,
      title: 'Stage & Backdrop Close-Up',
      cameraMovement: 'Slow orbital pan showcasing floral/fabric craftsmanship',
      durationSec: 4,
      areaKey: 'stage',
      narration: 'Close textures highlight layered drapery, lighting washes, and backdrop detailing.',
      prompt: `Slow close-up pan across the stage textures, florals, and backdrop props of "${conceptName}".`,
    },
    {
      sceneNumber: 5,
      title: 'Guest Seating & Dining Flow',
      cameraMovement: 'Elevated lateral pan connecting seating clusters and dining tables',
      durationSec: 4,
      areaKey: 'dining',
      narration: `Styled seating and dining thoughtfully laid out for ${event.expectedGuests} guests.`,
      prompt: `Lateral pan from styled guest seating into the coordinated dining and buffet area of "${conceptName}".`,
    },
    {
      sceneNumber: 6,
      title: 'Lighting & Evening Ambience',
      cameraMovement: 'Low-angle tilt up into warm ceiling canopy and uplights',
      durationSec: 4,
      areaKey: 'lighting_overall',
      narration: 'Ambient illumination transforms the architecture into an inviting celebration.',
      prompt: `Gentle upward tilt capturing warm lighting, chandeliers/fairy lights, and atmospheric glow of "${conceptName}".`,
    },
    {
      sceneNumber: 7,
      title: 'Complete Venue Hero Reveal',
      cameraMovement: 'Slow pullback to panoramic wide hero frame',
      durationSec: 5,
      areaKey: 'hero_reveal',
      narration: `Your complete "${conceptName}" vision — planned strictly within ₹${event.totalBudget.toLocaleString('en-IN')}.`,
      prompt: `Wide panoramic hero pullback revealing the entire transformed ${event.venueType.toLowerCase()} for "${conceptName}".`,
    },
  ];
}

function getEventPaletteTemplates(event: DreamspaceEventDoc): Array<{
  conceptName: string;
  tagline: string;
  styleTier: string;
  themeDescription: string;
  spendRatio: number;
  colorPalette: DreamspaceColorSwatch[];
  highlights: string[];
  emphasis: Partial<Record<DreamspaceBudgetCategory, number>>;
}> {
  const type = event.eventType;

  if (type === 'Wedding' || type === 'Engagement') {
    return [
      {
        conceptName: 'Minimal Ivory Elegance',
        tagline: 'Clean architectural drapery, soft linen & restrained floral accents',
        styleTier: 'Refined Minimal',
        spendRatio: 0.89,
        themeDescription: `Understated ${event.indoorOutdoor.toLowerCase()} sophistication with flowing ivory sheer curtains, subtle brass lines, warm candle glow, and airy breathing room that preserves your venue's architecture.`,
        colorPalette: [
          { name: 'Warm Cream', hex: '#F5F0E6', usage: 'Drapes & table linens' },
          { name: 'Ocean Blue', hex: '#142B46', usage: 'Signage & velvet accents' },
          { name: 'Champagne Gold', hex: '#E6A64C', usage: 'Brass lanterns & chair clips' },
          { name: 'Eucalyptus Mist', hex: '#8ED6D1', usage: 'Soft foliage tie-backs' },
        ],
        highlights: ['Clean draped focal arch', 'Warm taper candle clusters', 'Leaves maximum budget cushion'],
        emphasis: { Lighting: 1.15, 'Stage & Mandap': 0.9, 'Floral Decoration': 0.78 },
      },
      {
        conceptName: 'Botanical Floral Romance',
        tagline: 'Layered seasonal blooms, cascading garlands & garden canopy warmth',
        styleTier: 'Coordinated Floral',
        spendRatio: 0.95,
        themeDescription: `Coordinated floral storytelling using seasonal Indian blooms, jasmine accents, blush/cream drapery, and soft fairy-light canopy linking entrance, mandap/stage, and dining tables seamlessly.`,
        colorPalette: [
          { name: 'Petal Ivory', hex: '#FCF9F4', usage: 'Main backdrop & blooms' },
          { name: 'Blush Rose', hex: '#D99B9A', usage: 'Focal stage flowers' },
          { name: 'Aqua Sage', hex: '#8ED6D1', usage: 'Foliage runners' },
          { name: 'Burnished Gold', hex: '#E6A64C', usage: 'Aisle urns & frames' },
        ],
        highlights: ['Full floral entry arch', 'Suspended floral chandelier illusion', 'Coordinated dining centrepieces'],
        emphasis: { 'Floral Decoration': 1.25, 'Entrance Decoration': 1.1, 'Backdrop & Props': 0.92 },
      },
      {
        conceptName: 'Royal Heritage Celebration',
        tagline: 'Rich traditional motifs, brass diyas, statement stage & dramatic glow',
        styleTier: 'Grand Traditional',
        spendRatio: 0.98,
        themeDescription: `Culturally rich framing inspired by classic palace courtyards — carved wood-effect panels, marigold/rose garland walls, brass urulis, warm amber uplighting, and regal guest lounge seating.`,
        colorPalette: [
          { name: 'Royal Ocean', hex: '#142B46', usage: 'Velvet panels & throne frame' },
          { name: 'Antique Gold', hex: '#E6A64C', usage: 'Mandap pillars & brassware' },
          { name: 'Sindoor Crimson', hex: '#9E2A2B', usage: 'Traditional floral accents' },
          { name: 'Sandal Cream', hex: '#F5F0E6', usage: 'Ceiling canopy & matting' },
        ],
        highlights: ['Carved heritage pillar framing', 'Traditional brass uruli entry', 'Warm amber architectural washes'],
        emphasis: { 'Stage & Mandap': 1.2, 'Floral Decoration': 1.1, 'Backdrop & Props': 1.1 },
      },
    ];
  }

  if (type === 'College Fest') {
    return [
      {
        conceptName: 'Pulse Grid Minimal Stage',
        tagline: 'Sharp truss geometry, clean LED bars & high-visibility campus wayfinding',
        styleTier: 'Smart Utility',
        spendRatio: 0.88,
        themeDescription: 'High-impact budget-smart festival design prioritizing crisp truss lighting, modular zone totems, and crowd-friendly seating/standing sightlines without wasted floral spend.',
        colorPalette: [
          { name: 'Midnight Navy', hex: '#142B46', usage: 'Stage fascia & banners' },
          { name: 'Electric Aqua', hex: '#8ED6D1', usage: 'LED strips & signage' },
          { name: 'Solar Amber', hex: '#E6A64C', usage: 'Spotlights & badges' },
          { name: 'Chalk Cream', hex: '#F5F0E6', usage: 'Readable print backdrops' },
        ],
        highlights: ['Bold LED wash matrix', 'Clear photo-worthy sponsor backdrop', 'Extra contingency reserve'],
        emphasis: { Lighting: 1.25, 'Stage & Mandap': 1.1, 'Floral Decoration': 0.35 },
      },
      {
        conceptName: 'Lantern & Street Bazaar Glow',
        tagline: 'Overhead warm festoons, graffiti photo walls & chill lounge pockets',
        styleTier: 'Interactive Campus',
        spendRatio: 0.94,
        themeDescription: 'Youthful festival courtyard vibe featuring layered bunting, overhead warm festoon strings, interactive chalkboard/neon photo corners, and painted crate lounges.',
        colorPalette: [
          { name: 'Deep Indigo', hex: '#142B46', usage: 'Entry tunnel draping' },
          { name: 'Turquoise Pop', hex: '#8ED6D1', usage: 'Photo frame & flags' },
          { name: 'Festival Gold', hex: '#E6A64C', usage: 'Festoon bulbs & stage frame' },
          { name: 'Canvas Cream', hex: '#F5F0E6', usage: 'Banners & booths' },
        ],
        highlights: ['Overhead festoon ceiling web', 'Instagrammable neon-look photo corner', 'Flexible food stall skirting'],
        emphasis: { 'Backdrop & Props': 1.25, Lighting: 1.15, 'Dining Decoration': 1.1 },
      },
      {
        conceptName: 'Spotlight Mainstage Arena',
        tagline: 'Layered wing panels, dramatic entrance tunnel & pro-concert ambience',
        styleTier: 'Headliner Production',
        spendRatio: 0.98,
        themeDescription: 'Concert-inspired campus production with sculpted stage side wings, synchronized beam lighting cues, bold entrance arch tunnel, and VIP front-row framing.',
        colorPalette: [
          { name: 'Obsidian Ocean', hex: '#142B46', usage: 'Mainstage matte wings' },
          { name: 'Cyan Beam', hex: '#8ED6D1', usage: 'Backlit stage risers' },
          { name: 'Amber Strobe', hex: '#E6A64C', usage: 'Key light framing' },
          { name: 'Pearl White', hex: '#FCF9F4', usage: 'Reflective logo panel' },
        ],
        highlights: ['Concert wing stage framing', 'Dynamic entrance countdown tunnel', 'Dedicated media photo wall'],
        emphasis: { 'Stage & Mandap': 1.28, Lighting: 1.25, 'Entrance Decoration': 1.1 },
      },
    ];
  }

  if (type === 'Corporate Event' || type === 'Conference') {
    return [
      {
        conceptName: 'Executive Cleanroom Modern',
        tagline: 'Precision stage symmetry, matte neutrals & distraction-free sightlines',
        styleTier: 'Executive Minimal',
        spendRatio: 0.89,
        themeDescription: 'Crisp corporate aesthetic designed for readability on cameras and live audiences, using matte architectural panels, balanced key lighting, and understated botanical touches.',
        colorPalette: [
          { name: 'Executive Navy', hex: '#142B46', usage: 'Stage frame & lectern' },
          { name: 'Warm Sand', hex: '#F5F0E6', usage: 'Acoustic backdrops' },
          { name: 'Steel Aqua', hex: '#8ED6D1', usage: 'Wayfinding trims' },
          { name: 'Brushed Brass', hex: '#E6A64C', usage: 'Award accents & edge trim' },
        ],
        highlights: ['Broadcast-ready clean stage', 'Zero-clutter signage flow', 'Strong seating comfort allocation'],
        emphasis: { 'Stage & Mandap': 1.1, 'Guest Seating': 1.2, 'Floral Decoration': 0.45 },
      },
      {
        conceptName: 'Coastal Studio Keynote',
        tagline: 'Warm timber tones, greenery planters & relaxed networking lounges',
        styleTier: 'Contemporary Summit',
        spendRatio: 0.94,
        themeDescription: 'Modern hospitality-forward conference styling combining slatted wood accents, potted indoor greenery, soft pendant glows, and inviting coffee-break lounge pockets.',
        colorPalette: [
          { name: 'Slate Ocean', hex: '#142B46', usage: 'Header signage & registration' },
          { name: 'Fresh Aqua', hex: '#8ED6D1', usage: 'Lounge pillows & accents' },
          { name: 'Linen Cream', hex: '#F5F0E6', usage: 'Tabletop & draped walls' },
          { name: 'Warm Ochre', hex: '#E6A64C', usage: 'Pendant lights & chairs' },
        ],
        highlights: ['Slatted modern stage backdrop', 'Biophilic planter accents', 'Lounge-ready networking pods'],
        emphasis: { 'Backdrop & Props': 1.2, 'Dining Decoration': 1.1, Lighting: 1.08 },
      },
      {
        conceptName: 'Gala Awards Pavilion',
        tagline: 'Dramatic gold-trimmed arches, step-and-repeat wall & banquet prestige',
        styleTier: 'Prestige Gala',
        spendRatio: 0.98,
        themeDescription: 'Elevated evening gala design uniting an executive step-and-repeat media wall, metallic stage framing, warm pin-spot dining tables, and sculpted chandelier lighting.',
        colorPalette: [
          { name: 'Gala Navy', hex: '#142B46', usage: 'Backdrops & banquet runners' },
          { name: 'Champagne Gold', hex: '#E6A64C', usage: 'Trims, arches & centrepieces' },
          { name: 'Ivory Silk', hex: '#FCF9F4', usage: 'Table drapery' },
          { name: 'Frost Aqua', hex: '#8ED6D1', usage: 'Subtle ambient wash' },
        ],
        highlights: ['Step-and-repeat photo entrance', 'Gold-framed awards stage', 'Banquet pin-spot ambience'],
        emphasis: { 'Stage & Mandap': 1.2, Lighting: 1.22, 'Dining Decoration': 1.15 },
      },
    ];
  }

  // Birthday, Farewell, Other
  return [
    {
      conceptName: 'Warm Candlelit Minimal',
      tagline: 'Intimate linen tablescape, delicate fairy strings & understated elegance',
      styleTier: 'Soft Minimal',
      spendRatio: 0.88,
      themeDescription: `Effortless ${event.eventType.toLowerCase()} styling built around soft layered fabrics, glowing glass jars, minimal balloon/floral clusters, and cosy seating that shines in phone photography.`,
      colorPalette: [
        { name: 'Cream Linen', hex: '#F5F0E6', usage: 'Table runners & drapes' },
        { name: 'Honey Gold', hex: '#E6A64C', usage: 'Balloons & candle holders' },
        { name: 'Deep Navy', hex: '#142B46', usage: 'Welcome easel & menus' },
        { name: 'Soft Aqua', hex: '#8ED6D1', usage: 'Accent ribbons & napkins' },
      ],
      highlights: ['Effortless candid photo lighting', 'Reusable glassware centrepieces', 'Healthy budget buffer retained'],
      emphasis: { Lighting: 1.18, 'Dining Decoration': 1.1, 'Stage & Mandap': 0.85 },
    },
    {
      conceptName: 'Artisan Garden Soirée',
      tagline: 'Playful arch backdrop, fresh botanical touches & curated lounge corners',
      styleTier: 'Curated Aesthetic',
      spendRatio: 0.94,
      themeDescription: 'Layered curved backdrop panels, mixed greenery with pops of accent flowers, custom neon-look quote signage, and warm festoon overhead glow tailored to the celebration.',
      colorPalette: [
        { name: 'Ivory Arch', hex: '#FCF9F4', usage: 'Curved photo backdrop' },
        { name: 'Aqua Mint', hex: '#8ED6D1', usage: 'Secondary panel & cushions' },
        { name: 'Marigold Gold', hex: '#E6A64C', usage: 'Accent blooms & plinths' },
        { name: 'Ocean Slate', hex: '#142B46', usage: 'Custom lettering & trims' },
      ],
      highlights: ['Curved twin-panel hero backdrop', 'Custom memory photo wall', 'Overhead warm glow canopy'],
      emphasis: { 'Backdrop & Props': 1.25, 'Floral Decoration': 1.1, 'Entrance Decoration': 1.05 },
    },
    {
      conceptName: 'Starlight Signature Gala',
      tagline: 'Statement shimmer backdrop, dramatic uplights & elevated lounge mood',
      styleTier: 'Showstopper Night',
      spendRatio: 0.98,
      themeDescription: 'High-drama celebratory styling with shimmering layered backdrop drapery, bold illuminated welcome arch, coordinated banquet tables, and warm-meets-cool theatrical lighting.',
      colorPalette: [
        { name: 'Starlight Navy', hex: '#142B46', usage: 'Shimmer backdrop & seating' },
        { name: 'Champagne Gold', hex: '#E6A64C', usage: 'Arch rings & lighting accents' },
        { name: 'Aqua Glow', hex: '#8ED6D1', usage: 'Rim wash lighting' },
        { name: 'Pearl Cream', hex: '#F5F0E6', usage: 'Dining linens & florals' },
      ],
      highlights: ['Dramatic welcome tunnel arch', 'Statement shimmer photo stage', 'Full evening lighting wash'],
      emphasis: { 'Stage & Mandap': 1.2, Lighting: 1.25, 'Backdrop & Props': 1.12 },
    },
  ];
}

function buildSectionDetails(
  event: DreamspaceEventDoc,
  conceptName: string,
  costs: Record<DreamspaceBudgetCategory, number>,
  styleHint: string
): DreamspaceSectionDetail[] {
  const guests = event.expectedGuests;
  const tables = Math.max(2, Math.ceil(guests / 8));
  return [
    {
      area: 'stage',
      title: event.eventType === 'Wedding' ? 'Stage & Mandap Focal Structure' : 'Main Stage & Hero Framing',
      description: `${styleHint} focal stage tailored for ${event.eventName} inside your ${event.venueType.toLowerCase()}, preserving clear guest sightlines.`,
      materials: ['Modular steel/wood platform framing', 'Layered matte drapery panels', 'Accent lighting wash bars'],
      estimatedQuantities: ['1 focal stage structure', `${Math.max(4, Math.ceil(guests / 40))} framing accents`],
      estimatedCostINR: costs['Stage & Mandap'],
      category: 'Stage & Mandap',
    },
    {
      area: 'entrance',
      title: 'Welcome Entrance & Arrival Frame',
      description: `First-impression arch with crisp event signage, soft pathway cues, and an arrival focal frame echoing "${conceptName}".`,
      materials: ['Freestanding welcome arch', 'Custom printed welcome board', 'Floor runner / warm path lanterns'],
      estimatedQuantities: ['1 grand welcome arch', '1 welcome easel + 6 path markers'],
      estimatedCostINR: costs['Entrance Decoration'],
      category: 'Entrance Decoration',
    },
    {
      area: 'floral',
      title: 'Floral & Foliage Styling',
      description: `Seasonally smart floral compositions matching ${event.preferences.floralPreferences || 'the selected palette'} concentrated at eye-level touchpoints.`,
      materials: ['Fresh local seasonal flowers', 'Reusable silk accent garlands', 'Foliage greens & ceramic/brass vessels'],
      estimatedQuantities: [`${Math.max(16, Math.ceil(guests * 0.28))} garland / bunch sets`],
      estimatedCostINR: costs['Floral Decoration'],
      category: 'Floral Decoration',
    },
    {
      area: 'lighting',
      title: 'Ambient & Focal Lighting Design',
      description: `${event.preferences.lightingStyle || 'Warm layered'} illumination balancing cozy guest tables with crisp photo-friendly stage light.`,
      materials: ['Warm LED uplights', 'Fairy/festoon string canopy', 'Focused stage wash fixtures'],
      estimatedQuantities: [`${Math.max(8, Math.ceil(guests / 15))} uplights`, `${Math.max(8, Math.ceil(guests / 12))} string runs`],
      estimatedCostINR: costs.Lighting,
      category: 'Lighting',
    },
    {
      area: 'seating',
      title: 'Guest Seating & Aisle Styling',
      description: `Coordinated seating presentation for ${guests} guests with accent aisle trims and comfortable VIP/family front framing.`,
      materials: ['Chair covers or ribbon sashes', 'Aisle marker clusters', 'Accent cushions / lounge corner'],
      estimatedQuantities: [`${guests} styled guest seats`, `${Math.max(6, Math.ceil(guests / 25))} aisle markers`],
      estimatedCostINR: costs['Guest Seating'],
      category: 'Guest Seating',
    },
    {
      area: 'dining',
      title: 'Dining & Buffet Decoration',
      description: `Cohesive tablescapes and clean buffet counter skirting tying dining back to the "${conceptName}" palette.`,
      materials: ['Textured table runners', 'Compact centrepieces', 'Buffet fascia drapery & label stands'],
      estimatedQuantities: [`${tables} dressed dining tables`, '2 styled buffet stations'],
      estimatedCostINR: costs['Dining Decoration'],
      category: 'Dining Decoration',
    },
    {
      area: 'backdrop',
      title: 'Photo Backdrop & Custom Props',
      description: 'Dedicated shareable photo zone with layered geometric panels, warm backlighting, and subtle event branding.',
      materials: ['Layered backdrop board/frame', 'Display plinths & props', 'Custom event lettering/signage'],
      estimatedQuantities: ['1 signature photo corner', '3 decorative plinths / prop sets'],
      estimatedCostINR: costs['Backdrop & Props'],
      category: 'Backdrop & Props',
    },
  ];
}

function buildImagePrompts(
  event: DreamspaceEventDoc,
  conceptName: string,
  themeDescription: string,
  palette: DreamspaceColorSwatch[]
): Record<DreamspaceAreaKey, string> {
  const paletteLine = palette.map((c) => `${c.name} (${c.hex})`).join(', ');
  const venueClause = `inside a ${event.indoorOutdoor.toLowerCase()} ${event.venueType.toLowerCase()} in ${event.location}${
    event.venueImages.length > 0
      ? ', strictly preserving the exact architecture, walls, floor, ceiling height, and proportions from the attached venue reference photograph'
      : ''
  }`;
  const baseStyle = `Photorealistic editorial event decoration visualization for "${conceptName}" (${event.eventType}, ${event.expectedGuests} guests, budget-appropriate ₹${event.totalBudget.toLocaleString('en-IN')}). Palette: ${paletteLine}. Theme: ${themeDescription}. Style direction: ${event.preferences.styleDirection}. No text overlays, no watermarks, realistic Indian event craftsmanship.`;

  return {
    stage: `${baseStyle} Wide straight-on view of the main stage / mandap focal structure ${venueClause}.`,
    entrance: `${baseStyle} Eye-level view of the decorated entrance welcome arch and arrival pathway ${venueClause}.`,
    seating: `${baseStyle} Diagonal aisle perspective showing styled guest seating rows/clusters for ${event.expectedGuests} guests looking toward the stage ${venueClause}.`,
    dining: `${baseStyle} Inviting view of the coordinated dining tables, runners, centrepieces, and buffet counter styling ${venueClause}.`,
    lighting_overall: `${baseStyle} Sweeping wide twilight/evening view capturing full ambient lighting, canopy strings, uplights, and overall venue harmony ${venueClause}.`,
  };
}

function resolveThemeSwatches(themeRaw: string): DreamspaceColorSwatch[] | null {
  const key = themeRaw.trim().toLowerCase();
  if (!key || key.includes('surprise me') || key.includes('curated signature')) return null;

  const map: Array<{ match: string[]; palette: DreamspaceColorSwatch[] }> = [
    {
      match: ['royal heritage', 'brass'],
      palette: [
        { name: 'Royal Burgundy', hex: '#941C50', usage: 'Velvet drapes & throne framing' },
        { name: 'Antique Gold', hex: '#C59E5B', usage: 'Mandap pillars, diyas & brassware' },
        { name: 'Ivory Silk', hex: '#FFFCF4', usage: 'Ceiling canopy & table linens' },
        { name: 'Marigold Saffron', hex: '#E6A64C', usage: 'Traditional floral garlands' },
      ],
    },
    {
      match: ['pastel floral', 'pastel'],
      palette: [
        { name: 'Powder Blush', hex: '#F2C6CE', usage: 'Twin-arch backdrop & blooms' },
        { name: 'Ivory Silk', hex: '#FFFCF4', usage: 'Drapes & table runners' },
        { name: 'Lilac Mist', hex: '#D8CFE8', usage: 'Accent florals & napkins' },
        { name: 'Soft Champagne', hex: '#D9BE8A', usage: 'Arch rings & candle holders' },
      ],
    },
    {
      match: ['warm lanterns', 'coastal'],
      palette: [
        { name: 'Ivory Linen', hex: '#F5F0E6', usage: 'Curved backdrop & table drapes' },
        { name: 'Ocean Navy', hex: '#142B46', usage: 'Signage & velvet accents' },
        { name: 'Warm Brass', hex: '#C59E5B', usage: 'Hanging lanterns & frames' },
        { name: 'Driftwood Sand', hex: '#D7C7B7', usage: 'Seating & lounge cushions' },
      ],
    },
    {
      match: ['minimalist modern', 'minimalist'],
      palette: [
        { name: 'Warm White', hex: '#FFFCF4', usage: 'Matte geometric stage panels' },
        { name: 'Charcoal Slate', hex: '#262322', usage: 'Architectural trims & signage' },
        { name: 'Champagne Gold', hex: '#C59E5B', usage: 'Subtle brushed accents' },
        { name: 'Sage Mist', hex: '#AFC0B4', usage: 'Restrained olive & orchid stems' },
      ],
    },
    {
      match: ['garden botanical', 'botanical'],
      palette: [
        { name: 'Ivory Cream', hex: '#FFFCF4', usage: 'Open arch drapery & menus' },
        { name: 'Sage Green', hex: '#7F9C82', usage: 'Lush ferns & foliage runners' },
        { name: 'Soft Blush', hex: '#E8C5C8', usage: 'Garden roses & hydrangeas' },
        { name: 'Muted Gold', hex: '#C59E5B', usage: 'Festoon trims & glass votives' },
      ],
    },
    {
      match: ['twilight courtyard', 'twilight'],
      palette: [
        { name: 'Deep Indigo', hex: '#1B2540', usage: 'Backlit voile panels & runners' },
        { name: 'Warm Amber', hex: '#E6A64C', usage: 'Starlight canopy & tree uplights' },
        { name: 'Pearl Ivory', hex: '#FFFCF4', usage: 'Rajnigandha & floral drapes' },
        { name: 'Burnished Copper', hex: '#B57249', usage: 'Pathway jars & lantern cages' },
      ],
    },
    {
      match: ['campus neon', 'neon'],
      palette: [
        { name: 'Midnight Obsidian', hex: '#14100F', usage: 'Stage wings & photo tunnel' },
        { name: 'Electric Magenta', hex: '#C2256C', usage: 'Neon signage & LED strips' },
        { name: 'Cyan Glow', hex: '#4AC7C4', usage: 'Beam washes & stage risers' },
        { name: 'Warm Amber', hex: '#E6A64C', usage: 'Accent highlights' },
      ],
    },
    {
      match: ['vintage retro', 'retro'],
      palette: [
        { name: 'Antique Cream', hex: '#F6EBD8', usage: 'Pleated drapes & table linen' },
        { name: 'Terracotta Rust', hex: '#B55B40', usage: 'Floral roses & props' },
        { name: 'Mustard Gold', hex: '#D4A13E', usage: 'Filament bulbs & retro frames' },
        { name: 'Espresso Brown', hex: '#3E2E26', usage: 'Wooden arch & vinyl wall' },
      ],
    },
    {
      match: ['black & gold', 'luxury black'],
      palette: [
        { name: 'Obsidian Black', hex: '#14100F', usage: 'Monolith backdrop & runners' },
        { name: 'Champagne Gold', hex: '#C59E5B', usage: 'Brushed arches & chandeliers' },
        { name: 'Ivory Pearl', hex: '#FFFCF4', usage: 'Calla lilies & linen napkins' },
        { name: 'Smoked Bronze', hex: '#6E5A44', usage: 'Pin-spot accents & plinths' },
      ],
    },
    {
      match: ['traditional cultural', 'cultural'],
      palette: [
        { name: 'Kumkum Red', hex: '#9E2A2B', usage: 'Carved pillars & silk accents' },
        { name: 'Turmeric Gold', hex: '#E2A72E', usage: 'Marigold torans & deepams' },
        { name: 'Banana Leaf', hex: '#4F7744', usage: 'Fresh mango-leaf & foliage walls' },
        { name: 'Ivory Cream', hex: '#FFFCF4', usage: 'Canopy & jasmine strands' },
      ],
    },
    {
      match: ['boho candlelit', 'boho'],
      palette: [
        { name: 'Sand Linen', hex: '#EFE4D3', usage: 'Macramé arch & low lounge rugs' },
        { name: 'Warm Terracotta', hex: '#C06E52', usage: 'Vases, poufs & dried blooms' },
        { name: 'Blush Clay', hex: '#DFB6A8', usage: 'Accent drapes & candles' },
        { name: 'Sage Olive', hex: '#8FA086', usage: 'Eucalyptus & dried palms' },
      ],
    },
    {
      match: ['ivory silk', 'burgundy'],
      palette: [
        { name: 'Ivory Silk', hex: '#FFFCF4', usage: 'Draped arch & table linens' },
        { name: 'Royal Burgundy', hex: '#941C50', usage: 'Focal floral swags & velvet' },
        { name: 'Antique Gold', hex: '#C59E5B', usage: 'Brass lanterns & frames' },
        { name: 'Soft Blush', hex: '#F7E8EE', usage: 'Layered napkins & highlights' },
      ],
    },
  ];

  const found = map.find((entry) => entry.match.some((m) => key.includes(m)));
  return found ? found.palette : null;
}

function buildDeterministicConcepts(event: DreamspaceEventDoc): DreamspaceConceptDoc[] {
  const templates = getEventPaletteTemplates(event);
  const chosenTheme = event.preferences.theme?.trim() || '';
  const themeSwatches = resolveThemeSwatches(chosenTheme);
  const hasSpecificTheme = Boolean(
    chosenTheme && !chosenTheme.toLowerCase().includes('surprise me')
  );
  const tierLabels = ['Refined', 'Signature', 'Statement'];
  const now = new Date().toISOString();

  return templates.map((tpl, idx) => {
    const rawCosts: Partial<Record<DreamspaceBudgetCategory, number>> = {};
    for (const alloc of event.budgetPlan.allocations) {
      const mult = tpl.emphasis[alloc.category] ?? 1;
      rawCosts[alloc.category] = Math.round(alloc.allocatedAmount * mult);
    }
    const { estimatedCosts, budgetTotal, remainingBudget } = enforceBudgetOnCosts(
      rawCosts,
      event.totalBudget,
      event.budgetPlan,
      tpl.spendRatio
    );
    const conceptName = hasSpecificTheme
      ? `${chosenTheme} — ${tierLabels[idx] || 'Custom'} ${event.eventType === 'Other' ? 'Edition' : event.eventType}`
      : tpl.conceptName;
    const activePalette = themeSwatches || tpl.colorPalette;
    const themeDescription = hasSpecificTheme
      ? `${chosenTheme} styling crafted specifically for ${event.eventName} (${event.eventType}). ${event.preferences.stageBackdrop || tpl.themeDescription} ${
          event.preferences.lightingStyle ? `Lighting features ${event.preferences.lightingStyle.toLowerCase()}.` : ''
        }`.trim()
      : tpl.themeDescription;
    const highlights = hasSpecificTheme
      ? [
          `${chosenTheme} ${event.preferences.styleDirection.toLowerCase()} focal styling`,
          event.preferences.floralPreferences
            ? `Florals: ${event.preferences.floralPreferences}`
            : tpl.highlights[1],
          tpl.highlights[2] || `Strictly within ₹${event.totalBudget.toLocaleString('en-IN')}`,
        ]
      : tpl.highlights;

    const sections = buildSectionDetails(event, conceptName, estimatedCosts, tpl.styleTier);
    const quantities: Record<string, string> = {};
    for (const mq of event.budgetPlan.materialQuantities) {
      quantities[mq.item] = mq.quantity;
    }
    const materials = Array.from(new Set(sections.flatMap((s) => s.materials)));

    return {
      conceptId: makeId('dsc'),
      dreamspaceEventId: event.id,
      ownerId: event.ownerId,
      orderIndex: idx,
      conceptName,
      tagline: hasSpecificTheme
        ? `${tpl.styleTier} interpretation of ${chosenTheme} for ${event.expectedGuests} guests`
        : tpl.tagline,
      themeDescription,
      styleTier: tpl.styleTier,
      generationMode: 'demo',
      colorPalette: activePalette,
      highlights,
      decorationSections: sections,
      materials,
      estimatedQuantities: quantities,
      estimatedCosts,
      budgetTotal,
      remainingBudget,
      imageGenerationPrompts: buildImagePrompts(event, conceptName, themeDescription, activePalette),
      videoStoryboard: buildDefaultStoryboard(event, conceptName, themeDescription),
      images: buildInitialPreviewImages(event, idx, conceptName, themeDescription),
      video: {
        status: 'idle',
        mode: 'none',
        labelText: 'Walkthrough not generated yet',
        updatedAt: now,
      },
      selected: idx === 0,
      activeVersionIndex: 0,
      disclaimer: BUDGET_DISCLAIMER,
      createdAt: now,
      updatedAt: now,
    };
  });
}

const CONCEPTS_SCHEMA = {
  type: 'object',
  properties: {
    concepts: {
      type: 'array',
      minItems: 3,
      maxItems: 3,
      items: {
        type: 'object',
        properties: {
          concept_name: { type: 'string' },
          tagline: { type: 'string' },
          style_tier: { type: 'string' },
          theme_description: { type: 'string' },
          colour_palette: {
            type: 'array',
            minItems: 3,
            maxItems: 5,
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                hex: { type: 'string' },
                usage: { type: 'string' },
              },
              required: ['name', 'hex', 'usage'],
            },
          },
          highlights: { type: 'array', items: { type: 'string' }, minItems: 3, maxItems: 5 },
          spend_ratio: { type: 'number' },
          category_costs: {
            type: 'object',
            properties: Object.fromEntries(
              BUDGET_CATEGORIES.map((c) => [c, { type: 'number' }])
            ),
            required: BUDGET_CATEGORIES,
          },
          section_notes: {
            type: 'object',
            properties: {
              stage: { type: 'string' },
              entrance: { type: 'string' },
              floral: { type: 'string' },
              lighting: { type: 'string' },
              seating: { type: 'string' },
              dining: { type: 'string' },
              backdrop: { type: 'string' },
            },
            required: ['stage', 'entrance', 'floral', 'lighting', 'seating', 'dining', 'backdrop'],
          },
          key_materials: { type: 'array', items: { type: 'string' }, minItems: 5, maxItems: 14 },
        },
        required: [
          'concept_name',
          'tagline',
          'style_tier',
          'theme_description',
          'colour_palette',
          'highlights',
          'spend_ratio',
          'category_costs',
          'section_notes',
          'key_materials',
        ],
      },
    },
  },
  required: ['concepts'],
};

interface AiConceptPayload {
  concept_name: string;
  tagline: string;
  style_tier: string;
  theme_description: string;
  colour_palette: Array<{ name: string; hex: string; usage: string }>;
  highlights: string[];
  spend_ratio: number;
  category_costs: Record<DreamspaceBudgetCategory, number>;
  section_notes: Record<'stage' | 'entrance' | 'floral' | 'lighting' | 'seating' | 'dining' | 'backdrop', string>;
  key_materials: string[];
}

export async function generateThreeDecorConcepts(
  event: DreamspaceEventDoc
): Promise<{ concepts: DreamspaceConceptDoc[]; mode: 'live' | 'demo'; notice?: string }> {
  const ai = getAiClient();
  const hasGroq = isGroqConfigured();
  let created: DreamspaceConceptDoc[] = [];
  let mode: 'live' | 'demo' = 'demo';
  let notice: string | undefined;

  const systemInstruction =
    'You are DreamSpace AI, an expert Indian event scenographer and budget-aware spatial decorator. Always return valid JSON strictly matching the schema. Adapt concepts authentically to the event type.';

  const prompt = [
    `Design EXACTLY 3 genuinely distinct event decoration concepts for this event:`,
    `- Event Name: ${event.eventName}`,
    `- Event Type: ${event.eventType} (IMPORTANT: adapt names & aesthetics specifically to ${event.eventType}, NOT generic wedding themes unless it is a wedding)`,
    `- Date: ${event.eventDate}`,
    `- Location: ${event.location}`,
    `- Expected Guests: ${event.expectedGuests}`,
    `- Total Decor Budget (HARD CAP, INR): ₹${event.totalBudget.toLocaleString('en-IN')}`,
    `- Venue Type: ${event.venueType} (${event.indoorOutdoor})`,
    event.venueDimensions
      ? `- Venue Dimensions: ${event.venueDimensions.lengthFt || '?'}ft L × ${event.venueDimensions.widthFt || '?'}ft W × ${event.venueDimensions.heightFt || '?'}ft H`
      : '- Venue Dimensions: Not provided',
    `- Preferred Theme: ${event.preferences.theme || 'Open to best fit'}`,
    `- Preferred Colours: ${event.preferences.colors || 'Open to cohesive palette'}`,
    `- Floral Preferences: ${event.preferences.floralPreferences || 'Event-appropriate'}`,
    `- Lighting Style: ${event.preferences.lightingStyle || 'Warm atmospheric'}`,
    `- Stage / Backdrop Preference: ${event.preferences.stageBackdrop || 'Balanced focal framing'}`,
    `- Style Direction: ${event.preferences.styleDirection}`,
    event.preferences.additionalInstructions ? `- Extra Notes: ${event.preferences.additionalInstructions}` : '',
    `Baseline category allocations from backend budget engine (INR):`,
    ...event.budgetPlan.allocations.map(
      (a) => `  • ${a.category}: ₹${a.allocatedAmount.toLocaleString('en-IN')}${a.capAmount ? ` (CAP ₹${a.capAmount.toLocaleString('en-IN')})` : ''}`
    ),
    `Requirements:`,
    `1. Concept 1 should be budget-smart minimal (~86-90% of budget).`,
    `2. Concept 2 should be balanced signature styling (~92-95% of budget).`,
    `3. Concept 3 should be bold/rich statement styling (~95-98% of budget).`,
    `4. Every concept must fit STRICTLY under ₹${event.totalBudget.toLocaleString('en-IN')}.`,
    `5. Do NOT claim estimates are guaranteed vendor quotes.`,
  ]
    .filter(Boolean)
    .join('\n');

  let parsed: { concepts?: AiConceptPayload[] } | null = null;
  let usedProvider = '';

  if (hasGroq) {
    try {
      parsed = await callGroqStructuredJson<{ concepts?: AiConceptPayload[] }>(
        systemInstruction,
        prompt,
        CONCEPTS_SCHEMA
      );
      usedProvider = 'Groq AI';
    } catch {
      parsed = null;
    }
  }

  if (!parsed && ai) {
    try {
      const interaction = await ai.interactions.create({
        model: TEXT_MODEL,
        system_instruction: systemInstruction,
        input: prompt,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: CONCEPTS_SCHEMA,
        },
      });
      const rawText = interaction.output_text?.trim() || '';
      parsed = JSON.parse(rawText) as { concepts?: AiConceptPayload[] };
      usedProvider = 'Gemini AI';
    } catch {
      parsed = null;
    }
  }

  if (parsed && Array.isArray(parsed.concepts) && parsed.concepts.length === 3) {
    const now = new Date().toISOString();
    created = parsed.concepts.map((item, idx) => {
      const ratio = Number.isFinite(item.spend_ratio) ? Math.min(0.98, Math.max(0.75, item.spend_ratio)) : 0.93;
      const { estimatedCosts, budgetTotal, remainingBudget } = enforceBudgetOnCosts(
        item.category_costs || {},
        event.totalBudget,
        event.budgetPlan,
        ratio
      );
      const palette: DreamspaceColorSwatch[] = (item.colour_palette || []).slice(0, 5).map((sw) => ({
        name: String(sw.name || 'Accent'),
        hex: /^#[0-9a-fA-F]{6}$/.test(String(sw.hex || '')) ? sw.hex : '#142B46',
        usage: String(sw.usage || 'Decor accent'),
      }));
      const baseSections = buildSectionDetails(event, item.concept_name, estimatedCosts, item.style_tier);
      const sections = baseSections.map((sec) => ({
        ...sec,
        description: item.section_notes?.[sec.area] || sec.description,
      }));
      const quantities: Record<string, string> = {};
      for (const mq of event.budgetPlan.materialQuantities) {
        quantities[mq.item] = mq.quantity;
      }

      return {
        conceptId: makeId('dsc'),
        dreamspaceEventId: event.id,
        ownerId: event.ownerId,
        orderIndex: idx,
        conceptName: String(item.concept_name || `Concept ${idx + 1}`).slice(0, 80),
        tagline: String(item.tagline || '').slice(0, 140),
        themeDescription: String(item.theme_description || '').slice(0, 420),
        styleTier: String(item.style_tier || 'Curated').slice(0, 40),
        generationMode: 'live',
        colorPalette: palette.length >= 3 ? palette : getEventPaletteTemplates(event)[idx].colorPalette,
        highlights: Array.isArray(item.highlights) ? item.highlights.slice(0, 5).map(String) : [],
        decorationSections: sections,
        materials: Array.isArray(item.key_materials) ? item.key_materials.slice(0, 14).map(String) : [],
        estimatedQuantities: quantities,
        estimatedCosts,
        budgetTotal,
        remainingBudget,
        imageGenerationPrompts: buildImagePrompts(event, item.concept_name, item.theme_description, palette),
        videoStoryboard: buildDefaultStoryboard(event, item.concept_name, item.theme_description),
        images: buildInitialPreviewImages(event, idx, item.concept_name, item.theme_description),
        video: {
          status: 'idle',
          mode: 'none',
          labelText: 'Walkthrough not generated yet',
          updatedAt: now,
        },
        selected: idx === 0,
        activeVersionIndex: 0,
        disclaimer: BUDGET_DISCLAIMER,
        createdAt: now,
        updatedAt: now,
      };
    });
    mode = 'live';
    notice = `Generated 3 custom budget-validated decor concepts via ${usedProvider}.`;
  } else {
    notice =
      'Generated 3 budget-validated decor concepts matched to your theme and event details (smart template mode).';
    created = buildDeterministicConcepts(event);
    mode = 'demo';
  }

  // Persist replacing previous concepts for this DreamSpace event
  const { dreamspaceConcepts, dreamspaceVersions, dreamspaceEvents } = await getCollections();
  const prevConcepts = await dreamspaceConcepts
    .find({ dreamspaceEventId: event.id }, { projection: { _id: 0, conceptId: 1 } })
    .toArray();
  const prevConceptIds = prevConcepts.map((c) => c.conceptId);
  await dreamspaceConcepts.deleteMany({ dreamspaceEventId: event.id });
  if (prevConceptIds.length > 0) {
    await dreamspaceVersions.deleteMany({ conceptId: { $in: prevConceptIds } });
  }
  if (created.length > 0) {
    await dreamspaceConcepts.insertMany(created.map((c) => ({ ...c })));
  }

  await dreamspaceEvents.updateOne(
    { id: event.id },
    {
      $set: {
        selectedConceptId: created[0]?.conceptId,
        updatedAt: new Date().toISOString(),
      },
    }
  );

  for (const concept of created) {
    await createInitialVersionIfMissing(concept);
  }

  return {
    concepts: created.map(hydrateConceptUrls),
    mode,
    notice,
  };
}

export async function listConceptsForEvent(
  eventId: string,
  userId: string,
  role: string
): Promise<DreamspaceConceptDoc[]> {
  const { dreamspaceEvents, dreamspaceConcepts } = await getCollections();
  const event = await dreamspaceEvents.findOne({ id: eventId }, { projection: { _id: 0 } });
  if (!event || (event.ownerId !== userId && role !== 'admin')) {
    throw new Error('DreamSpace event not found.');
  }
  const usedByArea: Record<DreamspaceAreaKey, Set<string>> = {
    stage: new Set<string>(),
    entrance: new Set<string>(),
    seating: new Set<string>(),
    dining: new Set<string>(),
    lighting_overall: new Set<string>(),
  };

  const concepts = await dreamspaceConcepts
    .find({ dreamspaceEventId: eventId }, { projection: { _id: 0 } })
    .sort({ orderIndex: 1 })
    .toArray();

  return concepts.map((concept) => {
    const hydrated = hydrateConceptUrls(concept);
    const fallback = buildInitialPreviewImages(
      event,
      hydrated.orderIndex,
      hydrated.conceptName,
      hydrated.themeDescription,
      usedByArea
    );
    const images = { ...hydrated.images };
    for (const area of AREA_ORDER) {
      const current = images[area];
      const isLive = current?.mode === 'live' && Boolean(current?.url);
      const isCustomDemoEdit =
        current?.mode === 'demo' &&
        Boolean(current?.labelText?.includes('Custom area edit')) &&
        Boolean(current?.url);
      if (!isLive && !isCustomDemoEdit) {
        images[area] = fallback[area];
      } else if (current?.url) {
        usedByArea[area].add(current.url);
      }
    }
    return { ...hydrated, images };
  });
}

export async function selectConcept(
  conceptId: string,
  userId: string,
  role: string
): Promise<DreamspaceConceptDoc> {
  const { dreamspaceConcepts, dreamspaceEvents } = await getCollections();
  const target = await dreamspaceConcepts.findOne({ conceptId }, { projection: { _id: 0 } });
  if (!target || (target.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const now = new Date().toISOString();
  await dreamspaceConcepts.updateMany(
    { dreamspaceEventId: target.dreamspaceEventId },
    { $set: { selected: false, updatedAt: now } }
  );
  await dreamspaceConcepts.updateOne(
    { conceptId },
    { $set: { selected: true, updatedAt: now } }
  );
  await dreamspaceEvents.updateOne(
    { id: target.dreamspaceEventId },
    { $set: { selectedConceptId: conceptId, updatedAt: now } }
  );
  target.selected = true;
  target.updatedAt = now;
  return hydrateConceptUrls(target);
}
