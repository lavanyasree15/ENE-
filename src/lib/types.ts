export type UserRole = 'organizer' | 'admin';

export type EventCategory =
  | 'Wedding'
  | 'College Fest'
  | 'Birthday'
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
  preferredLanguage: 'English' | 'Telugu' | 'Hindi';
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
  preferredLanguage: 'English' | 'Telugu' | 'Hindi';
  themePreferences: string;
  status: EventStatus;
  dna?: EventDNA;
  posterConcept?: PosterConcept;
  schedulePlan?: EventSchedulePlan;
  foodMenu?: FoodMenuPlan;
  resourcePlan?: ResourceVendorPlan;
  entertainmentPlan?: GamesEntertainmentPlan;
  speechesPlan?: SpeechesAnnouncementsPlan;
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
