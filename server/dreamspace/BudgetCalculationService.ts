import type {
  DreamspaceBudgetAllocation,
  DreamspaceBudgetCategory,
  DreamspaceBudgetPlan,
  DreamspaceCategoryCapMap,
  DreamspaceEventType,
  DreamspaceMaterialQuantity,
  DreamspaceVenueType,
} from '../types.ts';

export const BUDGET_CATEGORIES: DreamspaceBudgetCategory[] = [
  'Stage & Mandap',
  'Entrance Decoration',
  'Floral Decoration',
  'Lighting',
  'Guest Seating',
  'Dining Decoration',
  'Backdrop & Props',
  'Installation & Labour',
  'Transportation',
  'Contingency',
];

export const BUDGET_DISCLAIMER =
  'All figures are planning estimates based on typical Indian event decoration cost ratios — not guaranteed vendor quotations. Confirm actual pricing, taxes, and availability with local decorators.';

const EVENT_WEIGHT_PROFILES: Record<DreamspaceEventType, Record<DreamspaceBudgetCategory, number>> = {
  Wedding: {
    'Stage & Mandap': 22,
    'Entrance Decoration': 10,
    'Floral Decoration': 16,
    Lighting: 10,
    'Guest Seating': 9,
    'Dining Decoration': 8,
    'Backdrop & Props': 8,
    'Installation & Labour': 7,
    Transportation: 4,
    Contingency: 6,
  },
  Engagement: {
    'Stage & Mandap': 20,
    'Entrance Decoration': 10,
    'Floral Decoration': 15,
    Lighting: 11,
    'Guest Seating': 10,
    'Dining Decoration': 8,
    'Backdrop & Props': 9,
    'Installation & Labour': 7,
    Transportation: 4,
    Contingency: 6,
  },
  Birthday: {
    'Stage & Mandap': 16,
    'Entrance Decoration': 11,
    'Floral Decoration': 10,
    Lighting: 11,
    'Guest Seating': 10,
    'Dining Decoration': 10,
    'Backdrop & Props': 15,
    'Installation & Labour': 7,
    Transportation: 4,
    Contingency: 6,
  },
  'College Fest': {
    'Stage & Mandap': 24,
    'Entrance Decoration': 10,
    'Floral Decoration': 4,
    Lighting: 18,
    'Guest Seating': 9,
    'Dining Decoration': 5,
    'Backdrop & Props': 13,
    'Installation & Labour': 7,
    Transportation: 4,
    Contingency: 6,
  },
  Farewell: {
    'Stage & Mandap': 18,
    'Entrance Decoration': 10,
    'Floral Decoration': 8,
    Lighting: 14,
    'Guest Seating': 10,
    'Dining Decoration': 9,
    'Backdrop & Props': 14,
    'Installation & Labour': 7,
    Transportation: 4,
    Contingency: 6,
  },
  'Corporate Event': {
    'Stage & Mandap': 22,
    'Entrance Decoration': 9,
    'Floral Decoration': 5,
    Lighting: 15,
    'Guest Seating': 12,
    'Dining Decoration': 8,
    'Backdrop & Props': 12,
    'Installation & Labour': 7,
    Transportation: 4,
    Contingency: 6,
  },
  Conference: {
    'Stage & Mandap': 23,
    'Entrance Decoration': 9,
    'Floral Decoration': 4,
    Lighting: 14,
    'Guest Seating': 14,
    'Dining Decoration': 7,
    'Backdrop & Props': 12,
    'Installation & Labour': 7,
    Transportation: 4,
    Contingency: 6,
  },
  Other: {
    'Stage & Mandap': 19,
    'Entrance Decoration': 10,
    'Floral Decoration': 12,
    Lighting: 12,
    'Guest Seating': 10,
    'Dining Decoration': 9,
    'Backdrop & Props': 11,
    'Installation & Labour': 7,
    Transportation: 4,
    Contingency: 6,
  },
};

const CATEGORY_RATIONALES: Record<DreamspaceBudgetCategory, string> = {
  'Stage & Mandap': 'Primary focal structure, platform framing, drapery, and hero framing.',
  'Entrance Decoration': 'Welcome arch, foyer signage, floor petals/runner, and arrival photo cue.',
  'Floral Decoration': 'Fresh or silk garlands, table arrangements, pillar ties, and stage florals.',
  Lighting: 'Ambient uplights, fairy canopies, warm chandeliers, and focal stage wash.',
  'Guest Seating': 'Chair covers/sashes, aisle styling, lounge clusters, and VIP row accents.',
  'Dining Decoration': 'Buffet fascia skirting, table runners, centrepieces, and counter accents.',
  'Backdrop & Props': 'Photo booth corner, custom monogram/signage, plinths, and thematic props.',
  'Installation & Labour': 'Rigging crew, florists, carpenters, electricians, and overnight strike.',
  Transportation: 'Material cartage, return logistics, and local vehicle handling.',
  Contingency: 'Safety reserve for last-minute flower price swings or weather adjustments.',
};

const MIN_PER_GUEST_BENCHMARKS: Record<DreamspaceEventType, { comfort: number; tight: number; minTotal: number }> = {
  Wedding: { comfort: 1200, tight: 650, minTotal: 75000 },
  Engagement: { comfort: 950, tight: 500, minTotal: 45000 },
  Birthday: { comfort: 650, tight: 320, minTotal: 20000 },
  'College Fest': { comfort: 320, tight: 150, minTotal: 35000 },
  Farewell: { comfort: 450, tight: 220, minTotal: 25000 },
  'Corporate Event': { comfort: 800, tight: 400, minTotal: 40000 },
  Conference: { comfort: 700, tight: 350, minTotal: 35000 },
  Other: { comfort: 650, tight: 300, minTotal: 25000 },
};

export interface BudgetCalcInput {
  eventType: DreamspaceEventType;
  expectedGuests: number;
  totalBudget: number;
  venueType: DreamspaceVenueType;
  indoorOutdoor: 'Indoor' | 'Outdoor' | 'Hybrid';
  venueDimensions?: { lengthFt?: number; widthFt?: number; heightFt?: number };
  categoryLimits?: DreamspaceCategoryCapMap;
  styleDirection?: 'Traditional' | 'Modern' | 'Fusion';
}

function roundToHundred(value: number): number {
  return Math.max(0, Math.round(value / 100) * 100);
}

export function calculateDecorBudgetPlan(input: BudgetCalcInput): DreamspaceBudgetPlan {
  const totalBudget = Math.max(10000, Math.round(input.totalBudget));
  const expectedGuests = Math.max(10, Math.round(input.expectedGuests));
  const baseWeights = { ...EVENT_WEIGHT_PROFILES[input.eventType] || EVENT_WEIGHT_PROFILES.Other };

  // Subtle deterministic tuning for outdoor vs indoor and venue type
  if (input.indoorOutdoor === 'Outdoor' || input.venueType === 'Outdoor garden' || input.venueType === 'Open ground') {
    baseWeights.Lighting += 2;
    baseWeights['Installation & Labour'] += 1;
    baseWeights['Backdrop & Props'] = Math.max(4, baseWeights['Backdrop & Props'] - 2);
    baseWeights['Dining Decoration'] = Math.max(4, baseWeights['Dining Decoration'] - 1);
  }
  if (input.styleDirection === 'Traditional' && (input.eventType === 'Wedding' || input.eventType === 'Engagement')) {
    baseWeights['Floral Decoration'] += 2;
    baseWeights['Backdrop & Props'] = Math.max(4, baseWeights['Backdrop & Props'] - 2);
  }

  const weightSum = BUDGET_CATEGORIES.reduce((s, cat) => s + baseWeights[cat], 0);
  const caps = input.categoryLimits || {};

  // Initial raw allocations
  const allocationsMap = new Map<DreamspaceBudgetCategory, number>();
  const cappedCats = new Set<DreamspaceBudgetCategory>();
  let excessPool = 0;

  for (const cat of BUDGET_CATEGORIES) {
    const raw = (totalBudget * baseWeights[cat]) / weightSum;
    const cap = typeof caps[cat] === 'number' && Number.isFinite(caps[cat]) && caps[cat]! >= 0
      ? Math.round(caps[cat]!)
      : undefined;
    if (cap !== undefined && raw > cap) {
      allocationsMap.set(cat, cap);
      cappedCats.add(cat);
      excessPool += raw - cap;
    } else {
      allocationsMap.set(cat, raw);
    }
  }

  // Redistribute capped excess proportionally to uncapped categories
  if (excessPool > 0) {
    const uncapped = BUDGET_CATEGORIES.filter((cat) => !cappedCats.has(cat));
    const uncappedWeight = uncapped.reduce((s, cat) => s + baseWeights[cat], 0);
    if (uncapped.length > 0 && uncappedWeight > 0) {
      for (const cat of uncapped) {
        const current = allocationsMap.get(cat) || 0;
        const cap = typeof caps[cat] === 'number' && Number.isFinite(caps[cat]) && caps[cat]! >= 0
          ? Math.round(caps[cat]!)
          : undefined;
        let next = current + (excessPool * baseWeights[cat]) / uncappedWeight;
        if (cap !== undefined && next > cap) {
          next = cap;
          cappedCats.add(cat);
        }
        allocationsMap.set(cat, next);
      }
    }
  }

  // Round to nearest ₹100 while ensuring sum <= totalBudget
  const rounded = new Map<DreamspaceBudgetCategory, number>();
  let sum = 0;
  for (const cat of BUDGET_CATEGORIES) {
    const amt = roundToHundred(allocationsMap.get(cat) || 0);
    rounded.set(cat, amt);
    sum += amt;
  }

  // Adjust Contingency or largest uncapped category so allocatedTotal never exceeds totalBudget
  let diff = totalBudget - sum;
  if (diff < 0) {
    const sorted = [...BUDGET_CATEGORIES].sort((a, b) => (rounded.get(b) || 0) - (rounded.get(a) || 0));
    for (const cat of sorted) {
      if (diff >= 0) break;
      const current = rounded.get(cat) || 0;
      const take = Math.min(current, Math.abs(diff));
      rounded.set(cat, current - take);
      diff += take;
    }
  } else if (diff >= 100 && !cappedCats.has('Contingency')) {
    const contingencyCap = typeof caps.Contingency === 'number' ? caps.Contingency : Infinity;
    const add = Math.min(diff, Math.max(0, contingencyCap - (rounded.get('Contingency') || 0)));
    rounded.set('Contingency', (rounded.get('Contingency') || 0) + add);
  }

  const allocatedTotal = BUDGET_CATEGORIES.reduce((s, cat) => s + (rounded.get(cat) || 0), 0);
  const remainingBuffer = Math.max(0, totalBudget - allocatedTotal);

  const allocations: DreamspaceBudgetAllocation[] = BUDGET_CATEGORIES.map((category) => {
    const amount = rounded.get(category) || 0;
    const cap = typeof caps[category] === 'number' && Number.isFinite(caps[category]) && caps[category]! >= 0
      ? Math.round(caps[category]!)
      : undefined;
    return {
      category,
      percentage: totalBudget > 0 ? Math.round((amount / totalBudget) * 1000) / 10 : 0,
      allocatedAmount: amount,
      capAmount: cap,
      capApplied: cappedCats.has(category),
      rationale: CATEGORY_RATIONALES[category],
    };
  });

  // Venue area & material quantity estimators
  const lengthFt = input.venueDimensions?.lengthFt && input.venueDimensions.lengthFt > 0 ? input.venueDimensions.lengthFt : undefined;
  const widthFt = input.venueDimensions?.widthFt && input.venueDimensions.widthFt > 0 ? input.venueDimensions.widthFt : undefined;
  const heightFt = input.venueDimensions?.heightFt && input.venueDimensions.heightFt > 0 ? input.venueDimensions.heightFt : undefined;
  const venueAreaSqFt = lengthFt && widthFt ? Math.round(lengthFt * widthFt) : null;

  const tablesOf8 = Math.max(2, Math.ceil(expectedGuests / 8));
  const seatingChairs = expectedGuests;
  const stageWidthFt = Math.min(40, Math.max(12, Math.round((widthFt ? widthFt * 0.45 : Math.sqrt(expectedGuests) * 1.4))));
  const stageDepthFt = Math.min(18, Math.max(8, Math.round(stageWidthFt * 0.45)));
  const ceilingDrapingPanels = venueAreaSqFt
    ? Math.max(6, Math.ceil(venueAreaSqFt / 220))
    : Math.max(6, Math.ceil(expectedGuests / 25));
  const fairyLightStrings = Math.max(8, Math.ceil((venueAreaSqFt ? venueAreaSqFt / 120 : expectedGuests / 12)));
  const floralGarlands = input.eventType === 'Corporate Event' || input.eventType === 'Conference'
    ? Math.max(6, Math.ceil(tablesOf8 * 0.6))
    : Math.max(20, Math.ceil(expectedGuests * 0.35 + stageWidthFt));
  const uplights = Math.max(8, Math.ceil((lengthFt && widthFt ? (lengthFt + widthFt) / 7 : expectedGuests / 15)));

  const materialQuantities: DreamspaceMaterialQuantity[] = [
    {
      item: 'Stage / focal platform framing',
      quantity: `${stageWidthFt} ft × ${stageDepthFt} ft`,
      unitEstimateINR: Math.round((rounded.get('Stage & Mandap') || 0) * 0.55),
      category: 'Stage & Mandap',
      basis: widthFt ? `Sized to ~45% of ${widthFt} ft venue width` : `Estimated for ${expectedGuests} guests`,
    },
    {
      item: 'Guest chairs with styled covers / sashes',
      quantity: `${seatingChairs} chairs`,
      unitEstimateINR: Math.round((rounded.get('Guest Seating') || 0) / Math.max(1, seatingChairs)),
      category: 'Guest Seating',
      basis: '1 styled seat per expected guest',
    },
    {
      item: 'Dining round / banquet tables',
      quantity: `${tablesOf8} tables (8 per table)`,
      unitEstimateINR: Math.round((rounded.get('Dining Decoration') || 0) / Math.max(1, tablesOf8)),
      category: 'Dining Decoration',
      basis: `Calculated from ${expectedGuests} guests ÷ 8`,
    },
    {
      item: 'Floral garlands & focal arrangements',
      quantity: `${floralGarlands} garlands / stems sets`,
      unitEstimateINR: Math.round((rounded.get('Floral Decoration') || 0) / Math.max(1, floralGarlands)),
      category: 'Floral Decoration',
      basis: `${input.eventType} floral density estimate`,
    },
    {
      item: 'Ceiling / canopy fabric drape panels',
      quantity: `${ceilingDrapingPanels} panels${heightFt ? ` (${Math.min(heightFt, 24)} ft drop)` : ''}`,
      unitEstimateINR: Math.round((rounded.get('Backdrop & Props') || 0) * 0.45),
      category: 'Backdrop & Props',
      basis: venueAreaSqFt ? `Based on ${venueAreaSqFt.toLocaleString('en-IN')} sq ft venue` : 'Guest-count spatial estimate',
    },
    {
      item: 'Ambient LED uplights & washes',
      quantity: `${uplights} fixtures + ${fairyLightStrings} warm light strings`,
      unitEstimateINR: Math.round((rounded.get('Lighting') || 0) / Math.max(1, uplights + fairyLightStrings)),
      category: 'Lighting',
      basis: `${input.indoorOutdoor} illumination coverage`,
    },
  ];

  // Feasibility & honest warning checks
  const benchmark = MIN_PER_GUEST_BENCHMARKS[input.eventType] || MIN_PER_GUEST_BENCHMARKS.Other;
  const perGuestDecorINR = Math.round(totalBudget / expectedGuests);
  const warnings: string[] = [];
  const alternatives: string[] = [];
  let feasibilityLevel: DreamspaceBudgetPlan['feasibilityLevel'] = 'Comfortable';
  let feasible = true;

  if (totalBudget < benchmark.minTotal || perGuestDecorINR < benchmark.tight * 0.6) {
    feasible = false;
    feasibilityLevel = 'Infeasible';
    warnings.push(
      `₹${totalBudget.toLocaleString('en-IN')} (~₹${perGuestDecorINR.toLocaleString('en-IN')}/guest) is very tight for a full-venue ${input.eventType.toLowerCase()} with ${expectedGuests} guests.`
    );
    alternatives.push('Focus decor on the hero stage, entrance photo frame, and warm ambient lighting instead of full hall drapery.');
    alternatives.push('Use seasonal local florals (marigold, jasmine, foliage) mixed with reusable silk accents to save 35–45%.');
    alternatives.push(`Consider increasing the decor budget toward ₹${Math.max(benchmark.minTotal, expectedGuests * benchmark.tight).toLocaleString('en-IN')} for complete venue coverage.`);
  } else if (perGuestDecorINR < benchmark.tight) {
    feasibilityLevel = 'Challenging';
    warnings.push(
      `At ₹${perGuestDecorINR.toLocaleString('en-IN')}/guest, full luxury florals and custom structures may strain the budget.`
    );
    alternatives.push('Prioritize fabric drapery + warm string lighting over heavy exotic flower walls.');
    alternatives.push('Reuse welcome signage and ceremony florals for dining / photo zones.');
  } else if (perGuestDecorINR < benchmark.comfort) {
    feasibilityLevel = 'Tight';
    warnings.push(
      `Balanced budget (₹${perGuestDecorINR.toLocaleString('en-IN')}/guest): smart material pairing will keep every zone polished.`
    );
    alternatives.push('Reserve fresh florals for eye-level focal spots (stage foreground and dining centrepieces).');
  }

  if (input.indoorOutdoor === 'Outdoor' && (rounded.get('Contingency') || 0) < totalBudget * 0.05) {
    warnings.push('Outdoor venues carry weather/wind risk; keeping at least 6% in Contingency is strongly advised.');
  }

  const totalCapsEntered = BUDGET_CATEGORIES.reduce((s, c) => s + (typeof caps[c] === 'number' ? caps[c]! : 0), 0);
  if (totalCapsEntered > totalBudget) {
    warnings.push(
      `Your combined category caps (₹${totalCapsEntered.toLocaleString('en-IN')}) exceed total budget (₹${totalBudget.toLocaleString('en-IN')}). Allocations were automatically capped to respect the total.`
    );
  }

  if (venueAreaSqFt && venueAreaSqFt > 8000 && totalBudget < 200000) {
    warnings.push(
      `Large venue footprint (${venueAreaSqFt.toLocaleString('en-IN')} sq ft) needs zoned decor rather than wall-to-wall draping at this budget.`
    );
    alternatives.push('Create intimate lighting pools around the stage, seating cluster, and dining zone to frame the large space elegantly.');
  }

  return {
    totalBudget,
    currency: 'INR',
    allocatedTotal,
    remainingBuffer,
    perGuestDecorINR,
    venueAreaSqFt,
    feasible,
    feasibilityLevel,
    warnings,
    alternatives,
    allocations,
    materialQuantities,
    disclaimer: BUDGET_DISCLAIMER,
    calculatedAt: new Date().toISOString(),
  };
}

/**
 * Guarantees a concept's estimatedCosts map contains all 10 categories and sums
 * to <= targetBudget, scaling proportionally if an AI response overshot the budget.
 */
export function enforceBudgetOnCosts(
  rawCosts: Partial<Record<DreamspaceBudgetCategory, number>>,
  targetBudget: number,
  fallbackPlan: DreamspaceBudgetPlan,
  spendRatio = 0.94
): {
  estimatedCosts: Record<DreamspaceBudgetCategory, number>;
  budgetTotal: number;
  remainingBudget: number;
} {
  const safeBudget = Math.max(10000, Math.round(targetBudget));
  const targetSpend = Math.round(safeBudget * Math.min(0.99, Math.max(0.7, spendRatio)));

  const filled = {} as Record<DreamspaceBudgetCategory, number>;
  let rawSum = 0;

  for (const alloc of fallbackPlan.allocations) {
    const candidate = Number(rawCosts[alloc.category]);
    const val = Number.isFinite(candidate) && candidate > 0 ? candidate : alloc.allocatedAmount;
    filled[alloc.category] = val;
    rawSum += val;
  }

  if (rawSum <= 0) {
    for (const alloc of fallbackPlan.allocations) {
      filled[alloc.category] = alloc.allocatedAmount;
      rawSum += alloc.allocatedAmount;
    }
  }

  // Always scale so totals fit neatly inside budget (never silently exceed!)
  const maxAllowed = safeBudget;
  const scaleFactor = rawSum > maxAllowed ? targetSpend / rawSum : 1;

  let running = 0;
  for (const cat of BUDGET_CATEGORIES) {
    const scaled = roundToHundred(filled[cat] * scaleFactor);
    filled[cat] = scaled;
    running += scaled;
  }

  // Hard guard against rounding overshoot
  if (running > maxAllowed) {
    let over = running - maxAllowed;
    const sorted = [...BUDGET_CATEGORIES].sort((a, b) => filled[b] - filled[a]);
    for (const cat of sorted) {
      if (over <= 0) break;
      const take = Math.min(filled[cat], over);
      filled[cat] -= take;
      over -= take;
    }
    running = BUDGET_CATEGORIES.reduce((s, c) => s + filled[c], 0);
  }

  return {
    estimatedCosts: filled,
    budgetTotal: running,
    remainingBudget: Math.max(0, safeBudget - running),
  };
}
