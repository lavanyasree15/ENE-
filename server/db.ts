import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { ActivityLogDoc, DatabaseSchema, SafeUser, UserDoc } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

function createEmptyDb(): DatabaseSchema {
  return {
    users: [],
    events: [],
    budgets: [],
    tasks: [],
    guests: [],
    reviews: [],
    sentiments: [],
    emergencyPlans: [],
    savedIdeas: [],
    activityLog: [],
    dreamspaceEvents: [],
    dreamspaceConcepts: [],
    dreamspaceVersions: [],
    dreamspaceJobs: [],
  };
}

let cachedDb: DatabaseSchema | null = null;

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  ensureDir();
  if (!fs.existsSync(STORE_PATH)) {
    cachedDb = createEmptyDb();
    saveDb(cachedDb);
    return cachedDb;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    cachedDb = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      events: Array.isArray(parsed.events) ? parsed.events : [],
      budgets: Array.isArray(parsed.budgets) ? parsed.budgets : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      guests: Array.isArray(parsed.guests) ? parsed.guests : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      sentiments: Array.isArray(parsed.sentiments) ? parsed.sentiments : [],
      emergencyPlans: Array.isArray(parsed.emergencyPlans) ? parsed.emergencyPlans : [],
      savedIdeas: Array.isArray(parsed.savedIdeas) ? parsed.savedIdeas : [],
      activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog : [],
      adminConfig: parsed.adminConfig,
      dreamspaceEvents: Array.isArray(parsed.dreamspaceEvents) ? parsed.dreamspaceEvents : [],
      dreamspaceConcepts: Array.isArray(parsed.dreamspaceConcepts) ? parsed.dreamspaceConcepts : [],
      dreamspaceVersions: Array.isArray(parsed.dreamspaceVersions) ? parsed.dreamspaceVersions : [],
      dreamspaceJobs: Array.isArray(parsed.dreamspaceJobs) ? parsed.dreamspaceJobs : [],
    };
    return cachedDb;
  } catch {
    cachedDb = createEmptyDb();
    saveDb(cachedDb);
    return cachedDb;
  }
}

export function saveDb(db: DatabaseSchema = getDb()): void {
  ensureDir();
  const tmpPath = path.resolve(DATA_DIR, `store.${crypto.randomBytes(6).toString('hex')}.tmp`);
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
  cachedDb = db;
}

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function toSafeUser(user: UserDoc): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    organization: user.organization,
    city: user.city,
    preferredLanguage: user.preferredLanguage,
    suspended: user.suspended,
    createdAt: user.createdAt,
  };
}

export function recordActivity(
  ownerId: string,
  actor: string,
  action: string,
  detail: string,
  eventId?: string
): ActivityLogDoc {
  const db = getDb();
  const entry: ActivityLogDoc = {
    id: makeId('act'),
    ownerId,
    eventId,
    actor,
    action,
    detail,
    createdAt: new Date().toISOString(),
  };
  db.activityLog.unshift(entry);
  if (db.activityLog.length > 300) {
    db.activityLog = db.activityLog.slice(0, 300);
  }
  saveDb(db);
  return entry;
}
