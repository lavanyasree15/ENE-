import { GoogleGenAI } from '@google/genai';
import { callGroqStructuredJson, isGroqConfigured } from './groq.ts';
import type {
  EventCategory,
  EventDNA,
  EventSchedulePlan,
  FoodMenuPlan,
  GamesEntertainmentPlan,
  PosterConcept,
  ResourceVendorPlan,
  ReviewDoc,
  SentimentSummary,
  SpeechesAnnouncementsPlan,
} from './types.ts';

const MODEL = 'gemini-helium';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiServiceError(
      'AI generation requires GEMINI_API_KEY to be configured in Settings > Secrets.',
      503
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export class AiServiceError extends Error {
  status: number;
  constructor(message: string, status = 500) {
    super(message);
    this.status = status;
  }
}

function handleAiError(err: unknown): never {
  if (err instanceof AiServiceError) throw err;
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('unauthenticated') ||
    lower.includes('authenticationerror') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('access_token_type_unsupported') ||
    lower.includes('permission_denied')
  ) {
    throw new AiServiceError(
      'Selected GEMINI_API_KEY was rejected. Please select a valid Gemini API key in Settings > Secrets and click Apply changes.',
      401
    );
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    throw new AiServiceError('AI quota reached right now. Please retry shortly or check your billing key in Settings > Secrets.', 429);
  }
  const cleaned = msg.replace(/\s*\{["']httpMeta["'][\s\S]*$/i, '').trim();
  throw new AiServiceError(`AI service error: ${cleaned || 'Request failed'}`, 502);
}

async function callStructuredJson<T>(
  systemInstruction: string,
  input: string,
  schema: Record<string, unknown>
): Promise<T> {
  if (isGroqConfigured()) {
    try {
      return await callGroqStructuredJson<T>(systemInstruction, input, schema);
    } catch (groqErr) {
      if (!process.env.GEMINI_API_KEY?.trim()) {
        throw new AiServiceError(
          groqErr instanceof Error ? groqErr.message : 'Groq AI request failed.',
          502
        );
      }
      // Fall through to Gemini if configured
      try {
        const ai = getAiClient();
        const interaction = await ai.interactions.create({
          model: MODEL,
          system_instruction: systemInstruction,
          input,
          store: false,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
        });
        const raw = interaction.output_text?.trim();
        if (!raw) {
          throw new AiServiceError('The AI service returned an empty response. Please try again.', 502);
        }
        return JSON.parse(raw) as T;
      } catch {
        throw new AiServiceError(
          groqErr instanceof Error ? groqErr.message : 'AI planning request failed.',
          502
        );
      }
    }
  }

  try {
    const ai = getAiClient();
    const interaction = await ai.interactions.create({
      model: MODEL,
      system_instruction: systemInstruction,
      input,
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
    });
    const raw = interaction.output_text?.trim();
    if (!raw) {
      throw new AiServiceError('The AI service returned an empty response. Please try again.', 502);
    }
    return JSON.parse(raw) as T;
  } catch (err) {
    return handleAiError(err);
  }
}

export async function generateEventDNA(params: {
  name: string;
  category: EventCategory;
  budget: number;
  expectedGuests: number;
  audienceType: string;
  themePreferences: string;
  purpose: string;
  preferredLanguage: string;
}): Promise<EventDNA> {
  const schema = {
    type: 'object',
    properties: {
      themeName: { type: 'string' },
      themeSummary: { type: 'string' },
      colorPalette: {
        type: 'array',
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
      decorationIdeas: { type: 'array', items: { type: 'string' } },
      venueArrangements: { type: 'array', items: { type: 'string' } },
      dressCode: { type: 'string' },
      musicSuggestions: { type: 'array', items: { type: 'string' } },
      ambience: { type: 'string' },
      invitationStyle: { type: 'string' },
      activitySuggestions: { type: 'array', items: { type: 'string' } },
    },
    required: [
      'themeName',
      'themeSummary',
      'colorPalette',
      'decorationIdeas',
      'venueArrangements',
      'dressCode',
      'musicSuggestions',
      'ambience',
      'invitationStyle',
      'activitySuggestions',
    ],
  };

  const result = await callStructuredJson<Omit<EventDNA, 'generatedAt'>>(
    'You are an experienced creative director for high-craft events in India and globally. Produce refined, practical, budget-aware event identities with real hex color codes (4 colors), concrete decor, 4 practical venue arrangement recommendations (stage placement, seating layout, entrance/welcome flow, dining & lighting zoning), music, dress code, and activity plans. Avoid cliché buzzwords and keep every point specific and actionable.',
    `Event Name: ${params.name}
Category: ${params.category}
Budget: ₹${params.budget.toLocaleString('en-IN')}
Guests: ${params.expectedGuests}
Audience: ${params.audienceType}
Purpose: ${params.purpose}
Theme Preference: ${params.themePreferences || 'Elegant and memorable'}
Preferred Language Context: ${params.preferredLanguage}

Generate a complete Event DNA identity JSON.`,
    schema
  );

  return {
    ...result,
    colorPalette: (result.colorPalette || []).slice(0, 4).map((c) => ({
      name: c.name,
      hex: /^#[0-9A-Fa-f]{6}$/.test(c.hex) ? c.hex : '#142B46',
      usage: c.usage,
    })),
    generatedAt: new Date().toISOString(),
  };
}

export interface ParsedVoiceEvent {
  name: string;
  category: EventCategory;
  expectedGuests: number;
  budget: number;
  location: string;
  venue: string;
  date: string;
  audienceType: string;
  purpose: string;
  preferredLanguage: 'English' | 'Telugu' | 'Hindi' | 'Tamil' | 'Kannada';
  themePreferences: string;
}

export async function parseVoiceToEvent(transcript: string, languageHint: string): Promise<ParsedVoiceEvent> {
  const schema = {
    type: 'object',
    properties: {
      name: { type: 'string' },
      category: {
        type: 'string',
        enum: [
          'Wedding',
          'College Fest',
          'Birthday',
          'Workshop',
          'Corporate Event',
          'Farewell Party',
          'Conference',
          'Cultural Gala',
          'Celebration',
        ],
      },
      expectedGuests: { type: 'integer' },
      budget: { type: 'integer' },
      location: { type: 'string' },
      venue: { type: 'string' },
      date: { type: 'string' },
      audienceType: { type: 'string' },
      purpose: { type: 'string' },
      preferredLanguage: { type: 'string', enum: ['English', 'Telugu', 'Hindi', 'Tamil', 'Kannada'] },
      themePreferences: { type: 'string' },
    },
    required: [
      'name',
      'category',
      'expectedGuests',
      'budget',
      'location',
      'venue',
      'date',
      'audienceType',
      'purpose',
      'preferredLanguage',
      'themePreferences',
    ],
  };

  const today = new Date();
  const defaultDate = new Date(today.getTime() + 45 * 86400000).toISOString().slice(0, 10);

  return callStructuredJson<ParsedVoiceEvent>(
    `You extract structured event planning fields from natural language voice transcripts in English, Telugu, or Hindi (including code-switched Hinglish/Tenglish). Convert Indian currency terms accurately: "1 lakh" = 100000, "2 lakh" = 200000, "50 thousand" = 50000, "1 crore" = 10000000, "రెండు లక్షలు" = 200000, "మూడు వందల" = 300. If date is not stated, use ${defaultDate}. Always return a sensible event name, venue placeholder if omitted, and INR integer budget.`,
    `Language hint: ${languageHint}\nTranscript: ${transcript}`,
    schema
  );
}

export interface GeneratedSurpriseIdea {
  uniqueTheme: string;
  decorationConcept: string;
  activities: string[];
  dressCode: string;
  music: string;
  specialExperiences: string[];
}

export async function generateSurpriseIdea(params: {
  category: EventCategory;
  audienceType: string;
  budget: number;
}): Promise<GeneratedSurpriseIdea> {
  const schema = {
    type: 'object',
    properties: {
      uniqueTheme: { type: 'string' },
      decorationConcept: { type: 'string' },
      activities: { type: 'array', items: { type: 'string' } },
      dressCode: { type: 'string' },
      music: { type: 'string' },
      specialExperiences: { type: 'array', items: { type: 'string' } },
    },
    required: ['uniqueTheme', 'decorationConcept', 'activities', 'dressCode', 'music', 'specialExperiences'],
  };

  return callStructuredJson<GeneratedSurpriseIdea>(
    'You design unexpected, deeply memorable, genuinely executable event concepts that break boring templates. Avoid generic balloons/DJ clichés and stay realistic for the stated INR budget.',
    `Create a surprising, original event concept for:
Category: ${params.category}
Audience: ${params.audienceType}
Budget: ₹${params.budget.toLocaleString('en-IN')}

Include 4 concrete activities and 3 special signature guest experiences.`,
    schema
  );
}

export async function generatePosterConcept(params: {
  eventName: string;
  category: EventCategory;
  date: string;
  venue: string;
  visualTheme: string;
  format: string;
  preferredLanguage: string;
}): Promise<PosterConcept> {
  const schema = {
    type: 'object',
    properties: {
      headline: { type: 'string' },
      tagline: { type: 'string' },
      subline: { type: 'string' },
      invitationCopy: { type: 'string' },
      whatsappBlurb: { type: 'string' },
      emailSubject: { type: 'string' },
      emailBody: { type: 'string' },
      socialCaption: { type: 'string' },
      socialHashtags: { type: 'array', items: { type: 'string' } },
      layoutTip: { type: 'string' },
      accentHex: { type: 'string' },
    },
    required: [
      'headline',
      'tagline',
      'subline',
      'invitationCopy',
      'whatsappBlurb',
      'emailSubject',
      'emailBody',
      'socialCaption',
      'socialHashtags',
      'layoutTip',
      'accentHex',
    ],
  };

  const result = await callStructuredJson<Omit<PosterConcept, 'generatedAt' | 'language'>>(
    `You are an editorial invitation copywriter and art director fluent in English, Telugu, Hindi, Tamil, and Kannada. Write ALL invitation copy, headline, tagline, WhatsApp message, Email subject & body, and Social Media caption strictly in ${params.preferredLanguage} (keep hashtags concise in English/transliterated if natural). Keep headline under 5 words and tagline under 10 words.`,
    `Event: ${params.eventName}
Category: ${params.category}
Date: ${params.date}
Venue: ${params.venue}
Visual Theme: ${params.visualTheme}
Format: ${params.format}
Language: ${params.preferredLanguage}

Produce poster typography copy, a concise WhatsApp invite, a formal Email invite (subject + body), and an engaging Social Media caption with 5 hashtags.`,
    schema
  );

  return {
    ...result,
    language: params.preferredLanguage,
    socialHashtags: (result.socialHashtags || []).slice(0, 6),
    accentHex: /^#[0-9A-Fa-f]{6}$/.test(result.accentHex) ? result.accentHex : '#E6A64C',
    generatedAt: new Date().toISOString(),
  };
}

export async function generateEmergencyPlan(params: {
  eventName: string;
  category: EventCategory;
  expectedGuests: number;
  budget: number;
  venue: string;
  scenario: string;
}) {
  const schema = {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      immediateActions: { type: 'array', items: { type: 'string' } },
      alternativeArrangements: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            area: { type: 'string' },
            action: { type: 'string' },
            owner: { type: 'string' },
          },
          required: ['area', 'action', 'owner'],
        },
      },
      budgetImpact: { type: 'string' },
      communicationDraft: { type: 'string' },
    },
    required: ['summary', 'immediateActions', 'alternativeArrangements', 'budgetImpact', 'communicationDraft'],
  };

  return callStructuredJson<{
    summary: string;
    immediateActions: string[];
    alternativeArrangements: Array<{ area: string; action: string; owner: string }>;
    budgetImpact: string;
    communicationDraft: string;
  }>(
    'You are a veteran live-events operations director. Deliver calm, step-by-step contingency playbooks with practical alternative arrangements, clear staff ownership, honest INR cost impact, and a polite guest notice draft.',
    `Event: ${params.eventName} (${params.category})
Guests: ${params.expectedGuests}
Budget: ₹${params.budget.toLocaleString('en-IN')}
Venue: ${params.venue}
Emergency Scenario: ${params.scenario}`,
    schema
  );
}

export async function analyzeFeedbackSentiment(
  eventName: string,
  reviews: ReviewDoc[]
): Promise<SentimentSummary> {
  const schema = {
    type: 'object',
    properties: {
      overallMood: { type: 'string' },
      positivePercent: { type: 'integer' },
      neutralPercent: { type: 'integer' },
      negativePercent: { type: 'integer' },
      positiveHighlights: { type: 'array', items: { type: 'string' } },
      negativePoints: { type: 'array', items: { type: 'string' } },
      commonComplaints: { type: 'array', items: { type: 'string' } },
      appreciatedActivities: { type: 'array', items: { type: 'string' } },
      improvementSuggestions: { type: 'array', items: { type: 'string' } },
    },
    required: [
      'overallMood',
      'positivePercent',
      'neutralPercent',
      'negativePercent',
      'positiveHighlights',
      'negativePoints',
      'commonComplaints',
      'appreciatedActivities',
      'improvementSuggestions',
    ],
  };

  const formatted = reviews
    .map(
      (r, idx) =>
        `#${idx + 1} (${r.rating}/5) by ${r.reviewerName}: "${r.comment}" | Suggestion: "${r.suggestion || 'None'}"`
    )
    .join('\n');

  const result = await callStructuredJson<Omit<SentimentSummary, 'eventId' | 'analyzedAt'>>(
    'You perform objective sentiment analysis on post-event feedback. Ensure positivePercent + neutralPercent + negativePercent = 100. Only cite themes genuinely supported by the submitted reviews.',
    `Event: ${eventName}\nReviews:\n${formatted}`,
    schema
  );

  return {
    eventId: reviews[0]?.eventId || '',
    ...result,
    analyzedAt: new Date().toISOString(),
  };
}

export async function generateScheduleAndTasks(params: {
  eventName: string;
  category: EventCategory;
  date: string;
  startTime: string;
  endTime: string;
  venue: string;
  expectedGuests: number;
  purpose: string;
}): Promise<{
  schedulePlan: EventSchedulePlan;
  suggestedTasks: Array<{
    title: string;
    phase: 'Pre-Event' | 'Setup' | 'Live Show' | 'Wrap-Up';
    assignee: string;
    priority: 'Low' | 'Medium' | 'High' | 'Critical';
    notes: string;
  }>;
}> {
  const schema = {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      slots: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            time: { type: 'string' },
            duration: { type: 'string' },
            title: { type: 'string' },
            description: { type: 'string' },
            zone: { type: 'string' },
            lead: { type: 'string' },
          },
          required: ['time', 'duration', 'title', 'description', 'zone', 'lead'],
        },
      },
      suggestedTasks: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            phase: { type: 'string', enum: ['Pre-Event', 'Setup', 'Live Show', 'Wrap-Up'] },
            assignee: { type: 'string' },
            priority: { type: 'string', enum: ['Low', 'Medium', 'High', 'Critical'] },
            notes: { type: 'string' },
          },
          required: ['title', 'phase', 'assignee', 'priority', 'notes'],
        },
      },
    },
    required: ['summary', 'slots', 'suggestedTasks'],
  };

  const result = await callStructuredJson<{
    summary: string;
    slots: EventSchedulePlan['slots'];
    suggestedTasks: Array<{
      title: string;
      phase: 'Pre-Event' | 'Setup' | 'Live Show' | 'Wrap-Up';
      assignee: string;
      priority: 'Low' | 'Medium' | 'High' | 'Critical';
      notes: string;
    }>;
  }>(
    'You are a senior event run-of-show producer. Generate a realistic, minute-by-minute activity timeline that fits inside the provided start and end window, plus 8–10 actionable organizer task allocations across Pre-Event, Setup, Live Show, and Wrap-Up phases with clear role owners.',
    `Event: ${params.eventName} (${params.category})
Date: ${params.date}
Window: ${params.startTime || '18:00'} to ${params.endTime || '22:00'}
Venue: ${params.venue}
Guests: ${params.expectedGuests}
Purpose: ${params.purpose}`,
    schema
  );

  return {
    schedulePlan: {
      summary: result.summary,
      slots: (result.slots || []).slice(0, 14),
      generatedAt: new Date().toISOString(),
    },
    suggestedTasks: (result.suggestedTasks || []).slice(0, 12),
  };
}

export async function generateFoodMenu(params: {
  eventName: string;
  category: EventCategory;
  expectedGuests: number;
  budget: number;
  location: string;
  dietaryPreference: string;
  audienceType: string;
}): Promise<FoodMenuPlan> {
  const schema = {
    type: 'object',
    properties: {
      dietaryFocus: { type: 'string' },
      estimatedPerPlateINR: { type: 'integer' },
      welcomeDrinks: { type: 'array', items: { type: 'string' } },
      starters: { type: 'array', items: { type: 'string' } },
      mainCourse: { type: 'array', items: { type: 'string' } },
      liveCounters: { type: 'array', items: { type: 'string' } },
      desserts: { type: 'array', items: { type: 'string' } },
      serviceNote: { type: 'string' },
    },
    required: [
      'dietaryFocus',
      'estimatedPerPlateINR',
      'welcomeDrinks',
      'starters',
      'mainCourse',
      'liveCounters',
      'desserts',
      'serviceNote',
    ],
  };

  const result = await callStructuredJson<Omit<FoodMenuPlan, 'generatedAt'>>(
    'You are an acclaimed Indian & international event catering director. Design cohesive, appetizing, budget-conscious food menus tailored to the event type, region, guest count, and dietary preference. Keep each dish specific and practical for catering execution.',
    `Event: ${params.eventName} (${params.category})
Location: ${params.location}
Guests: ${params.expectedGuests}
Total Event Budget: ₹${params.budget.toLocaleString('en-IN')} (catering usually ~30%)
Audience: ${params.audienceType}
Dietary Preference: ${params.dietaryPreference}`,
    schema
  );

  return {
    ...result,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateResourceVendorPlan(params: {
  eventName: string;
  category: EventCategory;
  expectedGuests: number;
  budget: number;
  venue: string;
  location: string;
}): Promise<ResourceVendorPlan> {
  const schema = {
    type: 'object',
    properties: {
      vendors: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            role: { type: 'string' },
            scope: { type: 'string' },
            estimatedCostINR: { type: 'integer' },
            bookBefore: { type: 'string' },
            priority: { type: 'string', enum: ['Essential', 'Recommended', 'Optional'] },
          },
          required: ['role', 'scope', 'estimatedCostINR', 'bookBefore', 'priority'],
        },
      },
      equipment: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            item: { type: 'string' },
            quantity: { type: 'string' },
            zone: { type: 'string' },
            purpose: { type: 'string' },
          },
          required: ['item', 'quantity', 'zone', 'purpose'],
        },
      },
      staffing: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            role: { type: 'string' },
            count: { type: 'integer' },
            shift: { type: 'string' },
          },
          required: ['role', 'count', 'shift'],
        },
      },
    },
    required: ['vendors', 'equipment', 'staffing'],
  };

  const result = await callStructuredJson<Omit<ResourceVendorPlan, 'generatedAt'>>(
    'You are an experienced event production manager in India. Recommend realistic vendor categories with honest INR cost estimates summing comfortably within the total budget, concrete equipment/AV/power checklists with quantities, and staffing counts.',
    `Event: ${params.eventName} (${params.category})
Location: ${params.location}
Venue: ${params.venue}
Expected Guests: ${params.expectedGuests}
Total Budget: ₹${params.budget.toLocaleString('en-IN')}`,
    schema
  );

  return {
    ...result,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateGamesEntertainmentPlan(params: {
  eventName: string;
  category: EventCategory;
  expectedGuests: number;
  budget: number;
  audienceType: string;
  purpose: string;
}): Promise<GamesEntertainmentPlan> {
  const schema = {
    type: 'object',
    properties: {
      icebreakers: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            duration: { type: 'string' },
            description: { type: 'string' },
            materials: { type: 'string' },
            audienceFit: { type: 'string' },
          },
          required: ['name', 'duration', 'description', 'materials', 'audienceFit'],
        },
      },
      mainActivities: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            duration: { type: 'string' },
            description: { type: 'string' },
            energy: { type: 'string', enum: ['Relaxed', 'Moderate', 'High Energy'] },
            materials: { type: 'string' },
          },
          required: ['name', 'duration', 'description', 'energy', 'materials'],
        },
      },
      entertainmentIdeas: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            act: { type: 'string' },
            slotTiming: { type: 'string' },
            vibe: { type: 'string' },
            estimatedCostINR: { type: 'integer' },
          },
          required: ['act', 'slotTiming', 'vibe', 'estimatedCostINR'],
        },
      },
    },
    required: ['icebreakers', 'mainActivities', 'entertainmentIdeas'],
  };

  const result = await callStructuredJson<Omit<GamesEntertainmentPlan, 'generatedAt'>>(
    'You are an engaging event host and entertainment curator. Produce fresh, age- and culture-appropriate icebreakers, interactive games/activities, and live entertainment acts tailored to the audience and INR budget.',
    `Event: ${params.eventName} (${params.category})
Guests: ${params.expectedGuests}
Audience: ${params.audienceType}
Budget: ₹${params.budget.toLocaleString('en-IN')}
Purpose: ${params.purpose}`,
    schema
  );

  return {
    ...result,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateSpeechesAnnouncements(params: {
  eventName: string;
  category: EventCategory;
  date: string;
  venue: string;
  audienceType: string;
  purpose: string;
  language: string;
  tone: string;
}): Promise<SpeechesAnnouncementsPlan> {
  const schema = {
    type: 'object',
    properties: {
      welcomeSpeech: { type: 'string' },
      openingAnnouncement: { type: 'string' },
      transitionCue: { type: 'string' },
      closingVoteOfThanks: { type: 'string' },
      reminderMessages: { type: 'array', items: { type: 'string' } },
    },
    required: [
      'welcomeSpeech',
      'openingAnnouncement',
      'transitionCue',
      'closingVoteOfThanks',
      'reminderMessages',
    ],
  };

  const result = await callStructuredJson<Omit<SpeechesAnnouncementsPlan, 'generatedAt' | 'language'>>(
    `You are a warm, articulate master of ceremonies and speechwriter fluent in English, Telugu, Hindi, Tamil, and Kannada. Write ALL speeches, announcements, transition cues, vote of thanks, and 2 short reminder messages strictly in ${params.language} matching a ${params.tone} tone. Keep prose natural, heartfelt, and ready to read aloud on stage.`,
    `Event: ${params.eventName} (${params.category})
Date: ${params.date}
Venue: ${params.venue}
Audience: ${params.audienceType}
Purpose: ${params.purpose}
Language: ${params.language}
Tone: ${params.tone}`,
    schema
  );

  return {
    ...result,
    language: params.language,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateGuestListSuggestions(params: {
  eventName: string;
  category: EventCategory;
  audienceType: string;
  count: number;
}): Promise<
  Array<{
    name: string;
    group: string;
    mealPreference: 'Standard' | 'Vegetarian' | 'Vegan' | 'Jain' | 'No Preference';
    plusOnes: number;
    note: string;
  }>
> {
  const schema = {
    type: 'object',
    properties: {
      guests: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            group: { type: 'string' },
            mealPreference: {
              type: 'string',
              enum: ['Standard', 'Vegetarian', 'Vegan', 'Jain', 'No Preference'],
            },
            plusOnes: { type: 'integer' },
            note: { type: 'string' },
          },
          required: ['name', 'group', 'mealPreference', 'plusOnes', 'note'],
        },
      },
    },
    required: ['guests'],
  };

  const result = await callStructuredJson<{
    guests: Array<{
      name: string;
      group: string;
      mealPreference: 'Standard' | 'Vegetarian' | 'Vegan' | 'Jain' | 'No Preference';
      plusOnes: number;
      note: string;
    }>;
  }>(
    'You generate realistic placeholder guest roster slots for event organizers so they can quickly organize categories (VIP, Family, Faculty, Speakers, Friends, Sponsors, Media, Alumni). Use natural placeholder titles or diverse Indian names clearly suited to the event category.',
    `Generate ${Math.max(4, Math.min(20, params.count))} organized guest list entries for:
Event: ${params.eventName} (${params.category})
Audience: ${params.audienceType}`,
    schema
  );

  return (result.guests || []).slice(0, params.count);
}
