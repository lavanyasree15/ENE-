import crypto from 'node:crypto';
import { calculateBudgetPlan } from './calculations.ts';
import { getCollections, makeId, recordActivity } from './db.ts';
import type { EventDoc, GuestDoc, ReviewDoc, TaskDoc } from './types.ts';

function inviteToken(): string {
  return crypto.randomBytes(6).toString('hex');
}

export async function seedStarterEventsForUser(userId: string, userName: string): Promise<EventDoc[]> {
  const cols = await getCollections();
  const now = new Date();
  const plusDays = (d: number) => new Date(now.getTime() + d * 86400000).toISOString().slice(0, 10);

  const farewell: EventDoc = {
    id: makeId('evt'),
    ownerId: userId,
    ownerName: userName,
    name: 'Batch of 2026 Courtyard Farewell',
    category: 'Farewell Party',
    date: plusDays(28),
    startTime: '18:00',
    endTime: '22:30',
    venue: 'North Quad Stone Courtyard',
    venueCapacity: 320,
    expectedGuests: 280,
    budget: 240000,
    location: 'Hyderabad, Telangana',
    audienceType: 'Final-year engineering students & faculty',
    purpose: 'Celebrate four unforgettable years with tributes, acoustic sets, and batch portraits.',
    preferredLanguage: 'English',
    themePreferences: 'Warm festoon lighting, blue hour courtyard, cream linen lounges',
    status: 'Upcoming',
    dna: {
      themeName: 'Twilight Courtyard Keepsake',
      themeSummary: 'Nostalgic evening courtyard illuminated by Edison bulb canopies, archival photo lines, and acoustic campus melodies.',
      colorPalette: [
        { name: 'Ocean Blue', hex: '#142B46', usage: 'Stage backdrop & printed invitations' },
        { name: 'Warm Cream', hex: '#F5F0E6', usage: 'Lounge drapery & table linens' },
        { name: 'Aqua Glass', hex: '#8ED6D1', usage: 'Welcome mocktail bar & signage' },
        { name: 'Accent Gold', hex: '#E6A64C', usage: 'Lantern glow & award crests' },
      ],
      decorationIdeas: [
        'Suspended Edison bulb canopy across the stone courtyard',
        'Polaroid memory clothesline spanning 40+ candid batch moments',
        'Long communal timber tables with brass votives and eucalyptus sprigs',
      ],
      dressCode: 'Coastal smart-formal: deep navy, ivory, champagne, or aqua accents',
      musicSuggestions: ['Indie Telugu & English acoustic trio at arrival', 'Nostalgic 2022–2026 batch medley', 'Upbeat retro-pop vinyl closing set'],
      ambience: 'Intimate, glowing, celebratory twilight gathering',
      invitationStyle: 'Digital vertical keepsake card with QR entry pass & Spotify playlist link',
      activitySuggestions: ['60-second faculty roast & toast', 'Instant photo guestbook table', 'Time-capsule postcard station for 2031'],
      generatedAt: now.toISOString(),
    },
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  const wedding: EventDoc = {
    id: makeId('evt'),
    ownerId: userId,
    ownerName: userName,
    name: 'Meera & Arjun Coastal Reception',
    category: 'Wedding',
    date: plusDays(62),
    startTime: '18:30',
    endTime: '23:30',
    venue: 'Sea Breeze Heritage Pavilion',
    venueCapacity: 400,
    expectedGuests: 340,
    budget: 1450000,
    location: 'Visakhapatnam, Andhra Pradesh',
    audienceType: 'Extended family, friends & colleagues',
    purpose: 'An understated coastal evening blending heritage brass rituals with relaxed courtyard dining.',
    preferredLanguage: 'Telugu',
    themePreferences: 'Ivory silk drapes, brass lanterns, fresh jasmine and eucalyptus',
    status: 'Planning',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  const summit: EventDoc = {
    id: makeId('evt'),
    ownerId: userId,
    ownerName: userName,
    name: 'Deccan Product & Design Summit',
    category: 'Corporate Event',
    date: plusDays(-14),
    startTime: '09:30',
    endTime: '18:00',
    venue: 'Oak Hall Auditorium',
    venueCapacity: 220,
    expectedGuests: 195,
    budget: 520000,
    location: 'Bengaluru, Karnataka',
    audienceType: 'Product leads, engineers & founders',
    purpose: 'Full-day single-track summit showcasing practical product craft and peer roundtables.',
    preferredLanguage: 'English',
    themePreferences: 'Minimalist warm oak, crisp ocean-blue lighting, zero visual clutter',
    status: 'Completed',
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };

  const createdEvents = [farewell, wedding, summit];
  await cols.events.insertMany(createdEvents.map((e) => ({ ...e })));

  // Budgets
  const budgets = [
    calculateBudgetPlan({
      eventId: farewell.id,
      category: farewell.category,
      totalBudget: farewell.budget,
      expectedGuests: farewell.expectedGuests,
      actualOverrides: { Venue: 46000, 'Food & Catering': 58000, Decoration: 31000, Entertainment: 32000 },
    }),
    calculateBudgetPlan({
      eventId: wedding.id,
      category: wedding.category,
      totalBudget: wedding.budget,
      expectedGuests: wedding.expectedGuests,
      actualOverrides: { Venue: 350000, Photography: 135000 },
    }),
    calculateBudgetPlan({
      eventId: summit.id,
      category: summit.category,
      totalBudget: summit.budget,
      expectedGuests: summit.expectedGuests,
      actualOverrides: {
        Venue: 142000,
        'Food & Catering': 138000,
        Decoration: 49000,
        Entertainment: 71000,
        Photography: 54000,
        Miscellaneous: 48000,
      },
    }),
  ];
  await cols.budgets.insertMany(budgets.map((b) => ({ ...b })));

  // Tasks
  const tasks: TaskDoc[] = [
    {
      id: makeId('tsk'),
      eventId: farewell.id,
      ownerId: userId,
      title: 'Confirm acoustic trio soundcheck slot',
      phase: 'Setup',
      assignee: 'Rohan Kulkarni',
      dueDate: plusDays(12),
      priority: 'High',
      status: 'In Progress',
      notes: 'Stage power check by 4:00 PM',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: makeId('tsk'),
      eventId: farewell.id,
      ownerId: userId,
      title: 'Finalize vegetarian & vegan starter counts',
      phase: 'Pre-Event',
      assignee: userName,
      dueDate: plusDays(6),
      priority: 'Critical',
      status: 'Pending',
      notes: 'Sync directly with live RSVP dashboard',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: makeId('tsk'),
      eventId: farewell.id,
      ownerId: userId,
      title: 'Print polaroid memory wall timeline',
      phase: 'Pre-Event',
      assignee: 'Ananya Rao',
      dueDate: plusDays(18),
      priority: 'Medium',
      status: 'Completed',
      notes: '120 photos sorted chronologically',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: makeId('tsk'),
      eventId: wedding.id,
      ownerId: userId,
      title: 'Lock floral & brass lantern vendor contract',
      phase: 'Pre-Event',
      assignee: userName,
      dueDate: plusDays(21),
      priority: 'High',
      status: 'In Progress',
      notes: 'Verify reusable ceremony arch dimensions',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: makeId('tsk'),
      eventId: summit.id,
      ownerId: userId,
      title: 'Publish speaker slide decks and recap photos',
      phase: 'Wrap-Up',
      assignee: 'Vikram Nair',
      dueDate: plusDays(-7),
      priority: 'Low',
      status: 'Completed',
      notes: 'Shared with 182 checked-in attendees',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
  ];
  await cols.tasks.insertMany(tasks.map((t) => ({ ...t })));

  // Guests
  const guests: GuestDoc[] = [
    {
      id: makeId('gst'),
      eventId: farewell.id,
      ownerId: userId,
      name: 'Kavya Reddy',
      email: 'kavya.reddy@example.edu',
      phone: '+91 98480 11223',
      group: 'Class Rep',
      rsvpStatus: 'Accept',
      plusOnes: 0,
      mealPreference: 'Vegetarian',
      inviteToken: inviteToken(),
      checkedIn: false,
      note: 'Presenting the batch toast',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: makeId('gst'),
      eventId: farewell.id,
      ownerId: userId,
      name: 'Siddharth Menon',
      email: 'sid.menon@example.edu',
      phone: '+91 98480 44556',
      group: 'Music Club',
      rsvpStatus: 'Accept',
      plusOnes: 1,
      mealPreference: 'Standard',
      inviteToken: inviteToken(),
      checkedIn: false,
      note: 'Bringing acoustic guitar',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: makeId('gst'),
      eventId: farewell.id,
      ownerId: userId,
      name: 'Prof. Lakshmi Narayana',
      email: 'l.narayana@example.edu',
      phone: '+91 98480 77889',
      group: 'Faculty',
      rsvpStatus: 'Maybe',
      plusOnes: 1,
      mealPreference: 'Jain',
      inviteToken: inviteToken(),
      checkedIn: false,
      note: 'Confirming travel schedule',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
    {
      id: makeId('gst'),
      eventId: summit.id,
      ownerId: userId,
      name: 'Neha Deshmukh',
      email: 'neha.d@example.com',
      phone: '+91 99001 23456',
      group: 'Speaker',
      rsvpStatus: 'Accept',
      plusOnes: 0,
      mealPreference: 'Vegan',
      inviteToken: inviteToken(),
      checkedIn: true,
      checkedInAt: now.toISOString(),
      note: 'Opening keynote',
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
  ];
  await cols.guests.insertMany(guests.map((g) => ({ ...g })));

  // Reviews for completed summit
  const reviews: ReviewDoc[] = [
    {
      id: makeId('rev'),
      eventId: summit.id,
      reviewerName: 'Priya Subramanian',
      rating: 5,
      comment: 'The auditorium acoustics and concise 30-minute talk slots kept energy high all day. Coffee breaks actually ran on schedule.',
      suggestion: 'Add two more power strips in the back seating row for laptops.',
      createdAt: now.toISOString(),
    },
    {
      id: makeId('rev'),
      eventId: summit.id,
      reviewerName: 'Karthik Varma',
      rating: 4,
      comment: 'Fantastic keynote lineup and clean signage. Lunch queue moved quickly once the second table opened.',
      suggestion: 'Open the second lunch counter 10 minutes earlier next edition.',
      createdAt: now.toISOString(),
    },
    {
      id: makeId('rev'),
      eventId: summit.id,
      reviewerName: 'Divya Iyer',
      rating: 5,
      comment: 'Loved the roundtable format and warm ambient lighting—felt much more thoughtful than typical tech conferences.',
      suggestion: 'Share attendee directory ahead of time for easier networking.',
      createdAt: now.toISOString(),
    },
  ];
  await cols.reviews.insertMany(reviews.map((r) => ({ ...r })));

  await recordActivity(userId, userName, 'Starter Workspace Ready', 'Loaded 3 sample events with budgets, tasks, guests, and feedback.');
  return createdEvents;
}
