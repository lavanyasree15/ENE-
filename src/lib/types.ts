export type UserRole = 'organizer' | 'admin';

export type EventCategory =
  | 'Wedding'
  | 'College Fest'
  | 'Birthday'
  | 'Workshop'
  | 'Corporate Event'
  | 'Farewell Party'
  | 'Conference'
  | 'Cultural Gala'
  | 'Celebration';

export type EventStatus = 'Planning' | 'Upcoming' | 'Completed' | 'Flagged';

export const EVENT_CATEGORIES: EventCategory[] = [
  'Wedding',
  'College Fest',
  'Birthday',
  'Workshop',
  'Corporate Event',
  'Farewell Party',
  'Conference',
  'Cultural Gala',
  'Celebration',
];

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organization: string;
  city: string;
  preferredLanguage: 'English' | 'Telugu' | 'Hindi' | 'Tamil' | 'Kannada';
  suspended: boolean;
  createdAt: string;
}

export interface EventDNA {
  themeName: string;
  themeSummary: string;
  colorPalette: Array<{ name: string; hex: string; usage: string }>;
  decorationIdeas: string[];
  venueArrangements?: string[];
  dressCode: string;
  musicSuggestions: string[];
  ambience: string;
  invitationStyle: string;
  activitySuggestions: string[];
  generatedAt: string;
}

export interface PosterConcept {
  headline: string;
  tagline: string;
  subline: string;
  invitationCopy: string;
  whatsappBlurb: string;
  emailSubject?: string;
  emailBody?: string;
  socialCaption?: string;
  socialHashtags?: string[];
  language?: string;
  layoutTip: string;
  accentHex: string;
  generatedAt: string;
}

export interface ScheduleSlot {
  time: string;
  duration: string;
  title: string;
  description: string;
  zone: string;
  lead: string;
}

export interface EventSchedulePlan {
  summary: string;
  slots: ScheduleSlot[];
  generatedAt: string;
}

export interface FoodMenuPlan {
  dietaryFocus: string;
  estimatedPerPlateINR: number;
  welcomeDrinks: string[];
  starters: string[];
  mainCourse: string[];
  liveCounters: string[];
  desserts: string[];
  serviceNote: string;
  generatedAt: string;
}

export interface ResourceVendorPlan {
  vendors: Array<{
    role: string;
    scope: string;
    estimatedCostINR: number;
    bookBefore: string;
    priority: 'Essential' | 'Recommended' | 'Optional';
  }>;
  equipment: Array<{
    item: string;
    quantity: string;
    zone: string;
    purpose: string;
  }>;
  staffing: Array<{
    role: string;
    count: number;
    shift: string;
  }>;
  generatedAt: string;
}

export interface GamesEntertainmentPlan {
  icebreakers: Array<{
    name: string;
    duration: string;
    description: string;
    materials: string;
    audienceFit: string;
  }>;
  mainActivities: Array<{
    name: string;
    duration: string;
    description: string;
    energy: 'Relaxed' | 'Moderate' | 'High Energy';
    materials: string;
  }>;
  entertainmentIdeas: Array<{
    act: string;
    slotTiming: string;
    vibe: string;
    estimatedCostINR: number;
  }>;
  generatedAt: string;
}

export interface SpeechesAnnouncementsPlan {
  language: string;
  welcomeSpeech: string;
  openingAnnouncement: string;
  transitionCue: string;
  closingVoteOfThanks: string;
  reminderMessages: string[];
  generatedAt: string;
}

export interface EmergencyPlanDoc {
  id: string;
  eventId: string;
  scenario: string;
  summary: string;
  immediateActions: string[];
  alternativeArrangements: Array<{ area: string; action: string; owner: string }>;
  budgetImpact: string;
  communicationDraft: string;
  createdAt: string;
}

export interface BudgetAllocationItem {
  category: 'Venue' | 'Food & Catering' | 'Decoration' | 'Entertainment' | 'Photography' | 'Miscellaneous';
  percentage: number;
  plannedAmount: number;
  actualAmount: number;
  recommendation: string;
}

export interface BudgetPlanDoc {
  eventId: string;
  totalBudget: number;
  estimatedTotal: number;
  actualTotal: number;
  perGuestCost: number;
  isOverBudget: boolean;
  overBy: number;
  allocations: BudgetAllocationItem[];
  notes: string[];
  updatedAt: string;
}

export interface EventDoc {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  category: EventCategory;
  date: string;
  startTime?: string;
  endTime: string;
  venue: string;
  venueCapacity: number;
  expectedGuests: number;
  budget: number;
  location: string;
  audienceType: string;
  purpose: string;
  preferredLanguage: 'English' | 'Telugu' | 'Hindi' | 'Tamil' | 'Kannada';
  themePreferences: string;
  status: EventStatus;
  dna?: EventDNA;
  posterConcept?: PosterConcept;
  schedulePlan?: EventSchedulePlan;
  foodMenu?: FoodMenuPlan;
  resourcePlan?: ResourceVendorPlan;
  entertainmentPlan?: GamesEntertainmentPlan;
  speechesPlan?: SpeechesAnnouncementsPlan;
  entryMode?: 'open' | 'invite_only';
  moderationNote?: string;
  createdAt: string;
  updatedAt: string;
}

export type TaskPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type TaskStatus = 'Pending' | 'In Progress' | 'Completed';

export interface TaskDoc {
  id: string;
  eventId: string;
  ownerId: string;
  title: string;
  phase: 'Pre-Event' | 'Setup' | 'Live Show' | 'Wrap-Up';
  assignee: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type RSVPStatus = 'Pending' | 'Accept' | 'Decline' | 'Maybe';

export interface GuestDoc {
  id: string;
  eventId: string;
  ownerId: string;
  name: string;
  email: string;
  phone: string;
  group: string;
  rsvpStatus: RSVPStatus;
  plusOnes: number;
  mealPreference: 'Standard' | 'Vegetarian' | 'Vegan' | 'Jain' | 'No Preference';
  inviteToken: string;
  checkedIn: boolean;
  checkedInAt?: string;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReviewDoc {
  id: string;
  eventId: string;
  reviewerName: string;
  rating: number;
  comment: string;
  suggestion: string;
  createdAt: string;
}

export interface SentimentSummary {
  eventId: string;
  overallMood: string;
  positivePercent: number;
  neutralPercent: number;
  negativePercent: number;
  positiveHighlights: string[];
  negativePoints: string[];
  commonComplaints: string[];
  appreciatedActivities: string[];
  improvementSuggestions: string[];
  analyzedAt: string;
}

export interface SavedIdeaDoc {
  id: string;
  ownerId: string;
  eventId?: string;
  category: EventCategory;
  budget: number;
  audienceType: string;
  uniqueTheme: string;
  decorationConcept: string;
  activities: string[];
  dressCode: string;
  music: string;
  specialExperiences: string[];
  createdAt: string;
}

export interface ActivityLogDoc {
  id: string;
  ownerId: string;
  eventId?: string;
  actor: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface DashboardPayload {
  stats: {
    totalEvents: number;
    upcomingEvents: number;
    completedEvents: number;
    pendingTasks: number;
    totalGuests: number;
    confirmedGuests: number;
    totalBudget: number;
    totalActual: number;
  };
  events: EventDoc[];
  budgets: BudgetPlanDoc[];
  tasks: TaskDoc[];
  activity: ActivityLogDoc[];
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

export interface SimulationResult {
  before: SimulationMetrics;
  after: SimulationMetrics;
  deltas: {
    guests: number;
    budget: number;
    perGuestBudget: number;
    foodPlates: number;
    tablesOf8: number;
    staffRecommended: number;
    setupLeadHours: number;
  };
  warnings: string[];
  recommendations: string[];
}

export interface ReportPayload {
  generatedAt: string;
  event: EventDoc;
  budget: BudgetPlanDoc;
  metrics: {
    totalTasks: number;
    completedTasks: number;
    invitedGuests: number;
    acceptedHeadcount: number;
    declinedCount: number;
    maybeCount: number;
    checkedInCount: number;
    reviewCount: number;
    averageRating: number;
    budgetVariance: number;
  };
  tasks: TaskDoc[];
  guests?: GuestDoc[];
  guestMealCounts?: Record<string, number>;
  reviews: ReviewDoc[];
  sentiment: SentimentSummary | null;
}

export type WorkspaceSection =
  | 'overview'
  | 'events'
  | 'dreamspace'
  | 'dna'
  | 'experience'
  | 'budget'
  | 'voice'
  | 'surprise'
  | 'posters'
  | 'simulator'
  | 'emergency'
  | 'tasks'
  | 'guests'
  | 'reviews'
  | 'reports'
  | 'profile'
  | 'admin';

export type DreamspaceEventType =
  | 'Wedding'
  | 'Engagement'
  | 'Birthday'
  | 'College Fest'
  | 'Farewell'
  | 'Corporate Event'
  | 'Conference'
  | 'Other';

export type DreamspaceVenueType =
  | 'Outdoor garden'
  | 'Convention hall'
  | 'Hotel ballroom'
  | 'Open ground'
  | 'Home'
  | 'Other';

export type DreamspaceBudgetCategory =
  | 'Stage & Mandap'
  | 'Entrance Decoration'
  | 'Floral Decoration'
  | 'Lighting'
  | 'Guest Seating'
  | 'Dining Decoration'
  | 'Backdrop & Props'
  | 'Installation & Labour'
  | 'Transportation'
  | 'Contingency';

export type DreamspaceAreaKey =
  | 'stage'
  | 'entrance'
  | 'seating'
  | 'dining'
  | 'lighting_overall';

export type DreamspaceEditArea =
  | 'stage'
  | 'entrance'
  | 'seating'
  | 'dining'
  | 'lighting'
  | 'floral'
  | 'backdrop';

export interface DreamspaceVenueImage {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  angleLabel: string;
  url: string;
  uploadedAt: string;
}

export type DreamspaceCategoryCapMap = Partial<Record<DreamspaceBudgetCategory, number>>;

export interface DreamspaceMaterialQuantity {
  item: string;
  quantity: string;
  unitEstimateINR: number;
  category: DreamspaceBudgetCategory;
  basis: string;
}

export interface DreamspaceBudgetAllocation {
  category: DreamspaceBudgetCategory;
  percentage: number;
  allocatedAmount: number;
  capAmount?: number;
  capApplied: boolean;
  rationale: string;
}

export interface DreamspaceBudgetPlan {
  totalBudget: number;
  currency: 'INR';
  allocatedTotal: number;
  remainingBuffer: number;
  perGuestDecorINR: number;
  venueAreaSqFt: number | null;
  feasible: boolean;
  feasibilityLevel: 'Comfortable' | 'Tight' | 'Challenging' | 'Infeasible';
  warnings: string[];
  alternatives: string[];
  allocations: DreamspaceBudgetAllocation[];
  materialQuantities: DreamspaceMaterialQuantity[];
  disclaimer: string;
  calculatedAt: string;
}

export interface DreamspaceColorSwatch {
  name: string;
  hex: string;
  usage: string;
}

export interface DreamspaceSectionDetail {
  area: DreamspaceEditArea;
  title: string;
  description: string;
  materials: string[];
  estimatedQuantities: string[];
  estimatedCostINR: number;
  category: DreamspaceBudgetCategory;
}

export interface DreamspaceStoryboardScene {
  sceneNumber: number;
  title: string;
  cameraMovement: string;
  durationSec: number;
  areaKey: DreamspaceAreaKey | 'venue_original' | 'hero_reveal';
  narration: string;
  prompt: string;
}

export interface DreamspaceImageAsset {
  area: DreamspaceAreaKey;
  label: string;
  status: 'pending' | 'ready' | 'failed';
  mode: 'live' | 'demo' | 'none';
  url?: string;
  filename?: string;
  promptUsed?: string;
  referenceUsed?: boolean;
  labelText: string;
  error?: string;
  updatedAt: string;
}

export interface DreamspaceVideoAsset {
  status: 'idle' | 'generating' | 'ready' | 'storyboard_preview' | 'failed';
  mode: 'live' | 'storyboard_preview' | 'none';
  url?: string;
  filename?: string;
  durationSec?: number;
  labelText: string;
  notice?: string;
  error?: string;
  updatedAt: string;
}

export interface DreamspaceEventDoc {
  id: string;
  ownerId: string;
  linkedEventId?: string;
  eventName: string;
  eventType: DreamspaceEventType;
  eventDate: string;
  location: string;
  expectedGuests: number;
  totalBudget: number;
  currency: 'INR';
  categoryLimits: DreamspaceCategoryCapMap;
  venueType: DreamspaceVenueType;
  venueDimensions?: {
    lengthFt?: number;
    widthFt?: number;
    heightFt?: number;
  };
  indoorOutdoor: 'Indoor' | 'Outdoor' | 'Hybrid';
  venueImages: DreamspaceVenueImage[];
  preferences: {
    theme: string;
    colors: string;
    floralPreferences: string;
    lightingStyle: string;
    stageBackdrop: string;
    styleDirection: 'Traditional' | 'Modern' | 'Fusion';
    additionalInstructions: string;
  };
  budgetPlan: DreamspaceBudgetPlan;
  selectedConceptId?: string;
  comparisonVideo?: DreamspaceVideoAsset;
  createdAt: string;
  updatedAt: string;
}

export interface DreamspaceConceptDoc {
  conceptId: string;
  dreamspaceEventId: string;
  ownerId: string;
  orderIndex: number;
  conceptName: string;
  tagline: string;
  themeDescription: string;
  styleTier: string;
  generationMode: 'live' | 'demo';
  colorPalette: DreamspaceColorSwatch[];
  highlights: string[];
  decorationSections: DreamspaceSectionDetail[];
  materials: string[];
  estimatedQuantities: Record<string, string>;
  estimatedCosts: Record<DreamspaceBudgetCategory, number>;
  budgetTotal: number;
  remainingBudget: number;
  imageGenerationPrompts: Record<DreamspaceAreaKey, string>;
  videoStoryboard: DreamspaceStoryboardScene[];
  images: Record<DreamspaceAreaKey, DreamspaceImageAsset>;
  video: DreamspaceVideoAsset;
  selected: boolean;
  activeVersionIndex: number;
  disclaimer: string;
  createdAt: string;
  updatedAt: string;
}

export interface DreamspaceVersionDoc {
  id: string;
  conceptId: string;
  dreamspaceEventId: string;
  ownerId: string;
  versionNumber: number;
  label: string;
  instruction?: string;
  editedArea?: DreamspaceEditArea;
  costDeltaINR: number;
  createdAt: string;
}

export interface DreamspaceJobDoc {
  id: string;
  ownerId: string;
  dreamspaceEventId: string;
  conceptId?: string;
  type: 'concept_images' | 'area_image' | 'concept_video' | 'comparison_video';
  status: 'queued' | 'running' | 'completed' | 'failed';
  progressPct: number;
  stageMessage: string;
  mode?: 'live' | 'demo' | 'storyboard_preview';
  targetArea?: DreamspaceAreaKey;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DreamspaceEditPreview {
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

export interface DreamspaceCapabilities {
  aiConfigured: boolean;
  hfConfigured?: boolean;
  textModel: string;
  imageModel: string;
  videoModel: string;
  mediaStorage: string;
  paidMediaNote: string;
}

export const DREAMSPACE_EVENT_TYPES: DreamspaceEventType[] = [
  'Wedding',
  'Engagement',
  'Birthday',
  'College Fest',
  'Farewell',
  'Corporate Event',
  'Conference',
  'Other',
];

export const DREAMSPACE_VENUE_TYPES: DreamspaceVenueType[] = [
  'Outdoor garden',
  'Convention hall',
  'Hotel ballroom',
  'Open ground',
  'Home',
  'Other',
];

export const DREAMSPACE_BUDGET_CATEGORIES: DreamspaceBudgetCategory[] = [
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
