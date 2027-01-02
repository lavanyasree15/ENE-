import './telemetry.js';
import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  AiServiceError,
  analyzeFeedbackSentiment,
  generateEmergencyPlan,
  generateEventDNA,
  generateFoodMenu,
  generateGamesEntertainmentPlan,
  generateGuestListSuggestions,
  generatePosterConcept,
  generateResourceVendorPlan,
  generateScheduleAndTasks,
  generateSpeechesAnnouncements,
  generateSurpriseIdea,
  parseVoiceToEvent,
} from './server/ai.ts';
import {
  hashPassword,
  isAdminConfigured,
  requireAdmin,
  requireAuth,
  signToken,
  verifyEnvAdminPasscode,
  verifyPassword,
} from './server/auth.ts';
import { calculateBudgetPlan, runWhatIfSimulation } from './server/calculations.ts';
import {
  closeDb,
  connectDb,
  getAdminConfig,
  getCollections,
  getDatabaseStatus,
  isDatabaseUnavailableError,
  makeId,
  pingDb,
  recordActivity,
  saveAdminConfig,
  toSafeUser,
} from './server/db.ts';
import { seedStarterEventsForUser } from './server/starterSeed.ts';
import type {
  BudgetAllocationItem,
  EventCategory,
  EventDoc,
  EventStatus,
  GuestDoc,
  RSVPStatus,
  ReviewDoc,
  SavedIdeaDoc,
  TaskDoc,
  TaskPriority,
  TaskStatus,
  UserDoc,
} from './server/types.ts';
import { broadcastToEvent, initWebSocketServer } from './server/ws.ts';
import { dreamspaceRouter } from './server/dreamspace/router.ts';

const VALID_CATEGORIES: EventCategory[] = [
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

const VALID_STATUSES: EventStatus[] = ['Planning', 'Upcoming', 'Completed', 'Flagged'];
const VALID_TASK_STATUSES: TaskStatus[] = ['Pending', 'In Progress', 'Completed'];
const VALID_TASK_PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High', 'Critical'];
const VALID_RSVP: RSVPStatus[] = ['Pending', 'Accept', 'Decline', 'Maybe'];
const VALID_LANGUAGES = ['English', 'Telugu', 'Hindi', 'Tamil', 'Kannada'] as const;

function asString(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val.trim() : fallback;
}

function asNumber(val: unknown, fallback: number): number {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function asyncRoute(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

async function findOwnedEvent(eventId: string, userId: string, role: string): Promise<EventDoc | null> {
  if (typeof eventId !== 'string' || !eventId) return null;
  const { events } = await getCollections();
  const event = await events.findOne({ id: eventId }, { projection: { _id: 0 } });
  if (!event) return null;
  if (event.ownerId !== userId && role !== 'admin') return null;
  return event;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);

    // Allow requests from the Vercel frontend
  const allowedOrigins = [
    'https://ene-fawn.vercel.app',
  ];

  app.use((req, res, next) => {
    const origin = req.headers.origin;

    if (origin && allowedOrigins.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }

    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS'
    );

    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization'
    );

    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }

    next();
  });
  
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/dreamspace/events/') && req.path.endsWith('/venue-images')) {
      express.json({ limit: '25mb' })(req, res, next);
      return;
    }
    express.json({ limit: '2mb' })(req, res, next);
  });

  // Minimal health check (no secrets or internal URIs exposed)
  app.get('/api/health', asyncRoute(async (_req, res) => {
    await pingDb();
    const dbStatus = getDatabaseStatus();
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      database: {
        provider: dbStatus.provider,
        configured: dbStatus.configured,
        connected: dbStatus.connected,
        dbName: dbStatus.dbName,
        migratedFromJson: dbStatus.migratedFromJson,
        lastError: dbStatus.lastError,
      },
    });
  }));

  // ============================================
  // AUTHENTICATION & ADMIN SETUP
  // ============================================

  app.get('/api/admin/setup-status', asyncRoute(async (_req, res) => {
    const hasEnvPass = Boolean(process.env.ADMIN_PASSCODE?.trim());
    const adminConfig = await getAdminConfig();
    res.json({
      adminConfigured: await isAdminConfigured(),
      usesEnvPasscode: hasEnvPass,
      claimed: Boolean(adminConfig?.claimed),
    });
  }));

  app.post('/api/admin/claim', asyncRoute(async (req, res) => {
    if (process.env.ADMIN_PASSCODE?.trim()) {
      res.status(403).json({ error: 'Admin access is managed by server environment configuration.' });
      return;
    }
    const existingAdminConfig = await getAdminConfig();
    if (existingAdminConfig?.claimed) {
      res.status(409).json({ error: 'An administrator account has already been claimed.' });
      return;
    }
    const name = asString(req.body?.name, 'Platform Admin');
    const email = asString(req.body?.email).toLowerCase();
    const password = asString(req.body?.password);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Enter a valid administrator email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
      return;
    }
    const { hash, salt } = hashPassword(password);
    const now = new Date().toISOString();

    const { users } = await getCollections();
    let user: UserDoc | null = await users.findOne({ email }, { projection: { _id: 0 } });
    if (user) {
      user.role = 'admin';
      user.passwordHash = hash;
      user.passwordSalt = salt;
      user.name = name || user.name;
      await users.updateOne(
        { id: user.id },
        {
          $set: {
            role: 'admin',
            passwordHash: hash,
            passwordSalt: salt,
            name: user.name,
          },
        }
      );
    } else {
      user = {
        id: makeId('usr'),
        name,
        email,
        passwordHash: hash,
        passwordSalt: salt,
        role: 'admin',
        organization: 'ENE-Repeat Admin',
        city: 'Hyderabad',
        preferredLanguage: 'English',
        suspended: false,
        createdAt: now,
      };
      await users.insertOne({ ...user });
    }

    await saveAdminConfig({
      claimed: true,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      claimedAt: now,
    });
    const token = signToken(user);
    res.status(201).json({ token, user: toSafeUser(user) });
  }));

  app.post('/api/auth/register', asyncRoute(async (req, res) => {
    const name = asString(req.body?.name);
    const email = asString(req.body?.email).toLowerCase();
    const password = asString(req.body?.password);
    const organization = asString(req.body?.organization);
    const city = asString(req.body?.city);
    const preferredLanguage = VALID_LANGUAGES.includes(req.body?.preferredLanguage)
      ? req.body.preferredLanguage
      : 'English';

    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }

    const { users } = await getCollections();
    const existing = await users.findOne({ email }, { projection: { _id: 0, id: 1 } });
    if (existing) {
      res.status(409).json({ error: 'An account with that email already exists.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const user: UserDoc = {
      id: makeId('usr'),
      name,
      email,
      passwordHash: hash,
      passwordSalt: salt,
      role: 'organizer',
      organization,
      city,
      preferredLanguage,
      suspended: false,
      createdAt: new Date().toISOString(),
    };
    await users.insertOne({ ...user });

    const token = signToken(user);
    res.status(201).json({ token, user: toSafeUser(user) });
  }));

  app.post('/api/auth/login', asyncRoute(async (req, res) => {
    const email = asString(req.body?.email).toLowerCase();
    const password = asString(req.body?.password);

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const { users } = await getCollections();
    // Env-configured admin passcode login override
    if (process.env.ADMIN_PASSCODE?.trim() && verifyEnvAdminPasscode(password)) {
      let adminUser: UserDoc | null = await users.findOne({ email }, { projection: { _id: 0 } });
      if (!adminUser) {
        const { hash, salt } = hashPassword(password);
        adminUser = {
          id: makeId('usr'),
          name: 'Platform Admin',
          email,
          passwordHash: hash,
          passwordSalt: salt,
          role: 'admin',
          organization: 'ENE-Repeat Admin',
          city: '',
          preferredLanguage: 'English',
          suspended: false,
          createdAt: new Date().toISOString(),
        };
        await users.insertOne({ ...adminUser });
      } else if (adminUser.role !== 'admin') {
        adminUser.role = 'admin';
        await users.updateOne({ id: adminUser.id }, { $set: { role: 'admin' } });
      }
      const token = signToken(adminUser);
      res.json({ token, user: toSafeUser(adminUser) });
      return;
    }

    const user = await users.findOne({ email }, { projection: { _id: 0 } });
    if (!user || !verifyPassword(password, user.passwordHash, user.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    if (user.suspended) {
      res.status(403).json({ error: 'Your account has been suspended. Contact an administrator.' });
      return;
    }

    const token = signToken(user);
    res.json({ token, user: toSafeUser(user) });
  }));

  app.get('/api/auth/me', requireAuth, asyncRoute(async (req, res) => {
    const { users } = await getCollections();
    const user = await users.findOne({ id: req.user!.sub }, { projection: { _id: 0 } });
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: toSafeUser(user) });
  }));

  app.patch('/api/auth/profile', requireAuth, asyncRoute(async (req, res) => {
    const { users } = await getCollections();
    const user = await users.findOne({ id: req.user!.sub }, { projection: { _id: 0 } });
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const patch: Partial<UserDoc> = {};
    const name = asString(req.body?.name);
    if (name.length >= 2) {
      user.name = name;
      patch.name = name;
    }
    if (typeof req.body?.organization === 'string') {
      user.organization = req.body.organization.trim().slice(0, 120);
      patch.organization = user.organization;
    }
    if (typeof req.body?.city === 'string') {
      user.city = req.body.city.trim().slice(0, 80);
      patch.city = user.city;
    }
    if (VALID_LANGUAGES.includes(req.body?.preferredLanguage)) {
      user.preferredLanguage = req.body.preferredLanguage;
      patch.preferredLanguage = user.preferredLanguage;
    }
    if (Object.keys(patch).length > 0) {
      await users.updateOne({ id: user.id }, { $set: patch });
    }
    res.json({ user: toSafeUser(user) });
  }));

  // ============================================
  // DASHBOARD SUMMARY & STARTER DATA
  // ============================================

  app.get('/api/dashboard', requireAuth, asyncRoute(async (req, res) => {
    const cols = await getCollections();
    const userId = req.user!.sub;
    const isAdmin = req.user!.role === 'admin';
    const projection = { _id: 0 };

    const events = await cols.events
      .find(isAdmin ? {} : { ownerId: userId }, { projection })
      .sort({ createdAt: -1 })
      .toArray();
    const eventIds = events.map((e) => e.id);

    const [tasks, budgets, guests, activity] = await Promise.all([
      eventIds.length > 0
        ? cols.tasks.find({ eventId: { $in: eventIds } }, { projection }).sort({ createdAt: -1 }).toArray()
        : Promise.resolve([]),
      eventIds.length > 0
        ? cols.budgets.find({ eventId: { $in: eventIds } }, { projection }).toArray()
        : Promise.resolve([]),
      eventIds.length > 0
        ? cols.guests.find({ eventId: { $in: eventIds } }, { projection }).sort({ createdAt: -1 }).toArray()
        : Promise.resolve([]),
      cols.activityLog
        .find(isAdmin ? {} : { ownerId: userId }, { projection })
        .sort({ createdAt: -1 })
        .limit(12)
        .toArray(),
    ]);

    const totalBudget = events.reduce((sum, e) => sum + e.budget, 0);
    const totalActual = budgets.reduce((sum, b) => sum + b.actualTotal, 0);

    res.json({
      stats: {
        totalEvents: events.length,
        upcomingEvents: events.filter((e) => e.status === 'Upcoming' || e.status === 'Planning').length,
        completedEvents: events.filter((e) => e.status === 'Completed').length,
        pendingTasks: tasks.filter((t) => t.status !== 'Completed').length,
        totalGuests: guests.reduce((sum, g) => sum + 1 + g.plusOnes, 0),
        confirmedGuests: guests
          .filter((g) => g.rsvpStatus === 'Accept')
          .reduce((sum, g) => sum + 1 + g.plusOnes, 0),
        totalBudget,
        totalActual,
      },
      events,
      budgets,
      tasks,
      activity,
    });
  }));

  app.post('/api/dashboard/load-starter', requireAuth, asyncRoute(async (req, res) => {
    const { events } = await getCollections();
    const existing = await events
      .find({ ownerId: req.user!.sub }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    if (existing.length > 0) {
      res.json({ events: existing, message: 'Workspace already has events.' });
      return;
    }
    const created = await seedStarterEventsForUser(req.user!.sub, req.user!.name);
    res.status(201).json({ events: created });
  }));

  // ============================================
  // EVENTS CRUD
  // ============================================

  app.get('/api/events', requireAuth, asyncRoute(async (req, res) => {
    const { events } = await getCollections();
    const filter = req.user!.role === 'admin' ? {} : { ownerId: req.user!.sub };
    const list = await events
      .find(filter, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    res.json({ events: list });
  }));

  app.post('/api/events', requireAuth, asyncRoute(async (req, res) => {
    const name = asString(req.body?.name);
    const category = VALID_CATEGORIES.includes(req.body?.category) ? req.body.category : 'Celebration';
    const date = asString(req.body?.date);
    const venue = asString(req.body?.venue);
    const location = asString(req.body?.location);
    const expectedGuests = Math.max(1, Math.min(50000, Math.round(asNumber(req.body?.expectedGuests, 100))));
    const budget = Math.max(5000, Math.min(500000000, Math.round(asNumber(req.body?.budget, 150000))));
    const venueCapacity = Math.max(expectedGuests, Math.round(asNumber(req.body?.venueCapacity, Math.ceil(expectedGuests * 1.15))));
    const audienceType = asString(req.body?.audienceType, 'Friends & Family');
    const purpose = asString(req.body?.purpose, 'Celebrate a memorable milestone together');
    const preferredLanguage = VALID_LANGUAGES.includes(req.body?.preferredLanguage)
      ? req.body.preferredLanguage
      : 'English';
    const themePreferences = asString(req.body?.themePreferences);
    const status: EventStatus = VALID_STATUSES.includes(req.body?.status) ? req.body.status : 'Planning';

    if (name.length < 2) {
      res.status(400).json({ error: 'Event name is required (at least 2 characters).' });
      return;
    }
    if (!date) {
      res.status(400).json({ error: 'Event date is required.' });
      return;
    }

    const now = new Date().toISOString();
    const event: EventDoc = {
      id: makeId('evt'),
      ownerId: req.user!.sub,
      ownerName: req.user!.name,
      name,
      category,
      date,
      startTime: asString(req.body?.startTime, '18:00'),
      endTime: asString(req.body?.endTime, '22:00'),
      venue: venue || 'To Be Confirmed',
      venueCapacity,
      expectedGuests,
      budget,
      location: location || 'India',
      audienceType,
      purpose,
      preferredLanguage,
      themePreferences,
      status,
      createdAt: now,
      updatedAt: now,
    };

    const cols = await getCollections();
    const budgetPlan = calculateBudgetPlan({
      eventId: event.id,
      category: event.category,
      totalBudget: event.budget,
      expectedGuests: event.expectedGuests,
    });
    await cols.events.insertOne({ ...event });
    await cols.budgets.replaceOne({ eventId: event.id }, { ...budgetPlan }, { upsert: true });

    const activity = await recordActivity(
      event.ownerId,
      req.user!.name,
      'Created Event',
      `${event.name} (${event.category}, ₹${event.budget.toLocaleString('en-IN')})`,
      event.id
    );
    broadcastToEvent(event.id, event.ownerId, 'activity:added', { activity });
    res.status(201).json({ event, budget: budgetPlan });
  }));

  app.get('/api/events/:id', requireAuth, asyncRoute(async (req, res) => {
    const event = await findOwnedEvent(req.params.id, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const cols = await getCollections();
    const projection = { _id: 0 };
    const [budgetDoc, tasks, guests, reviews, sentimentDoc, emergencyPlans] = await Promise.all([
      cols.budgets.findOne({ eventId: event.id }, { projection }),
      cols.tasks.find({ eventId: event.id }, { projection }).sort({ createdAt: -1 }).toArray(),
      cols.guests.find({ eventId: event.id }, { projection }).sort({ createdAt: -1 }).toArray(),
      cols.reviews.find({ eventId: event.id }, { projection }).sort({ createdAt: -1 }).toArray(),
      cols.sentiments.findOne({ eventId: event.id }, { projection }),
      cols.emergencyPlans.find({ eventId: event.id }, { projection }).sort({ createdAt: -1 }).toArray(),
    ]);
    const budget = budgetDoc
      ?? calculateBudgetPlan({
        eventId: event.id,
        category: event.category,
        totalBudget: event.budget,
        expectedGuests: event.expectedGuests,
      });
    res.json({ event, budget, tasks, guests, reviews, sentiment: sentimentDoc || null, emergencyPlans });
  }));

  app.patch('/api/events/:id', requireAuth, asyncRoute(async (req, res) => {
    const event = await findOwnedEvent(req.params.id, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.name === 'string' && body.name.trim().length >= 2) event.name = body.name.trim();
    if (VALID_CATEGORIES.includes(body.category)) event.category = body.category;
    if (typeof body.date === 'string' && body.date.trim()) event.date = body.date.trim();
    if (typeof body.startTime === 'string') event.startTime = body.startTime.trim();
    if (typeof body.endTime === 'string') event.endTime = body.endTime.trim();
    if (typeof body.venue === 'string') event.venue = body.venue.trim();
    if (typeof body.location === 'string') event.location = body.location.trim();
    if (typeof body.audienceType === 'string') event.audienceType = body.audienceType.trim();
    if (typeof body.purpose === 'string') event.purpose = body.purpose.trim();
    if (body.entryMode === 'open' || body.entryMode === 'invite_only') {
      event.entryMode = body.entryMode;
    }
    if (VALID_LANGUAGES.includes(body.preferredLanguage)) event.preferredLanguage = body.preferredLanguage;
    if (typeof body.themePreferences === 'string') event.themePreferences = body.themePreferences.trim();
    if (VALID_STATUSES.includes(body.status)) event.status = body.status;
    if (body.expectedGuests !== undefined) {
      event.expectedGuests = Math.max(1, Math.min(50000, Math.round(asNumber(body.expectedGuests, event.expectedGuests))));
    }
    if (body.venueCapacity !== undefined) {
      event.venueCapacity = Math.max(10, Math.min(100000, Math.round(asNumber(body.venueCapacity, event.venueCapacity))));
    }
    if (body.budget !== undefined) {
      event.budget = Math.max(5000, Math.min(500000000, Math.round(asNumber(body.budget, event.budget))));
    }
    event.updatedAt = new Date().toISOString();

    const cols = await getCollections();
    const existingBudget = await cols.budgets.findOne({ eventId: event.id }, { projection: { _id: 0 } });
    const actualMap: Partial<Record<BudgetAllocationItem['category'], number>> = {};
    if (existingBudget) {
      for (const a of existingBudget.allocations) actualMap[a.category] = a.actualAmount;
    }
    const updatedBudget = calculateBudgetPlan({
      eventId: event.id,
      category: event.category,
      totalBudget: event.budget,
      expectedGuests: event.expectedGuests,
      existingActuals: actualMap,
    });

    await Promise.all([
      cols.events.replaceOne({ id: event.id }, { ...event }),
      cols.budgets.replaceOne({ eventId: event.id }, { ...updatedBudget }, { upsert: true }),
    ]);

    broadcastToEvent(event.id, event.ownerId, 'event:updated', { event, budget: updatedBudget });
    res.json({ event, budget: updatedBudget });
  }));

  app.delete('/api/events/:id', requireAuth, asyncRoute(async (req, res) => {
    const event = await findOwnedEvent(req.params.id, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const cols = await getCollections();
    await Promise.all([
      cols.events.deleteOne({ id: event.id }),
      cols.budgets.deleteMany({ eventId: event.id }),
      cols.tasks.deleteMany({ eventId: event.id }),
      cols.guests.deleteMany({ eventId: event.id }),
      cols.reviews.deleteMany({ eventId: event.id }),
      cols.sentiments.deleteMany({ eventId: event.id }),
      cols.emergencyPlans.deleteMany({ eventId: event.id }),
    ]);
    res.json({ deleted: true, id: event.id });
  }));

  // ============================================
  // BUDGET MAGIC SLIDER
  // ============================================

  app.post('/api/budgets/calculate', requireAuth, asyncRoute(async (req, res) => {
    const eventId = asString(req.body?.eventId);
    const totalBudget = asNumber(req.body?.totalBudget, 150000);
    const expectedGuests = asNumber(req.body?.expectedGuests, 100);
    const category: EventCategory = VALID_CATEGORIES.includes(req.body?.category)
      ? req.body.category
      : 'Celebration';
    const percentageOverrides = req.body?.percentageOverrides && typeof req.body.percentageOverrides === 'object'
      ? req.body.percentageOverrides
      : undefined;
    const actualOverrides = req.body?.actualOverrides && typeof req.body.actualOverrides === 'object'
      ? req.body.actualOverrides
      : undefined;

    if (eventId) {
      const event = await findOwnedEvent(eventId, req.user!.sub, req.user!.role);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      const cols = await getCollections();
      const prev = await cols.budgets.findOne({ eventId: event.id }, { projection: { _id: 0 } });
      const existingActuals: Partial<Record<BudgetAllocationItem['category'], number>> = {};
      if (prev) {
        for (const a of prev.allocations) existingActuals[a.category] = a.actualAmount;
      }
      const plan = calculateBudgetPlan({
        eventId: event.id,
        category: event.category,
        totalBudget,
        expectedGuests,
        percentageOverrides,
        actualOverrides,
        existingActuals,
      });

      if (req.body?.persist === true) {
        event.budget = plan.totalBudget;
        event.updatedAt = new Date().toISOString();
        await Promise.all([
          cols.events.updateOne(
            { id: event.id },
            { $set: { budget: event.budget, updatedAt: event.updatedAt } }
          ),
          cols.budgets.replaceOne({ eventId: event.id }, { ...plan }, { upsert: true }),
        ]);
        await recordActivity(event.ownerId, req.user!.name, 'Updated Budget', `Set ₹${plan.totalBudget.toLocaleString('en-IN')} for ${event.name}`, event.id);
        broadcastToEvent(event.id, event.ownerId, 'budget:updated', { budget: plan });
      }
      res.json({ budget: plan });
      return;
    }

    const plan = calculateBudgetPlan({
      eventId: 'preview',
      category,
      totalBudget,
      expectedGuests,
      percentageOverrides,
      actualOverrides,
    });
    res.json({ budget: plan });
  }));

  // ============================================
  // WHAT-IF SIMULATOR
  // ============================================

  app.post('/api/simulator/run', requireAuth, (req, res) => {
    const body = req.body || {};
    const result = runWhatIfSimulation({
      baseGuests: asNumber(body.baseGuests, 100),
      baseBudget: asNumber(body.baseBudget, 200000),
      baseVenueCapacity: asNumber(body.baseVenueCapacity, 150),
      baseDate: asString(body.baseDate),
      baseResources: asNumber(body.baseResources, 8),
      newGuests: asNumber(body.newGuests, 100),
      newBudget: asNumber(body.newBudget, 200000),
      newVenueCapacity: asNumber(body.newVenueCapacity, 150),
      newDate: asString(body.newDate),
      newResources: asNumber(body.newResources, 8),
    });
    res.json(result);
  });

  // ============================================
  // AI ENDPOINTS (SERVER-SIDE GEMINI)
  // ============================================

  app.post('/api/ai/event-dna', requireAuth, async (req, res) => {
    try {
      const eventId = asString(req.body?.eventId);
      const event = eventId ? await findOwnedEvent(eventId, req.user!.sub, req.user!.role) : null;
      if (eventId && !event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }

      const dna = await generateEventDNA({
        name: asString(req.body?.name, event?.name || 'Untitled Celebration'),
        category: VALID_CATEGORIES.includes(req.body?.category)
          ? req.body.category
          : event?.category || 'Celebration',
        budget: asNumber(req.body?.budget, event?.budget || 150000),
        expectedGuests: asNumber(req.body?.expectedGuests, event?.expectedGuests || 100),
        audienceType: asString(req.body?.audienceType, event?.audienceType || 'General Guests'),
        themePreferences: asString(req.body?.themePreferences, event?.themePreferences || ''),
        purpose: asString(req.body?.purpose, event?.purpose || 'Memorable celebration'),
        preferredLanguage: asString(req.body?.preferredLanguage, event?.preferredLanguage || 'English'),
      });

      if (event) {
        event.dna = dna;
        event.updatedAt = new Date().toISOString();
        const { events } = await getCollections();
        await events.updateOne(
          { id: event.id },
          { $set: { dna, updatedAt: event.updatedAt } }
        );
        await recordActivity(event.ownerId, req.user!.name, 'Generated Event DNA', `${dna.themeName} for ${event.name}`, event.id);
        broadcastToEvent(event.id, event.ownerId, 'event:updated', { event });
      }
      res.json({ dna });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate Event DNA.' });
    }
  });

  app.post('/api/ai/voice-parse', requireAuth, async (req, res) => {
    try {
      const transcript = asString(req.body?.transcript);
      if (transcript.length < 6) {
        res.status(400).json({ error: 'Please speak or enter a longer event description.' });
        return;
      }
      const languageHint = asString(req.body?.languageHint, 'English');
      const parsed = await parseVoiceToEvent(transcript, languageHint);
      res.json({ parsed });
    } catch (err) {
      const status = err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to parse voice description.' });
    }
  });

  app.post('/api/ai/surprise-me', requireAuth, async (req, res) => {
    try {
      const category: EventCategory = VALID_CATEGORIES.includes(req.body?.category)
        ? req.body.category
        : 'Celebration';
      const audienceType = asString(req.body?.audienceType, 'Young adults & friends');
      const budget = Math.max(5000, asNumber(req.body?.budget, 150000));
      const idea = await generateSurpriseIdea({ category, audienceType, budget });
      res.json({ idea });
    } catch (err) {
      const status = err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate idea.' });
    }
  });

  app.get('/api/ideas', requireAuth, asyncRoute(async (req, res) => {
    const { savedIdeas } = await getCollections();
    const ideas = await savedIdeas
      .find({ ownerId: req.user!.sub }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    res.json({ ideas });
  }));

  app.post('/api/ideas', requireAuth, asyncRoute(async (req, res) => {
    const body = req.body || {};
    const uniqueTheme = asString(body.uniqueTheme);
    if (!uniqueTheme) {
      res.status(400).json({ error: 'Idea theme is required.' });
      return;
    }
    const idea: SavedIdeaDoc = {
      id: makeId('idea'),
      ownerId: req.user!.sub,
      eventId: asString(body.eventId) || undefined,
      category: VALID_CATEGORIES.includes(body.category) ? body.category : 'Celebration',
      budget: Math.max(5000, asNumber(body.budget, 150000)),
      audienceType: asString(body.audienceType, 'Guests'),
      uniqueTheme,
      decorationConcept: asString(body.decorationConcept),
      activities: Array.isArray(body.activities) ? body.activities.map(String).slice(0, 8) : [],
      dressCode: asString(body.dressCode),
      music: asString(body.music),
      specialExperiences: Array.isArray(body.specialExperiences)
        ? body.specialExperiences.map(String).slice(0, 8)
        : [],
      createdAt: new Date().toISOString(),
    };
    const { savedIdeas } = await getCollections();
    await savedIdeas.insertOne({ ...idea });
    res.status(201).json({ idea });
  }));

  app.delete('/api/ideas/:id', requireAuth, asyncRoute(async (req, res) => {
    const { savedIdeas } = await getCollections();
    const target = await savedIdeas.findOne({ id: req.params.id }, { projection: { _id: 0 } });
    if (!target || (target.ownerId !== req.user!.sub && req.user!.role !== 'admin')) {
      res.status(404).json({ error: 'Saved idea not found.' });
      return;
    }
    await savedIdeas.deleteOne({ id: req.params.id });
    res.json({ deleted: true });
  }));

  app.post('/api/ai/poster-concept', requireAuth, async (req, res) => {
    try {
      const eventId = asString(req.body?.eventId);
      const event = eventId ? await findOwnedEvent(eventId, req.user!.sub, req.user!.role) : null;
      const concept = await generatePosterConcept({
        eventName: asString(req.body?.eventName, event?.name || 'Special Celebration'),
        category: VALID_CATEGORIES.includes(req.body?.category)
          ? req.body.category
          : event?.category || 'Celebration',
        date: asString(req.body?.date, event?.date || 'Upcoming Date'),
        venue: asString(req.body?.venue, event?.venue || 'Venue TBA'),
        visualTheme: asString(req.body?.visualTheme, 'Ocean Twilight Gold'),
        format: asString(req.body?.format, 'Instagram Square'),
        preferredLanguage: asString(req.body?.preferredLanguage, event?.preferredLanguage || 'English'),
      });
      if (event) {
        event.posterConcept = concept;
        event.updatedAt = new Date().toISOString();
        const { events } = await getCollections();
        await events.updateOne(
          { id: event.id },
          { $set: { posterConcept: concept, updatedAt: event.updatedAt } }
        );
      }
      res.json({ concept });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate poster copy.' });
    }
  });

  app.post('/api/ai/emergency-plan', requireAuth, async (req, res) => {
    try {
      const eventId = asString(req.body?.eventId);
      const event = await findOwnedEvent(eventId, req.user!.sub, req.user!.role);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      const scenario = asString(req.body?.scenario);
      if (!scenario) {
        res.status(400).json({ error: 'Select an emergency scenario.' });
        return;
      }
      const generated = await generateEmergencyPlan({
        eventName: event.name,
        category: event.category,
        expectedGuests: event.expectedGuests,
        budget: event.budget,
        venue: event.venue,
        scenario,
      });
      const plan = {
        id: makeId('emg'),
        eventId: event.id,
        scenario,
        ...generated,
        createdAt: new Date().toISOString(),
      };
      const { emergencyPlans } = await getCollections();
      await emergencyPlans.insertOne({ ...plan });
      await recordActivity(event.ownerId, req.user!.name, 'Contingency Plan Ready', `${scenario} plan for ${event.name}`, event.id);
      res.status(201).json({ plan });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate emergency plan.' });
    }
  });

  app.post('/api/ai/schedule-plan', requireAuth, async (req, res) => {
    try {
      const eventId = asString(req.body?.eventId);
      const event = await findOwnedEvent(eventId, req.user!.sub, req.user!.role);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      const addTasks = Boolean(req.body?.addTasks);
      const { schedulePlan, suggestedTasks } = await generateScheduleAndTasks({
        eventName: event.name,
        category: event.category,
        date: event.date,
        startTime: event.startTime || '18:00',
        endTime: event.endTime || '22:00',
        venue: event.venue,
        expectedGuests: event.expectedGuests,
        purpose: event.purpose,
      });

      const cols = await getCollections();
      event.schedulePlan = schedulePlan;
      event.updatedAt = new Date().toISOString();

      const createdTasks: TaskDoc[] = [];
      if (addTasks && suggestedTasks.length > 0) {
        const now = new Date().toISOString();
        for (const item of suggestedTasks) {
          const task: TaskDoc = {
            id: makeId('tsk'),
            eventId: event.id,
            ownerId: event.ownerId,
            title: item.title,
            phase: item.phase,
            assignee: item.assignee,
            dueDate: event.date,
            priority: item.priority,
            status: 'Pending',
            notes: item.notes,
            createdAt: now,
            updatedAt: now,
          };
          createdTasks.push(task);
        }
        await cols.tasks.insertMany(createdTasks.map((t) => ({ ...t })));
        for (const task of createdTasks) {
          broadcastToEvent(event.id, event.ownerId, 'task:created', { task });
        }
      }

      await cols.events.updateOne(
        { id: event.id },
        { $set: { schedulePlan, updatedAt: event.updatedAt } }
      );
      await recordActivity(
        event.ownerId,
        req.user!.name,
        'Generated Run-of-Show',
        `${schedulePlan.slots.length} timeline slots${createdTasks.length ? ` + ${createdTasks.length} tasks` : ''} for ${event.name}`,
        event.id
      );
      broadcastToEvent(event.id, event.ownerId, 'event:updated', { event });
      res.json({ schedulePlan, suggestedTasks, createdTasks });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate schedule.' });
    }
  });

  app.post('/api/ai/food-menu', requireAuth, async (req, res) => {
    try {
      const eventId = asString(req.body?.eventId);
      const event = await findOwnedEvent(eventId, req.user!.sub, req.user!.role);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      const dietaryPreference = asString(req.body?.dietaryPreference, 'Mixed (Vegetarian & Non-Vegetarian)').slice(0, 120);
      const foodMenu = await generateFoodMenu({
        eventName: event.name,
        category: event.category,
        expectedGuests: event.expectedGuests,
        budget: event.budget,
        location: event.location,
        dietaryPreference,
        audienceType: event.audienceType,
      });
      event.foodMenu = foodMenu;
      event.updatedAt = new Date().toISOString();
      const { events } = await getCollections();
      await events.updateOne(
        { id: event.id },
        { $set: { foodMenu, updatedAt: event.updatedAt } }
      );
      await recordActivity(event.ownerId, req.user!.name, 'Generated Food Menu', `${dietaryPreference} menu for ${event.name}`, event.id);
      broadcastToEvent(event.id, event.ownerId, 'event:updated', { event });
      res.json({ foodMenu });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate food menu.' });
    }
  });

  app.post('/api/ai/resource-plan', requireAuth, async (req, res) => {
    try {
      const eventId = asString(req.body?.eventId);
      const event = await findOwnedEvent(eventId, req.user!.sub, req.user!.role);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      const resourcePlan = await generateResourceVendorPlan({
        eventName: event.name,
        category: event.category,
        expectedGuests: event.expectedGuests,
        budget: event.budget,
        venue: event.venue,
        location: event.location,
      });
      event.resourcePlan = resourcePlan;
      event.updatedAt = new Date().toISOString();
      const { events } = await getCollections();
      await events.updateOne(
        { id: event.id },
        { $set: { resourcePlan, updatedAt: event.updatedAt } }
      );
      await recordActivity(event.ownerId, req.user!.name, 'Generated Vendor Plan', `${resourcePlan.vendors.length} vendors & equipment plan for ${event.name}`, event.id);
      broadcastToEvent(event.id, event.ownerId, 'event:updated', { event });
      res.json({ resourcePlan });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate vendors & resources plan.' });
    }
  });

  app.post('/api/ai/entertainment-plan', requireAuth, async (req, res) => {
    try {
      const eventId = asString(req.body?.eventId);
      const event = await findOwnedEvent(eventId, req.user!.sub, req.user!.role);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      const entertainmentPlan = await generateGamesEntertainmentPlan({
        eventName: event.name,
        category: event.category,
        expectedGuests: event.expectedGuests,
        budget: event.budget,
        audienceType: event.audienceType,
        purpose: event.purpose,
      });
      event.entertainmentPlan = entertainmentPlan;
      event.updatedAt = new Date().toISOString();
      const { events } = await getCollections();
      await events.updateOne(
        { id: event.id },
        { $set: { entertainmentPlan, updatedAt: event.updatedAt } }
      );
      await recordActivity(event.ownerId, req.user!.name, 'Generated Games & Acts', `Entertainment plan for ${event.name}`, event.id);
      broadcastToEvent(event.id, event.ownerId, 'event:updated', { event });
      res.json({ entertainmentPlan });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate games & entertainment plan.' });
    }
  });

  app.post('/api/ai/speeches', requireAuth, async (req, res) => {
    try {
      const eventId = asString(req.body?.eventId);
      const event = await findOwnedEvent(eventId, req.user!.sub, req.user!.role);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      const language = asString(req.body?.language, event.preferredLanguage || 'English').slice(0, 40);
      const tone = asString(req.body?.tone, 'Warm & Celebratory').slice(0, 60);
      const speechesPlan = await generateSpeechesAnnouncements({
        eventName: event.name,
        category: event.category,
        date: event.date,
        venue: event.venue,
        audienceType: event.audienceType,
        purpose: event.purpose,
        language,
        tone,
      });
      event.speechesPlan = speechesPlan;
      event.updatedAt = new Date().toISOString();
      const { events } = await getCollections();
      await events.updateOne(
        { id: event.id },
        { $set: { speechesPlan, updatedAt: event.updatedAt } }
      );
      await recordActivity(event.ownerId, req.user!.name, 'Generated Speeches', `${language} speeches & announcements for ${event.name}`, event.id);
      broadcastToEvent(event.id, event.ownerId, 'event:updated', { event });
      res.json({ speechesPlan });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate speeches.' });
    }
  });

  app.post('/api/ai/guest-suggestions', requireAuth, async (req, res) => {
    try {
      const eventId = asString(req.body?.eventId);
      const event = await findOwnedEvent(eventId, req.user!.sub, req.user!.role);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      const count = Math.max(4, Math.min(20, Math.round(asNumber(req.body?.count, 8))));
      const suggestions = await generateGuestListSuggestions({
        eventName: event.name,
        category: event.category,
        audienceType: event.audienceType,
        count,
      });
      const { guests } = await getCollections();
      const now = new Date().toISOString();
      const createdGuests: GuestDoc[] = [];
      for (const s of suggestions) {
        const guest: GuestDoc = {
          id: makeId('gst'),
          eventId: event.id,
          ownerId: event.ownerId,
          name: s.name,
          email: '',
          phone: '',
          group: s.group,
          rsvpStatus: 'Pending',
          plusOnes: Math.max(0, Math.min(5, Math.round(s.plusOnes || 0))),
          mealPreference: ['Standard', 'Vegetarian', 'Vegan', 'Jain', 'No Preference'].includes(s.mealPreference)
            ? s.mealPreference
            : 'No Preference',
          inviteToken: crypto.randomBytes(6).toString('hex'),
          checkedIn: false,
          note: s.note || '',
          createdAt: now,
          updatedAt: now,
        };
        createdGuests.push(guest);
      }
      if (createdGuests.length > 0) {
        await guests.insertMany(createdGuests.map((g) => ({ ...g })));
        for (const guest of createdGuests) {
          broadcastToEvent(event.id, event.ownerId, 'guest:updated', { guest });
        }
      }
      await recordActivity(event.ownerId, req.user!.name, 'Generated Guest List', `Added ${createdGuests.length} starter guest entries to ${event.name}`, event.id);
      res.status(201).json({ guests: createdGuests });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Failed to generate guest list.' });
    }
  });

  app.post('/api/events/:id/generate-blueprint', requireAuth, asyncRoute(async (req, res) => {
    const event = await findOwnedEvent(req.params.id, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error: 'Live AI generation requires GEMINI_API_KEY in Settings > Secrets.',
      });
      return;
    }
    const dietaryPreference = asString(req.body?.dietaryPreference, 'Mixed (Vegetarian & Non-Vegetarian)').slice(0, 120);
    const tone = asString(req.body?.tone, 'Warm & Celebratory').slice(0, 60);

    const results = await Promise.allSettled([
      generateEventDNA({
        name: event.name,
        category: event.category,
        budget: event.budget,
        expectedGuests: event.expectedGuests,
        audienceType: event.audienceType,
        themePreferences: event.themePreferences,
        purpose: event.purpose,
        preferredLanguage: event.preferredLanguage,
      }),
      generateScheduleAndTasks({
        eventName: event.name,
        category: event.category,
        date: event.date,
        startTime: event.startTime || '18:00',
        endTime: event.endTime || '22:00',
        venue: event.venue,
        expectedGuests: event.expectedGuests,
        purpose: event.purpose,
      }),
      generatePosterConcept({
        eventName: event.name,
        category: event.category,
        date: event.date,
        venue: `${event.venue}, ${event.location}`,
        visualTheme: event.themePreferences || 'Champagne Gold & Ivory',
        format: 'WhatsApp Invite',
        preferredLanguage: event.preferredLanguage,
      }),
      generateFoodMenu({
        eventName: event.name,
        category: event.category,
        expectedGuests: event.expectedGuests,
        budget: event.budget,
        location: event.location,
        dietaryPreference,
        audienceType: event.audienceType,
      }),
      generateResourceVendorPlan({
        eventName: event.name,
        category: event.category,
        expectedGuests: event.expectedGuests,
        budget: event.budget,
        venue: event.venue,
        location: event.location,
      }),
      generateGamesEntertainmentPlan({
        eventName: event.name,
        category: event.category,
        expectedGuests: event.expectedGuests,
        budget: event.budget,
        audienceType: event.audienceType,
        purpose: event.purpose,
      }),
      generateSpeechesAnnouncements({
        eventName: event.name,
        category: event.category,
        date: event.date,
        venue: event.venue,
        audienceType: event.audienceType,
        purpose: event.purpose,
        language: event.preferredLanguage,
        tone,
      }),
    ]);

    const [dnaRes, schedRes, posterRes, menuRes, vendorRes, gamesRes, speechRes] = results;
    const cols = await getCollections();
    const createdTasks: TaskDoc[] = [];

    if (dnaRes.status === 'fulfilled') event.dna = dnaRes.value;
    if (schedRes.status === 'fulfilled') {
      event.schedulePlan = schedRes.value.schedulePlan;
      const existingCount = await cols.tasks.countDocuments({ eventId: event.id });
      if (existingCount === 0 && schedRes.value.suggestedTasks.length > 0) {
        const now = new Date().toISOString();
        for (const item of schedRes.value.suggestedTasks) {
          const task: TaskDoc = {
            id: makeId('tsk'),
            eventId: event.id,
            ownerId: event.ownerId,
            title: item.title,
            phase: item.phase,
            assignee: item.assignee,
            dueDate: event.date,
            priority: item.priority,
            status: 'Pending',
            notes: item.notes,
            createdAt: now,
            updatedAt: now,
          };
          createdTasks.push(task);
        }
        await cols.tasks.insertMany(createdTasks.map((t) => ({ ...t })));
      }
    }
    if (posterRes.status === 'fulfilled') event.posterConcept = posterRes.value;
    if (menuRes.status === 'fulfilled') event.foodMenu = menuRes.value;
    if (vendorRes.status === 'fulfilled') event.resourcePlan = vendorRes.value;
    if (gamesRes.status === 'fulfilled') event.entertainmentPlan = gamesRes.value;
    if (speechRes.status === 'fulfilled') event.speechesPlan = speechRes.value;

    const fulfilledCount = results.filter((r) => r.status === 'fulfilled').length;
    if (fulfilledCount === 0) {
      const firstRejected = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      const err = firstRejected?.reason;
      const status = err instanceof AiServiceError ? err.status : 502;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Unable to generate AI blueprint.' });
      return;
    }

    event.updatedAt = new Date().toISOString();
    await cols.events.replaceOne({ id: event.id }, { ...event });
    await recordActivity(event.ownerId, req.user!.name, 'Generated Full AI Blueprint', `${fulfilledCount}/7 modules generated for ${event.name}`, event.id);
    broadcastToEvent(event.id, event.ownerId, 'event:updated', { event });

    const [budgetDoc, tasks] = await Promise.all([
      cols.budgets.findOne({ eventId: event.id }, { projection: { _id: 0 } }),
      cols.tasks.find({ eventId: event.id }, { projection: { _id: 0 } }).sort({ createdAt: -1 }).toArray(),
    ]);
    const budget = budgetDoc
      ?? calculateBudgetPlan({
        eventId: event.id,
        category: event.category,
        totalBudget: event.budget,
        expectedGuests: event.expectedGuests,
      });
    res.json({ event, budget, tasks, generatedModules: fulfilledCount });
  }));

  // ============================================
  // TASKS & REAL-TIME UPDATES
  // ============================================

  app.get('/api/events/:eventId/tasks', requireAuth, asyncRoute(async (req, res) => {
    const event = await findOwnedEvent(req.params.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const { tasks } = await getCollections();
    const list = await tasks
      .find({ eventId: event.id }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    res.json({ tasks: list });
  }));

  app.post('/api/events/:eventId/tasks', requireAuth, asyncRoute(async (req, res) => {
    const event = await findOwnedEvent(req.params.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const title = asString(req.body?.title);
    if (title.length < 2) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }
    const now = new Date().toISOString();
    const task: TaskDoc = {
      id: makeId('tsk'),
      eventId: event.id,
      ownerId: event.ownerId,
      title,
      phase: ['Pre-Event', 'Setup', 'Live Show', 'Wrap-Up'].includes(req.body?.phase)
        ? req.body.phase
        : 'Pre-Event',
      assignee: asString(req.body?.assignee, req.user!.name),
      dueDate: asString(req.body?.dueDate, event.date),
      priority: VALID_TASK_PRIORITIES.includes(req.body?.priority) ? req.body.priority : 'Medium',
      status: VALID_TASK_STATUSES.includes(req.body?.status) ? req.body.status : 'Pending',
      notes: asString(req.body?.notes),
      createdAt: now,
      updatedAt: now,
    };
    const { tasks } = await getCollections();
    await tasks.insertOne({ ...task });
    broadcastToEvent(event.id, event.ownerId, 'task:created', { task });
    await recordActivity(event.ownerId, req.user!.name, 'Added Task', `${task.title} (${event.name})`, event.id);
    res.status(201).json({ task });
  }));

  app.patch('/api/tasks/:id', requireAuth, asyncRoute(async (req, res) => {
    const { tasks } = await getCollections();
    const task = await tasks.findOne({ id: req.params.id }, { projection: { _id: 0 } });
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const event = await findOwnedEvent(task.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.title === 'string' && body.title.trim()) task.title = body.title.trim();
    if (['Pre-Event', 'Setup', 'Live Show', 'Wrap-Up'].includes(body.phase)) task.phase = body.phase;
    if (typeof body.assignee === 'string') task.assignee = body.assignee.trim();
    if (typeof body.dueDate === 'string') task.dueDate = body.dueDate.trim();
    if (VALID_TASK_PRIORITIES.includes(body.priority)) task.priority = body.priority;
    if (VALID_TASK_STATUSES.includes(body.status)) task.status = body.status;
    if (typeof body.notes === 'string') task.notes = body.notes.trim();
    task.updatedAt = new Date().toISOString();
    await tasks.replaceOne({ id: task.id }, { ...task });
    broadcastToEvent(event.id, event.ownerId, 'task:updated', { task });
    res.json({ task });
  }));

  app.delete('/api/tasks/:id', requireAuth, asyncRoute(async (req, res) => {
    const { tasks } = await getCollections();
    const task = await tasks.findOne({ id: req.params.id }, { projection: { _id: 0 } });
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const event = await findOwnedEvent(task.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    await tasks.deleteOne({ id: task.id });
    broadcastToEvent(event.id, event.ownerId, 'task:deleted', { id: task.id });
    res.json({ deleted: true });
  }));

  // ============================================
  // GUESTS, INVITE LINKS & QR CHECK-IN
  // ============================================

  app.get('/api/events/:eventId/guests', requireAuth, asyncRoute(async (req, res) => {
    const event = await findOwnedEvent(req.params.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const { guests } = await getCollections();
    const list = await guests
      .find({ eventId: event.id }, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .toArray();
    res.json({ guests: list });
  }));

  app.post('/api/events/:eventId/guests', requireAuth, asyncRoute(async (req, res) => {
    const event = await findOwnedEvent(req.params.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const name = asString(req.body?.name);
    if (name.length < 2) {
      res.status(400).json({ error: 'Guest name is required.' });
      return;
    }
    const now = new Date().toISOString();
    const guest: GuestDoc = {
      id: makeId('gst'),
      eventId: event.id,
      ownerId: event.ownerId,
      name,
      email: asString(req.body?.email),
      phone: asString(req.body?.phone),
      group: asString(req.body?.group, 'General'),
      rsvpStatus: VALID_RSVP.includes(req.body?.rsvpStatus) ? req.body.rsvpStatus : 'Pending',
      plusOnes: Math.max(0, Math.min(10, Math.round(asNumber(req.body?.plusOnes, 0)))),
      mealPreference: ['Standard', 'Vegetarian', 'Vegan', 'Jain', 'No Preference'].includes(
        req.body?.mealPreference
      )
        ? req.body.mealPreference
        : 'No Preference',
      inviteToken: crypto.randomBytes(6).toString('hex'),
      checkedIn: false,
      note: asString(req.body?.note),
      createdAt: now,
      updatedAt: now,
    };
    const { guests } = await getCollections();
    await guests.insertOne({ ...guest });
    broadcastToEvent(event.id, event.ownerId, 'guest:updated', { guest });
    res.status(201).json({ guest });
  }));

  app.patch('/api/guests/:id', requireAuth, asyncRoute(async (req, res) => {
    const { guests } = await getCollections();
    const guest = await guests.findOne({ id: req.params.id }, { projection: { _id: 0 } });
    if (!guest) {
      res.status(404).json({ error: 'Guest not found.' });
      return;
    }
    const event = await findOwnedEvent(guest.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.name === 'string' && body.name.trim()) guest.name = body.name.trim();
    if (typeof body.email === 'string') guest.email = body.email.trim();
    if (typeof body.phone === 'string') guest.phone = body.phone.trim();
    if (typeof body.group === 'string') guest.group = body.group.trim();
    if (VALID_RSVP.includes(body.rsvpStatus)) guest.rsvpStatus = body.rsvpStatus;
    if (body.plusOnes !== undefined) guest.plusOnes = Math.max(0, Math.min(10, Math.round(asNumber(body.plusOnes, 0))));
    if (['Standard', 'Vegetarian', 'Vegan', 'Jain', 'No Preference'].includes(body.mealPreference)) {
      guest.mealPreference = body.mealPreference;
    }
    if (typeof body.checkedIn === 'boolean') {
      guest.checkedIn = body.checkedIn;
      guest.checkedInAt = body.checkedIn ? new Date().toISOString() : undefined;
    }
    if (typeof body.note === 'string') guest.note = body.note.trim();
    guest.updatedAt = new Date().toISOString();
    await guests.replaceOne({ id: guest.id }, { ...guest });
    broadcastToEvent(event.id, event.ownerId, 'guest:updated', { guest });
    res.json({ guest });
  }));

  app.post('/api/guests/checkin-token', requireAuth, asyncRoute(async (req, res) => {
    const rawInput = asString(req.body?.inviteToken).trim();
    if (!rawInput) {
      res.status(400).json({ error: 'Check-in code or invitation QR is required.' });
      return;
    }
    // Accept either the raw pass code or a full /rsvp/<token> invitation URL
    const rsvpUrlMatch = rawInput.match(/\/rsvp\/([^/?#\s]+)/i);
    const token = rsvpUrlMatch ? decodeURIComponent(rsvpUrlMatch[1]) : rawInput;
    const expectedEventId = asString(req.body?.eventId).trim();

    const { guests } = await getCollections();
    const guest = await guests.findOne({ inviteToken: token }, { projection: { _id: 0 } });
    if (!guest) {
      res.status(404).json({ error: 'Invalid pass: no invited guest matches that QR code.' });
      return;
    }
    const event = await findOwnedEvent(guest.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(403).json({ error: 'Access denied: this pass belongs to another organizer event.' });
      return;
    }
    if (expectedEventId && guest.eventId !== expectedEventId) {
      res.status(403).json({
        error: `Access denied: this pass is for "${event.name}", not the currently selected event.`,
      });
      return;
    }

    if (guest.checkedIn) {
      res.json({
        guest,
        eventName: event.name,
        alreadyCheckedIn: true,
        declinedWarning: false,
      });
      return;
    }

    if (guest.rsvpStatus === 'Decline') {
      res.json({
        guest,
        eventName: event.name,
        alreadyCheckedIn: false,
        declinedWarning: true,
      });
      return;
    }

    guest.checkedIn = true;
    guest.checkedInAt = new Date().toISOString();
    if (guest.rsvpStatus === 'Pending') guest.rsvpStatus = 'Accept';
    guest.updatedAt = new Date().toISOString();
    await guests.replaceOne({ id: guest.id }, { ...guest });
    broadcastToEvent(event.id, event.ownerId, 'guest:updated', { guest });
    await recordActivity(
      event.ownerId,
      req.user!.name,
      'Verified QR Check-In',
      `${guest.name} (${guest.group}) verified & checked in to ${event.name}`,
      event.id
    );
    res.json({
      guest,
      eventName: event.name,
      alreadyCheckedIn: false,
      declinedWarning: false,
    });
  }));

  app.delete('/api/guests/:id', requireAuth, asyncRoute(async (req, res) => {
    const { guests } = await getCollections();
    const guest = await guests.findOne({ id: req.params.id }, { projection: { _id: 0 } });
    if (!guest) {
      res.status(404).json({ error: 'Guest not found.' });
      return;
    }
    const event = await findOwnedEvent(guest.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    await guests.deleteOne({ id: guest.id });
    broadcastToEvent(event.id, event.ownerId, 'guest:deleted', { id: guest.id });
    res.json({ deleted: true });
  }));

  // ============================================
  // PUBLIC RSVP (NO LOGIN REQUIRED)
  // ============================================

  app.get('/api/public/events/:eventId/join', asyncRoute(async (req, res) => {
    const eventId = asString(req.params.eventId);
    if (!eventId) {
      res.status(404).json({ error: 'Event QR link not found.' });
      return;
    }
    const cols = await getCollections();
    const event = await cols.events.findOne({ id: eventId }, { projection: { _id: 0 } });
    if (!event) {
      res.status(404).json({ error: 'Event not found or no longer available.' });
      return;
    }
    res.json({
      event: {
        id: event.id,
        name: event.name,
        category: event.category,
        date: event.date,
        startTime: event.startTime || '',
        endTime: event.endTime,
        venue: event.venue,
        location: event.location,
        dressCode: event.dna?.dressCode || '',
        themeName: event.dna?.themeName || '',
        entryMode: event.entryMode || 'open',
      },
    });
  }));

  app.post('/api/public/events/:eventId/join', asyncRoute(async (req, res) => {
    const eventId = asString(req.params.eventId);
    if (!eventId) {
      res.status(404).json({ error: 'Event QR link not found.' });
      return;
    }
    const name = asString(req.body?.name).slice(0, 80);
    if (name.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    const cols = await getCollections();
    const event = await cols.events.findOne({ id: eventId }, { projection: { _id: 0 } });
    if (!event) {
      res.status(404).json({ error: 'Event not found or no longer available.' });
      return;
    }
    if (event.entryMode === 'invite_only') {
      res.status(403).json({
        error: 'This event is invite-only. Please present your unique personal QR invitation at the entrance.',
      });
      return;
    }

    const email = asString(req.body?.email).slice(0, 120);
    const phone = asString(req.body?.phone).slice(0, 30);
    const group = asString(req.body?.group, 'Guest').slice(0, 40) || 'Guest';
    const plusOnes = Math.max(0, Math.min(5, Math.round(asNumber(req.body?.plusOnes, 0))));
    const validMeals: GuestDoc['mealPreference'][] = [
      'Standard',
      'Vegetarian',
      'Vegan',
      'Jain',
      'No Preference',
    ];
    const mealPreference: GuestDoc['mealPreference'] = validMeals.includes(req.body?.mealPreference)
      ? req.body.mealPreference
      : 'No Preference';
    const note = asString(req.body?.note).slice(0, 300);
    const now = new Date().toISOString();

    const guest: GuestDoc = {
      id: makeId('gst'),
      eventId: event.id,
      ownerId: event.ownerId,
      name,
      email,
      phone,
      group,
      rsvpStatus: 'Accept',
      plusOnes,
      mealPreference,
      inviteToken: crypto.randomBytes(6).toString('hex'),
      checkedIn: true,
      checkedInAt: now,
      note,
      createdAt: now,
      updatedAt: now,
    };

    await cols.guests.insertOne({ ...guest });
    broadcastToEvent(event.id, event.ownerId, 'guest:updated', { guest });
    await recordActivity(
      event.ownerId,
      guest.name,
      'Joined via Event QR',
      `Checked in to ${event.name}${plusOnes > 0 ? ` (+${plusOnes})` : ''}`,
      event.id
    );

    res.status(201).json({
      ok: true,
      guest: {
        name: guest.name,
        group: guest.group,
        plusOnes: guest.plusOnes,
        mealPreference: guest.mealPreference,
        inviteToken: guest.inviteToken,
        checkedIn: guest.checkedIn,
        checkedInAt: guest.checkedInAt,
      },
    });
  }));

  app.get('/api/public/rsvp/:token', asyncRoute(async (req, res) => {
    const token = asString(req.params.token);
    if (!token) {
      res.status(404).json({ error: 'Invitation link not found or expired.' });
      return;
    }
    const cols = await getCollections();
    const guest = await cols.guests.findOne({ inviteToken: token }, { projection: { _id: 0 } });
    if (!guest) {
      res.status(404).json({ error: 'Invitation link not found or expired.' });
      return;
    }
    const event = await cols.events.findOne({ id: guest.eventId }, { projection: { _id: 0 } });
    if (!event) {
      res.status(404).json({ error: 'Event no longer available.' });
      return;
    }
    res.json({
      event: {
        name: event.name,
        category: event.category,
        date: event.date,
        startTime: event.startTime || '',
        endTime: event.endTime,
        venue: event.venue,
        location: event.location,
        dressCode: event.dna?.dressCode || '',
        themeName: event.dna?.themeName || '',
      },
      guest: {
        name: guest.name,
        rsvpStatus: guest.rsvpStatus,
        plusOnes: guest.plusOnes,
        mealPreference: guest.mealPreference,
        note: guest.note,
        inviteToken: guest.inviteToken,
        checkedIn: guest.checkedIn,
      },
    });
  }));

  app.post('/api/public/rsvp/:token', asyncRoute(async (req, res) => {
    const token = asString(req.params.token);
    if (!token) {
      res.status(404).json({ error: 'Invitation link not found.' });
      return;
    }
    const cols = await getCollections();
    const guest = await cols.guests.findOne({ inviteToken: token }, { projection: { _id: 0 } });
    if (!guest) {
      res.status(404).json({ error: 'Invitation link not found.' });
      return;
    }
    const event = await cols.events.findOne({ id: guest.eventId }, { projection: { _id: 0 } });
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const rsvpStatus = req.body?.rsvpStatus;
    if (!['Accept', 'Decline', 'Maybe'].includes(rsvpStatus)) {
      res.status(400).json({ error: 'Please select Accept, Decline, or Maybe.' });
      return;
    }
    guest.rsvpStatus = rsvpStatus;
    guest.plusOnes = Math.max(0, Math.min(5, Math.round(asNumber(req.body?.plusOnes, guest.plusOnes))));
    if (['Standard', 'Vegetarian', 'Vegan', 'Jain', 'No Preference'].includes(req.body?.mealPreference)) {
      guest.mealPreference = req.body.mealPreference;
    }
    if (typeof req.body?.note === 'string') guest.note = req.body.note.trim().slice(0, 300);
    guest.updatedAt = new Date().toISOString();
    await cols.guests.replaceOne({ id: guest.id }, { ...guest });
    broadcastToEvent(event.id, event.ownerId, 'rsvp:received', { guest });
    await recordActivity(event.ownerId, guest.name, `RSVP: ${guest.rsvpStatus}`, `Responded for ${event.name}`, event.id);
    res.json({
      ok: true,
      guest: {
        name: guest.name,
        rsvpStatus: guest.rsvpStatus,
        plusOnes: guest.plusOnes,
        mealPreference: guest.mealPreference,
        inviteToken: guest.inviteToken,
      },
    });
  }));

  // ============================================
  // REVIEWS & SENTIMENT ANALYSIS
  // ============================================

  app.get('/api/public/feedback/:eventId', asyncRoute(async (req, res) => {
    const eventId = asString(req.params.eventId);
    const { events } = await getCollections();
    const event = await events.findOne({ id: eventId }, { projection: { _id: 0 } });
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    res.json({
      event: { id: event.id, name: event.name, category: event.category, date: event.date, venue: event.venue },
    });
  }));

  app.post('/api/public/feedback/:eventId', asyncRoute(async (req, res) => {
    const eventId = asString(req.params.eventId);
    const cols = await getCollections();
    const event = await cols.events.findOne({ id: eventId }, { projection: { _id: 0 } });
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const rating = Math.max(1, Math.min(5, Math.round(asNumber(req.body?.rating, 5))));
    const comment = asString(req.body?.comment);
    if (comment.length < 4) {
      res.status(400).json({ error: 'Please share a brief comment about the event.' });
      return;
    }
    const review: ReviewDoc = {
      id: makeId('rev'),
      eventId: event.id,
      reviewerName: asString(req.body?.reviewerName, 'Guest').slice(0, 80),
      rating,
      comment: comment.slice(0, 1000),
      suggestion: asString(req.body?.suggestion).slice(0, 600),
      createdAt: new Date().toISOString(),
    };
    await cols.reviews.insertOne({ ...review });
    broadcastToEvent(event.id, event.ownerId, 'review:created', { review });
    res.status(201).json({ review });
  }));

  app.post('/api/events/:eventId/reviews/analyze', requireAuth, async (req, res) => {
    try {
      const event = await findOwnedEvent(req.params.eventId, req.user!.sub, req.user!.role);
      if (!event) {
        res.status(404).json({ error: 'Event not found.' });
        return;
      }
      const cols = await getCollections();
      const reviews = await cols.reviews
        .find({ eventId: event.id }, { projection: { _id: 0 } })
        .sort({ createdAt: -1 })
        .toArray();
      if (reviews.length === 0) {
        res.status(400).json({ error: 'Add at least one guest review before running sentiment analysis.' });
        return;
      }
      const sentiment = await analyzeFeedbackSentiment(event.name, reviews);
      await cols.sentiments.replaceOne({ eventId: event.id }, { ...sentiment }, { upsert: true });
      res.json({ sentiment });
    } catch (err) {
      const status = isDatabaseUnavailableError(err) ? 503 : err instanceof AiServiceError ? err.status : 500;
      res.status(status).json({ error: err instanceof Error ? err.message : 'Sentiment analysis failed.' });
    }
  });

  // ============================================
  // REPORTS
  // ============================================

  app.get('/api/events/:eventId/report', requireAuth, asyncRoute(async (req, res) => {
    const event = await findOwnedEvent(req.params.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    const cols = await getCollections();
    const projection = { _id: 0 };
    const [budgetDoc, tasks, guests, reviews, sentiment] = await Promise.all([
      cols.budgets.findOne({ eventId: event.id }, { projection }),
      cols.tasks.find({ eventId: event.id }, { projection }).sort({ createdAt: -1 }).toArray(),
      cols.guests.find({ eventId: event.id }, { projection }).sort({ createdAt: -1 }).toArray(),
      cols.reviews.find({ eventId: event.id }, { projection }).sort({ createdAt: -1 }).toArray(),
      cols.sentiments.findOne({ eventId: event.id }, { projection }),
    ]);

    const budget = budgetDoc
      ?? calculateBudgetPlan({
        eventId: event.id,
        category: event.category,
        totalBudget: event.budget,
        expectedGuests: event.expectedGuests,
      });

    const avgRating = reviews.length
      ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
      : 0;

    const guestMealCounts: Record<string, number> = {};
    for (const g of guests) {
      if (g.rsvpStatus === 'Decline') continue;
      guestMealCounts[g.mealPreference] = (guestMealCounts[g.mealPreference] || 0) + 1 + g.plusOnes;
    }

    res.json({
      generatedAt: new Date().toISOString(),
      event,
      budget,
      metrics: {
        totalTasks: tasks.length,
        completedTasks: tasks.filter((t) => t.status === 'Completed').length,
        invitedGuests: guests.length,
        acceptedHeadcount: guests.filter((g) => g.rsvpStatus === 'Accept').reduce((s, g) => s + 1 + g.plusOnes, 0),
        declinedCount: guests.filter((g) => g.rsvpStatus === 'Decline').length,
        maybeCount: guests.filter((g) => g.rsvpStatus === 'Maybe').length,
        checkedInCount: guests.filter((g) => g.checkedIn).reduce((s, g) => s + 1 + g.plusOnes, 0),
        reviewCount: reviews.length,
        averageRating: avgRating,
        budgetVariance: budget.totalBudget - budget.actualTotal,
      },
      tasks,
      guests,
      guestMealCounts,
      reviews,
      sentiment: sentiment || null,
    });
  }));

  // ============================================
  // ADMIN CONSOLE
  // ============================================

  app.get('/api/admin/overview', requireAuth, requireAdmin, asyncRoute(async (_req, res) => {
    const cols = await getCollections();
    const projection = { _id: 0 };
    const [users, events, totalTasks, totalGuests, totalReviews] = await Promise.all([
      cols.users.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
      cols.events.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
      cols.tasks.countDocuments(),
      cols.guests.countDocuments(),
      cols.reviews.countDocuments(),
    ]);
    res.json({
      stats: {
        totalUsers: users.length,
        activeOrganizers: users.filter((u) => !u.suspended).length,
        totalEvents: events.length,
        flaggedEvents: events.filter((e) => e.status === 'Flagged').length,
        totalTasks,
        totalGuests,
        totalReviews,
        totalPlannedBudget: events.reduce((s, e) => s + e.budget, 0),
      },
      users: users.map(toSafeUser),
      events,
    });
  }));

  app.patch('/api/admin/users/:id', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
    const { users } = await getCollections();
    const target = await users.findOne({ id: req.params.id }, { projection: { _id: 0 } });
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const patch: Partial<UserDoc> = {};
    if (typeof req.body?.suspended === 'boolean') {
      target.suspended = req.body.suspended;
      patch.suspended = target.suspended;
    }
    if (req.body?.role === 'organizer' || req.body?.role === 'admin') {
      target.role = req.body.role;
      patch.role = target.role;
    }
    if (Object.keys(patch).length > 0) {
      await users.updateOne({ id: target.id }, { $set: patch });
    }
    res.json({ user: toSafeUser(target) });
  }));

  app.patch('/api/admin/events/:id/moderate', requireAuth, requireAdmin, asyncRoute(async (req, res) => {
    const { events } = await getCollections();
    const event = await events.findOne({ id: req.params.id }, { projection: { _id: 0 } });
    if (!event) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    if (VALID_STATUSES.includes(req.body?.status)) event.status = req.body.status;
    if (typeof req.body?.moderationNote === 'string') {
      event.moderationNote = req.body.moderationNote.trim().slice(0, 300);
    }
    event.updatedAt = new Date().toISOString();
    await events.updateOne(
      { id: event.id },
      {
        $set: {
          status: event.status,
          moderationNote: event.moderationNote,
          updatedAt: event.updatedAt,
        },
      }
    );
    res.json({ event });
  }));

  // DreamSpace AI — Budget-Based Interactive Event Decor Studio
  app.use('/api/dreamspace', dreamspaceRouter);

  // Unknown API route handler
  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Error handler
  app.use((err: Error & { code?: number }, _req: Request, res: Response, _next: NextFunction) => {
    if (isDatabaseUnavailableError(err)) {
      res.status(503).json({ error: err.message });
      return;
    }
    if (err?.code === 11000) {
      res.status(409).json({ error: 'A record with that unique value already exists.' });
      return;
    }
    const safeMsg = (err?.message || 'Unexpected server error').replace(
      /mongodb(\+srv)?:\/\/[^\s"'`]+/gi,
      '[MONGODB_URI]'
    );
    console.error('[server error]', safeMsg);
    res.status(500).json({ error: 'Unexpected server error occurred.' });
  });

  // Vite dev middleware vs static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.resolve(distDir, 'index.html'));
      });
    }
  }

  // Attempt MongoDB connection immediately at startup (non-blocking for /api/health diagnostics)
  try {
    await connectDb();
  } catch (err) {
    console.warn('[db] Startup connection deferred:', err instanceof Error ? err.message : 'Unavailable');
  }

  const server = http.createServer(app);
  initWebSocketServer(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`ENE-Repeat server running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    await closeDb();
    server.close(() => process.exit(0));
  };
  process.once('SIGINT', () => {
    void shutdown();
  });
  process.once('SIGTERM', () => {
    void shutdown();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
