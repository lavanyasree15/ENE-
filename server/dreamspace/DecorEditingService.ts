import { GoogleGenAI } from '@google/genai';
import { getCollections } from '../db.ts';
import type {
  DreamspaceAreaKey,
  DreamspaceBudgetCategory,
  DreamspaceConceptDoc,
  DreamspaceEditArea,
} from '../types.ts';
import { callGroqStructuredJson, isGroqConfigured } from '../groq.ts';
import { BUDGET_CATEGORIES } from './BudgetCalculationService.ts';
import { saveNewVersion } from './DesignVersionService.ts';
import { hydrateConceptUrls } from './EventDetailsService.ts';
import { regenerateAreaImage } from './ImageGenerationService.ts';

const EDIT_AREA_TO_CATEGORY: Record<DreamspaceEditArea, DreamspaceBudgetCategory> = {
  stage: 'Stage & Mandap',
  entrance: 'Entrance Decoration',
  seating: 'Guest Seating',
  dining: 'Dining Decoration',
  lighting: 'Lighting',
  floral: 'Floral Decoration',
  backdrop: 'Backdrop & Props',
};

const EDIT_AREA_TO_IMAGE_KEY: Record<DreamspaceEditArea, DreamspaceAreaKey> = {
  stage: 'stage',
  entrance: 'entrance',
  seating: 'seating',
  dining: 'dining',
  lighting: 'lighting_overall',
  floral: 'stage',
  backdrop: 'stage',
};

const AFFECTED_VIDEO_SCENES: Record<DreamspaceEditArea, number[]> = {
  stage: [3, 4, 7],
  entrance: [2, 7],
  seating: [5, 7],
  dining: [5, 7],
  lighting: [6, 7],
  floral: [2, 4, 7],
  backdrop: [3, 4, 7],
};

export interface EditProposal {
  area: DreamspaceEditArea;
  instruction: string;
  summary: string;
  updatedDescription: string;
  updatedMaterials: string[];
  updatedQuantities: string[];
  costDeltaINR: number;
  projectedTotalINR: number;
  originalBudgetINR: number;
  exceedsBudget: boolean;
  overByINR: number;
  alternatives: string[];
  affectedVideoScenes: number[];
  mode: 'live' | 'demo';
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function heuristicEditEstimate(
  area: DreamspaceEditArea,
  instruction: string,
  currentAreaCost: number
): {
  summary: string;
  costDeltaINR: number;
  updatedDescriptionSuffix: string;
  addedMaterial: string;
} {
  const text = instruction.toLowerCase();
  const wantsCheaper = /reduce|save|cheaper|simple|minimal|lower|cut|budget|less/.test(text);
  const wantsGrander = /grand|luxury|rich|heavy|more|bigger|exotic|orchid|chandelier|royal|full wall/.test(text);
  const wantsTraditional = /traditional|marigold|jasmine|brass|temple|heritage|mango/.test(text);
  const wantsModern = /modern|sleek|neon|minimalist|pastel|geometric|acrylic/.test(text);

  let deltaPct = 0.04;
  if (wantsCheaper) deltaPct = -0.18;
  else if (wantsGrander) deltaPct = 0.24;
  else if (wantsTraditional || wantsModern) deltaPct = 0.06;

  // Round to nearest ₹500
  const costDeltaINR = Math.round((currentAreaCost * deltaPct) / 500) * 500;
  const label = wantsCheaper
    ? 'Cost-optimised redesign'
    : wantsGrander
    ? 'Upgraded showcase styling'
    : 'Targeted visual refresh';

  return {
    summary: `${label} for ${area} based on "${instruction.slice(0, 80)}"`,
    costDeltaINR,
    updatedDescriptionSuffix: `Updated: ${instruction}.`,
    addedMaterial: wantsTraditional
      ? 'Traditional marigold & brass accents'
      : wantsModern
      ? 'Clean geometric accent finish'
      : wantsCheaper
      ? 'Budget-smart reusable fabric & local greens'
      : 'Custom requested focal accents',
  };
}

const EDIT_SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    updated_description: { type: 'string' },
    updated_materials: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 6 },
    updated_quantities: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 4 },
    estimated_cost_delta_inr: { type: 'number' },
    cost_saving_alternatives: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 4 },
  },
  required: [
    'summary',
    'updated_description',
    'updated_materials',
    'updated_quantities',
    'estimated_cost_delta_inr',
    'cost_saving_alternatives',
  ],
};

export async function previewDecorEdit(
  conceptId: string,
  area: DreamspaceEditArea,
  instruction: string,
  userId: string,
  role: string
): Promise<EditProposal> {
  const { dreamspaceConcepts, dreamspaceEvents } = await getCollections();
  const concept = await dreamspaceConcepts.findOne({ conceptId }, { projection: { _id: 0 } });
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const event = await dreamspaceEvents.findOne({ id: concept.dreamspaceEventId }, { projection: { _id: 0 } });
  if (!event) {
    throw new Error('Parent DreamSpace event not found.');
  }

  const category = EDIT_AREA_TO_CATEGORY[area];
  const currentAreaCost = concept.estimatedCosts[category] || 15000;
  const section = concept.decorationSections.find((s) => s.area === area);

  let summary = '';
  let updatedDescription = section?.description || '';
  let updatedMaterials = section?.materials || [];
  let updatedQuantities = section?.estimatedQuantities || [];
  let costDeltaINR = 0;
  let alternatives: string[] = [];
  let mode: 'live' | 'demo' = 'demo';

  const systemInstruction =
    'You are DreamSpace AI Budget-Aware Editor. Estimate realistic incremental INR cost changes honestly without inventing guaranteed vendor prices. Keep updates localized to the selected decoration area.';
  const editInput = [
    `Event: ${event.eventName} (${event.eventType}, ${event.expectedGuests} guests)`,
    `Concept: "${concept.conceptName}"`,
    `Total Original Decor Budget: ₹${event.totalBudget.toLocaleString('en-IN')}`,
    `Current Estimated Concept Total: ₹${concept.budgetTotal.toLocaleString('en-IN')}`,
    `Area to Edit: ${area} (Category: ${category}, Current Allocation: ₹${currentAreaCost.toLocaleString('en-IN')})`,
    `Current Area Description: ${section?.description || ''}`,
    `User Edit Instruction: "${instruction}"`,
    `Return a concise update plus realistic positive/negative cost delta in INR (estimated_cost_delta_inr).`,
  ].join('\n');

  type ParsedEdit = {
    summary?: string;
    updated_description?: string;
    updated_materials?: string[];
    updated_quantities?: string[];
    estimated_cost_delta_inr?: number;
    cost_saving_alternatives?: string[];
  };

  let parsed: ParsedEdit | null = null;
  if (isGroqConfigured()) {
    try {
      parsed = await callGroqStructuredJson<ParsedEdit>(systemInstruction, editInput, EDIT_SCHEMA);
    } catch {
      parsed = null;
    }
  }

  const ai = getAiClient();
  if (!parsed && ai) {
    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: editInput,
        store: false,
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: EDIT_SCHEMA,
        },
      });
      parsed = JSON.parse(interaction.output_text?.trim() || '{}') as ParsedEdit;
    } catch {
      parsed = null;
    }
  }

  if (parsed && (parsed.summary || parsed.updated_description)) {
    summary = String(parsed.summary || '').slice(0, 180);
    updatedDescription = String(parsed.updated_description || updatedDescription).slice(0, 420);
    updatedMaterials = Array.isArray(parsed.updated_materials)
      ? parsed.updated_materials.map(String).slice(0, 6)
      : updatedMaterials;
    updatedQuantities = Array.isArray(parsed.updated_quantities)
      ? parsed.updated_quantities.map(String).slice(0, 4)
      : updatedQuantities;
    // Server clamps extreme hallucinated deltas to keep math grounded
    const rawDelta = Number(parsed.estimated_cost_delta_inr);
    costDeltaINR = Number.isFinite(rawDelta)
      ? Math.max(-Math.round(currentAreaCost * 0.65), Math.min(event.totalBudget, Math.round(rawDelta / 100) * 100))
      : 0;
    alternatives = Array.isArray(parsed.cost_saving_alternatives)
      ? parsed.cost_saving_alternatives.map(String).slice(0, 4)
      : [];
    mode = 'live';
  } else {
    const h = heuristicEditEstimate(area, instruction, currentAreaCost);
    summary = h.summary;
    updatedDescription = `${updatedDescription} ${h.updatedDescriptionSuffix}`.trim();
    updatedMaterials = Array.from(new Set([...updatedMaterials, h.addedMaterial])).slice(0, 6);
    costDeltaINR = h.costDeltaINR;
  }

  // Independent server-side budget check — NEVER silently exceed original budget!
  const projectedAreaCost = Math.max(0, currentAreaCost + costDeltaINR);
  const actualDelta = projectedAreaCost - currentAreaCost;
  const projectedTotalINR = Math.max(0, concept.budgetTotal + actualDelta);
  const exceedsBudget = projectedTotalINR > event.totalBudget;
  const overByINR = exceedsBudget ? projectedTotalINR - event.totalBudget : 0;

  if (alternatives.length === 0) {
    alternatives = exceedsBudget
      ? [
          `Offset ₹${overByINR.toLocaleString('en-IN')} by shifting unused Contingency buffer or simplifying ceiling drapes.`,
          'Swap imported/exotic stems for locally grown seasonal flowers to bring cost back inside budget.',
          'Keep the upgraded focal centerpiece and simplify side wings/secondary panels.',
        ]
      : [
          'Combine fresh blooms at eye level with reusable silk accents higher up to save more.',
          'Keep warm uplighting consistent so photography stays rich without extra hardware.',
        ];
  }

  return {
    area,
    instruction,
    summary,
    updatedDescription,
    updatedMaterials,
    updatedQuantities,
    costDeltaINR: actualDelta,
    projectedTotalINR,
    originalBudgetINR: event.totalBudget,
    exceedsBudget,
    overByINR,
    alternatives,
    affectedVideoScenes: AFFECTED_VIDEO_SCENES[area],
    mode,
  };
}

export async function applyDecorEdit(params: {
  conceptId: string;
  area: DreamspaceEditArea;
  instruction: string;
  approveOverBudget?: boolean;
  rebalanceToBudget?: boolean;
  regenerateImage?: boolean;
  userId: string;
  role: string;
}): Promise<{
  proposal: EditProposal;
  concept: DreamspaceConceptDoc;
  versionId: string;
  imageUpdated: boolean;
  imageError?: string;
  updatedImageArea?: DreamspaceAreaKey;
}> {
  const proposal = await previewDecorEdit(
    params.conceptId,
    params.area,
    params.instruction,
    params.userId,
    params.role
  );

  if (proposal.exceedsBudget && !params.approveOverBudget && !params.rebalanceToBudget) {
    throw Object.assign(
      new Error(
        `This edit would exceed your original budget by ₹${proposal.overByINR.toLocaleString('en-IN')}. Review the alternatives and either rebalance inside budget or explicitly approve the revised cap.`
      ),
      { status: 409, proposal }
    );
  }

  const { dreamspaceConcepts, dreamspaceEvents } = await getCollections();
  const concept = await dreamspaceConcepts.findOne({ conceptId: params.conceptId }, { projection: { _id: 0 } });
  const event = concept
    ? await dreamspaceEvents.findOne({ id: concept.dreamspaceEventId }, { projection: { _id: 0 } })
    : null;
  if (!concept || !event) {
    throw new Error('Concept not found.');
  }

  const category = EDIT_AREA_TO_CATEGORY[params.area];
  concept.estimatedCosts[category] = Math.max(0, (concept.estimatedCosts[category] || 0) + proposal.costDeltaINR);

  if (params.rebalanceToBudget && proposal.exceedsBudget) {
    // Pull difference out of Contingency first, then Backdrop & Props / other categories
    let over = proposal.overByINR;
    const priorityOrder: DreamspaceBudgetCategory[] = [
      'Contingency',
      'Backdrop & Props',
      'Dining Decoration',
      'Guest Seating',
      'Entrance Decoration',
      'Floral Decoration',
    ].filter((c) => c !== category) as DreamspaceBudgetCategory[];
    for (const c of priorityOrder) {
      if (over <= 0) break;
      const available = concept.estimatedCosts[c] || 0;
      const take = Math.min(available, over);
      concept.estimatedCosts[c] = available - take;
      over -= take;
    }
  }

  const newTotal = BUDGET_CATEGORIES.reduce((s, c) => s + (concept.estimatedCosts[c] || 0), 0);
  concept.budgetTotal = newTotal;
  concept.remainingBudget = Math.max(0, event.totalBudget - newTotal);

  const section = concept.decorationSections.find((s) => s.area === params.area);
  if (section) {
    section.description = proposal.updatedDescription;
    section.materials = proposal.updatedMaterials;
    section.estimatedQuantities = proposal.updatedQuantities;
    section.estimatedCostINR = concept.estimatedCosts[category];
  }
  concept.updatedAt = new Date().toISOString();
  await dreamspaceConcepts.updateOne(
    { conceptId: concept.conceptId },
    {
      $set: {
        estimatedCosts: concept.estimatedCosts,
        budgetTotal: concept.budgetTotal,
        remainingBudget: concept.remainingBudget,
        decorationSections: concept.decorationSections,
        updatedAt: concept.updatedAt,
      },
    }
  );

  let imageUpdated = false;
  let imageError: string | undefined;
  let updatedImageArea: DreamspaceAreaKey | undefined;
  if (params.regenerateImage !== false) {
    const imgArea = EDIT_AREA_TO_IMAGE_KEY[params.area];
    updatedImageArea = imgArea;
    const updatedAsset = await regenerateAreaImage(concept.conceptId, imgArea, params.instruction, params.userId, params.role);
    imageUpdated = updatedAsset.mode === 'live';
    if (!imageUpdated) {
      imageError = updatedAsset.error || 'No live image provider returned a new render.';
    }
  }

  // Re-read updated concept after possible image save
  const freshConcept = await dreamspaceConcepts.findOne(
    { conceptId: concept.conceptId },
    { projection: { _id: 0 } }
  );
  if (!freshConcept) {
    throw new Error('Concept not found after update.');
  }
  const savedVersion = await saveNewVersion(freshConcept, {
    label: `Edited ${params.area}`,
    instruction: params.instruction,
    editedArea: params.area,
    costDeltaINR: proposal.costDeltaINR,
  });

  // Update affected video notice so user knows storyboard/video scenes may need refresh
  if (freshConcept.video.status === 'ready') {
    freshConcept.video.notice = `Area "${params.area}" was edited after video generation (affects scenes ${proposal.affectedVideoScenes.join(', ')}). Re-run Walkthrough Video to refresh.`;
    await dreamspaceConcepts.updateOne(
      { conceptId: freshConcept.conceptId },
      { $set: { 'video.notice': freshConcept.video.notice } }
    );
  }

  return {
    proposal,
    concept: hydrateConceptUrls(freshConcept),
    versionId: savedVersion.id,
    imageUpdated,
    imageError,
    updatedImageArea,
  };
}
