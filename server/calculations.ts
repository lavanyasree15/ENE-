import type { BudgetAllocationItem, BudgetPlanDoc, EventCategory } from './types.ts';

const CATEGORY_SPLITS: Record<
  EventCategory,
  Array<{ category: BudgetAllocationItem['category']; pct: number; tip: string }>
> = {
  Wedding: [
    { category: 'Venue', pct: 26, tip: 'Prioritize indoor-outdoor courtyards with built-in rain cover.' },
    { category: 'Food & Catering', pct: 32, tip: 'Offer curated seasonal stations to keep quality high and waste low.' },
    { category: 'Decoration', pct: 18, tip: 'Reuse ceremony florals and drapery across the reception stage.' },
    { category: 'Entertainment', pct: 9, tip: 'Pair live acoustic sets at dusk with a DJ for the late reception.' },
    { category: 'Photography', pct: 10, tip: 'Reserve golden-hour portraits 45 minutes prior to guest arrival.' },
    { category: 'Miscellaneous', pct: 5, tip: 'Hold buffer for valet, permits, and welcome refreshments.' },
  ],
  'College Fest': [
    { category: 'Venue', pct: 18, tip: 'Negotiate campus auditorium slots and outdoor power distribution early.' },
    { category: 'Food & Catering', pct: 22, tip: 'Coordinate combo meal coupons or student-run food stalls.' },
    { category: 'Decoration', pct: 15, tip: 'Use bold lighting washes and modular backdrop banners for high impact.' },
    { category: 'Entertainment', pct: 28, tip: 'Allocate top share to headline sound, stage truss, and artist riders.' },
    { category: 'Photography', pct: 8, tip: 'Book a dedicated reels crew alongside still photography for campus hype.' },
    { category: 'Miscellaneous', pct: 9, tip: 'Reserve for ID lanyards, security, first aid, and generator backup.' },
  ],
  Birthday: [
    { category: 'Venue', pct: 22, tip: 'Book private rooftops or garden lounges with flexible curfew hours.' },
    { category: 'Food & Catering', pct: 34, tip: 'Include a signature custom cake plus crowd-pleasing grazing boards.' },
    { category: 'Decoration', pct: 19, tip: 'Focus spend on one focal tablescape and warm candle or pendant lighting.' },
    { category: 'Entertainment', pct: 12, tip: 'Curate a personalized playlist, trivia card game, or acoustic trio.' },
    { category: 'Photography', pct: 8, tip: 'Pair a documentary photographer with instant print guestbooks.' },
    { category: 'Miscellaneous', pct: 5, tip: 'Cover thoughtful favors, printed menus, and transport.' },
  ],
  Workshop: [
    { category: 'Venue', pct: 26, tip: 'Pick bright rooms with modular tables, power strips, and whiteboard access.' },
    { category: 'Food & Catering', pct: 24, tip: 'Keep sessions sharp with coffee/tea breaks and easy working lunches.' },
    { category: 'Decoration', pct: 8, tip: 'Focus on clean directional signage, facilitator backdrops, and table tents.' },
    { category: 'Entertainment', pct: 12, tip: 'Budget for hands-on kits, projector rigs, and wireless lapel mics.' },
    { category: 'Photography', pct: 8, tip: 'Capture group demos and short testimonial clips for future editions.' },
    { category: 'Miscellaneous', pct: 22, tip: 'Reserve for workbooks, certificates, name badges, and printed handouts.' },
  ],
  'Corporate Event': [
    { category: 'Venue', pct: 28, tip: 'Confirm high-speed Wi-Fi, breakout rooms, and accessible loading docks.' },
    { category: 'Food & Catering', pct: 28, tip: 'Keep lunch light and energize breaks with artisanal coffee service.' },
    { category: 'Decoration', pct: 10, tip: 'Invest in crisp stage signage and branded directional wayfinding.' },
    { category: 'Entertainment', pct: 14, tip: 'Book an engaging keynote AV setup and networking mixer ambience.' },
    { category: 'Photography', pct: 10, tip: 'Capture headshots, keynote highlights, and same-day press stills.' },
    { category: 'Miscellaneous', pct: 10, tip: 'Hold buffer for badges, AV spares, and speaker travel.' },
  ],
  'Farewell Party': [
    { category: 'Venue', pct: 20, tip: 'Look for open courtyards or campus halls accommodating photo corners.' },
    { category: 'Food & Catering', pct: 30, tip: 'Mix mocktail bars with easy shareable starters and buffet mains.' },
    { category: 'Decoration', pct: 17, tip: 'Build memory walls, polaroid timelines, and warm Edison bulb canopies.' },
    { category: 'Entertainment', pct: 19, tip: 'Balance superlative awards, nostalgic videos, and open-floor DJ sets.' },
    { category: 'Photography', pct: 9, tip: 'Guarantee group batch photos before sunset lighting fades.' },
    { category: 'Miscellaneous', pct: 5, tip: 'Budget for keepsake mementos, sashes, and printed tribute booklets.' },
  ],
  Conference: [
    { category: 'Venue', pct: 30, tip: 'Audit seating sightlines and microphone acoustics across all tiers.' },
    { category: 'Food & Catering', pct: 26, tip: 'Run parallel buffet lines to avoid session turnaround delays.' },
    { category: 'Decoration', pct: 9, tip: 'Clean architectural backdrop with legible lower-third projection zones.' },
    { category: 'Entertainment', pct: 15, tip: 'Include LED wall rental, dual wireless mics, and livestream capture.' },
    { category: 'Photography', pct: 9, tip: 'Deliver highlight clips for next-day attendee recaps.' },
    { category: 'Miscellaneous', pct: 11, tip: 'Plan for registration tablets, lanyards, signage, and tech standby.' },
  ],
  'Cultural Gala': [
    { category: 'Venue', pct: 24, tip: 'Favor heritage halls or coastal terraces with natural acoustics.' },
    { category: 'Food & Catering', pct: 29, tip: 'Design a regional tasting menu telling a cultural story.' },
    { category: 'Decoration', pct: 19, tip: 'Highlight brass accents, woven textiles, and warm lantern clusters.' },
    { category: 'Entertainment', pct: 15, tip: 'Alternate live classical performances with celebratory ensemble acts.' },
    { category: 'Photography', pct: 8, tip: 'Capture candid audience emotion and craftsmanship details.' },
    { category: 'Miscellaneous', pct: 5, tip: 'Green room hospitality, printed programs, and guest escorts.' },
  ],
  Celebration: [
    { category: 'Venue', pct: 24, tip: 'Pick a flexible space allowing custom lighting and layout flow.' },
    { category: 'Food & Catering', pct: 30, tip: 'Plan vegetarian and vegan options upfront to simplify catering.' },
    { category: 'Decoration', pct: 17, tip: 'Anchor the room with a cohesive 3-color palette and soft uplighting.' },
    { category: 'Entertainment', pct: 14, tip: 'Match music tempo to arrival, dinner, and peak celebration hours.' },
    { category: 'Photography', pct: 9, tip: 'Brief photographers on key family or team moments beforehand.' },
    { category: 'Miscellaneous', pct: 6, tip: 'Keep a small reserve for last-minute guest additions.' },
  ],
};

export function calculateBudgetPlan(params: {
  eventId: string;
  category: EventCategory;
  totalBudget: number;
  expectedGuests: number;
  actualOverrides?: Partial<Record<BudgetAllocationItem['category'], number>>;
  percentageOverrides?: Partial<Record<BudgetAllocationItem['category'], number>>;
  existingActuals?: Partial<Record<BudgetAllocationItem['category'], number>>;
}): BudgetPlanDoc {
  const safeBudget = Math.max(5000, Math.round(Number(params.totalBudget) || 0));
  const safeGuests = Math.max(1, Math.round(Number(params.expectedGuests) || 1));
  const baseSplits = CATEGORY_SPLITS[params.category] ?? CATEGORY_SPLITS.Celebration;

  const rawPcts = baseSplits.map((item) => {
    const override = params.percentageOverrides?.[item.category];
    return typeof override === 'number' && Number.isFinite(override) && override >= 0
      ? override
      : item.pct;
  });
  const totalPct = rawPcts.reduce((sum, v) => sum + v, 0) || 100;

  const allocations: BudgetAllocationItem[] = baseSplits.map((item, idx) => {
    const normalizedPct = Math.round((rawPcts[idx] / totalPct) * 1000) / 10;
    const plannedAmount = Math.round((safeBudget * rawPcts[idx]) / totalPct);
    const actualAmount = Math.max(
      0,
      Math.round(
        params.actualOverrides?.[item.category] ??
          params.existingActuals?.[item.category] ??
          0
      )
    );
    return {
      category: item.category,
      percentage: normalizedPct,
      plannedAmount,
      actualAmount,
      recommendation: item.tip,
    };
  });

  // Ensure exact estimated sum matches raw override-driven totals
  const estimatedTotal = allocations.reduce((sum, a) => sum + a.plannedAmount, 0);
  const actualTotal = allocations.reduce((sum, a) => sum + a.actualAmount, 0);
  const effectiveMax = Math.max(estimatedTotal, actualTotal);
  const isOverBudget = actualTotal > safeBudget || estimatedTotal > safeBudget;
  const overBy = Math.max(0, effectiveMax - safeBudget);
  const perGuestCost = Math.round(safeBudget / safeGuests);

  const notes: string[] = [];
  if (perGuestCost < 600) {
    notes.push('Tight per-guest budget: consider college/community venue waivers and buffet or box catering.');
  } else if (perGuestCost < 1800) {
    notes.push('Balanced mid-tier budget: prioritize food quality and signature lighting over heavy florals.');
  } else {
    notes.push('Premium per-guest allowance: space for bespoke dining, live ensembles, and editorial media.');
  }

  if (actualTotal > safeBudget) {
    notes.push(`Actual spending exceeds your budget by ₹${(actualTotal - safeBudget).toLocaleString('en-IN')}. Review high-variance categories.`);
  } else if (actualTotal > 0 && actualTotal >= safeBudget * 0.85) {
    notes.push('Actual commitments have crossed 85% of your total budget. Protect your Miscellaneous reserve.');
  }

  if (safeGuests > 250) {
    notes.push('High guest volume: negotiate per-plate discounts and allocate extra entry check-in volunteers.');
  }

  return {
    eventId: params.eventId,
    totalBudget: safeBudget,
    estimatedTotal,
    actualTotal,
    perGuestCost,
    isOverBudget,
    overBy,
    allocations,
    notes,
    updatedAt: new Date().toISOString(),
  };
}

export interface SimulationInput {
  baseGuests: number;
  baseBudget: number;
  baseVenueCapacity: number;
  baseDate: string;
  baseResources: number;
  newGuests: number;
  newBudget: number;
  newVenueCapacity: number;
  newDate: string;
  newResources: number;
}

export interface SimulationMetrics {
  guests: number;
  budget: number;
  perGuestBudget: number;
  foodPlates: number;
  foodKgEstimate: number;
  beveragesLiters: number;
  tablesOf8: number;
  chairsNeeded: number;
  venueUtilizationPct: number;
  venueStatus: 'Comfortable' | 'Near Capacity' | 'Over Capacity';
  staffRecommended: number;
  parkingSlots: number;
  scheduleBufferMinutes: number;
  setupLeadHours: number;
}

function computeSnapshot(
  guests: number,
  budget: number,
  venueCapacity: number,
  resources: number
): SimulationMetrics {
  const safeGuests = Math.max(10, Math.round(guests));
  const safeBudget = Math.max(5000, Math.round(budget));
  const safeCap = Math.max(20, Math.round(venueCapacity));
  const safeRes = Math.max(2, Math.round(resources));

  const foodPlates = Math.ceil(safeGuests * 1.12); // 12% buffer
  const foodKgEstimate = Math.ceil(safeGuests * 0.65);
  const beveragesLiters = Math.ceil(safeGuests * 0.9);
  const tablesOf8 = Math.ceil(safeGuests / 8);
  const chairsNeeded = Math.ceil(safeGuests * 1.05);
  const venueUtilizationPct = Math.round((safeGuests / safeCap) * 100);
  const venueStatus: SimulationMetrics['venueStatus'] =
    venueUtilizationPct > 100 ? 'Over Capacity' : venueUtilizationPct >= 85 ? 'Near Capacity' : 'Comfortable';
  const staffRecommended = Math.max(4, Math.ceil(safeGuests / 22));
  const parkingSlots = Math.ceil(safeGuests / 3.2);
  const scheduleBufferMinutes = safeGuests > 250 ? 45 : safeGuests > 120 ? 30 : 20;
  const setupLeadHours = Math.max(2, Math.round((tablesOf8 / safeRes) * 1.6 * 10) / 10);

  return {
    guests: safeGuests,
    budget: safeBudget,
    perGuestBudget: Math.round(safeBudget / safeGuests),
    foodPlates,
    foodKgEstimate,
    beveragesLiters,
    tablesOf8,
    chairsNeeded,
    venueUtilizationPct,
    venueStatus,
    staffRecommended,
    parkingSlots,
    scheduleBufferMinutes,
    setupLeadHours,
  };
}

export function runWhatIfSimulation(input: SimulationInput) {
  const before = computeSnapshot(input.baseGuests, input.baseBudget, input.baseVenueCapacity, input.baseResources);
  const after = computeSnapshot(input.newGuests, input.newBudget, input.newVenueCapacity, input.newResources);

  const warnings: string[] = [];
  if (after.venueUtilizationPct > 100) {
    warnings.push(`Guest count exceeds venue capacity by ${after.guests - input.newVenueCapacity} seats. Upgrade venue or add overflow lounge.`);
  }
  if (after.perGuestBudget < before.perGuestBudget * 0.8) {
    warnings.push(`Per-guest budget dropped from ₹${before.perGuestBudget.toLocaleString('en-IN')} to ₹${after.perGuestBudget.toLocaleString('en-IN')}. Trim decor or switch menu tier.`);
  }
  if (after.staffRecommended > input.newResources) {
    warnings.push(`Recommended crew is ${after.staffRecommended} staff members, which is ${after.staffRecommended - input.newResources} above available resources.`);
  }
  if (input.newDate && input.baseDate && input.newDate !== input.baseDate) {
    warnings.push(`Date shift from ${input.baseDate} to ${input.newDate}: re-verify venue hold, photographer, and caterer availability immediately.`);
  }

  return {
    before,
    after,
    deltas: {
      guests: after.guests - before.guests,
      budget: after.budget - before.budget,
      perGuestBudget: after.perGuestBudget - before.perGuestBudget,
      foodPlates: after.foodPlates - before.foodPlates,
      tablesOf8: after.tablesOf8 - before.tablesOf8,
      staffRecommended: after.staffRecommended - before.staffRecommended,
      setupLeadHours: Math.round((after.setupLeadHours - before.setupLeadHours) * 10) / 10,
    },
    warnings,
    recommendations: [
      after.foodPlates > before.foodPlates
        ? `Order ${after.foodPlates - before.foodPlates} extra plated portions and ${after.beveragesLiters - before.beveragesLiters}L additional beverages.`
        : `Food order scales down by ${before.foodPlates - after.foodPlates} plates, freeing approximately ₹${Math.round((before.foodPlates - after.foodPlates) * Math.min(600, after.perGuestBudget * 0.3)).toLocaleString('en-IN')}.`,
      `Allow ${after.setupLeadHours} hours for ${after.tablesOf8} banquet tables with ${input.newResources} crew members on site.`,
      `Keep a ${after.scheduleBufferMinutes}-minute turnover buffer between main seating and stage programming.`,
    ],
  };
}
