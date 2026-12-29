import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import tls from 'node:tls';
import { MongoClient, type AnyBulkWriteOperation, type Collection, type Db, type MongoClientOptions } from 'mongodb';
import type {
  ActivityLogDoc,
  AdminConfigDoc,
  BudgetPlanDoc,
  DatabaseSchema,
  DreamspaceConceptDoc,
  DreamspaceEventDoc,
  DreamspaceJobDoc,
  DreamspaceVersionDoc,
  EmergencyPlanDoc,
  EventDoc,
  GuestDoc,
  ReviewDoc,
  SafeUser,
  SavedIdeaDoc,
  SentimentSummary,
  TaskDoc,
  UserDoc,
} from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const JSON_BACKUP_PATH = path.resolve(DATA_DIR, 'store.json');

type StoredAdminConfigDoc = AdminConfigDoc & { _id: string };

export interface MongoCollections {
  users: Collection<UserDoc>;
  events: Collection<EventDoc>;
  budgets: Collection<BudgetPlanDoc>;
  tasks: Collection<TaskDoc>;
  guests: Collection<GuestDoc>;
  reviews: Collection<ReviewDoc>;
  sentiments: Collection<SentimentSummary>;
  emergencyPlans: Collection<EmergencyPlanDoc>;
  savedIdeas: Collection<SavedIdeaDoc>;
  activityLog: Collection<ActivityLogDoc>;
  adminConfig: Collection<StoredAdminConfigDoc>;
  dreamspaceEvents: Collection<DreamspaceEventDoc>;
  dreamspaceConcepts: Collection<DreamspaceConceptDoc>;
  dreamspaceVersions: Collection<DreamspaceVersionDoc>;
  dreamspaceJobs: Collection<DreamspaceJobDoc>;
}

export interface MigrationSummary {
  skipped: boolean;
  reason?: string;
  backupPath: string;
  inserted: Record<string, number>;
  matchedExisting: Record<string, number>;
}

export interface DatabaseStatus {
  provider: 'mongodb';
  configured: boolean;
  connected: boolean;
  dbName: string | null;
  migratedFromJson: boolean;
  lastError: string | null;
  lastMigration: MigrationSummary | null;
}

export class DatabaseUnavailableError extends Error {
  status: number;
  constructor(message: string) {
    super(message);
    this.name = 'DatabaseUnavailableError';
    this.status = 503;
  }
}

export function isDatabaseUnavailableError(err: unknown): err is DatabaseUnavailableError {
  return err instanceof DatabaseUnavailableError;
}

let mongoClient: MongoClient | null = null;
let mongoDb: Db | null = null;
let connectPromise: Promise<Db> | null = null;
let indexesEnsured = false;
let migratedFromJson = false;
let lastError: string | null = null;
let lastMigration: MigrationSummary | null = null;

function sanitizeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Unknown database error');
  return raw
    .replace(/mongodb(\+srv)?:\/\/[^\s"'`]+/gi, '[MONGODB_URI]')
    .replace(/(password|pwd)=[^&\s]+/gi, '$1=[REDACTED]')
    .slice(0, 300);
}

function shouldUseTls(uri: string): boolean {
  return /^mongodb\+srv:\/\//i.test(uri) || /[?&](tls|ssl)=true\b/i.test(uri);
}

function formatConnectionError(err: unknown): string {
  const msg = sanitizeErrorMessage(err);
  if (/SSL alert number 80|tlsv1 alert internal error/i.test(msg)) {
    return 'MongoDB Atlas closed the TLS handshake (SSL alert 80). Verify that this server IP is allowed in Atlas Network Access (e.g., 0.0.0.0/0), the cluster is active (not paused), and MONGODB_URI is valid.';
  }
  return `MongoDB connection failed: ${msg}`;
}

function getConfiguredUri(): string {
  return process.env.MONGODB_URI?.trim() || '';
}

function encodeUnescapedPasswordInUri(uri: string): string | null {
  const schemeMatch = uri.match(/^(mongodb(?:\+srv)?:\/\/)(.+)$/i);
  if (!schemeMatch) return null;
  const [, scheme, rest] = schemeMatch;

  // Match the delimiter '@' immediately preceding the MongoDB host list/path/query
  const hostSuffixMatch = rest.match(
    /^(.*?)@([A-Za-z0-9.-]+(?::\d+)?(?:,[A-Za-z0-9.-]+(?::\d+)?)*(?:\/[^?]*)?(?:\?.*)?)$/
  );
  if (!hostSuffixMatch) return null;
  const [, userInfo, hostAndRest] = hostSuffixMatch;

  const colonIdx = userInfo.indexOf(':');
  if (colonIdx <= 0) return null;
  const rawUser = userInfo.slice(0, colonIdx);
  const rawPass = userInfo.slice(colonIdx + 1);
  if (!rawPass) return null;

  // Encode only bare '%' and reserved userinfo delimiters without double-encoding '%XX'
  const encodeUserInfoPart = (part: string) =>
    part
      .replace(/%(?![0-9A-Fa-f]{2})/g, '%25')
      .replace(/[:/?#[\]@\s]/g, (ch) => encodeURIComponent(ch));

  const normalized = `${scheme}${encodeUserInfoPart(rawUser)}:${encodeUserInfoPart(rawPass)}@${hostAndRest}`;
  return normalized === uri ? null : normalized;
}

function resolveDbName(uri: string): string {
  const explicit = process.env.MONGODB_DB_NAME?.trim();
  if (explicit) return explicit;
  // Parse optional database path from mongodb:// or mongodb+srv:// URI without throwing
  const match = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]+)/i);
  const fromUri = match?.[1]?.trim();
  if (fromUri) {
    try {
      return decodeURIComponent(fromUri);
    } catch {
      return fromUri;
    }
  }
  return 'ene_repeat';
}

export function stripMongoId<T>(doc: T | null | undefined): T | null {
  if (!doc || typeof doc !== 'object') return null;
  const copy = { ...(doc as Record<string, unknown>) };
  delete copy._id;
  return copy as T;
}

export function stripMongoIds<T>(docs: T[]): T[] {
  return docs.map((d) => stripMongoId(d)!);
}

async function ensureIndexes(db: Db): Promise<void> {
  if (indexesEnsured) return;
  const tasks: Array<Promise<string>> = [
    db.collection<UserDoc>('users').createIndex({ id: 1 }, { unique: true, name: 'uq_users_id' }),
    db.collection<UserDoc>('users').createIndex({ email: 1 }, { unique: true, name: 'uq_users_email' }),

    db.collection<EventDoc>('events').createIndex({ id: 1 }, { unique: true, name: 'uq_events_id' }),
    db.collection<EventDoc>('events').createIndex({ ownerId: 1, createdAt: -1 }, { name: 'idx_events_owner_created' }),

    db.collection<BudgetPlanDoc>('budgets').createIndex({ eventId: 1 }, { unique: true, name: 'uq_budgets_eventId' }),

    db.collection<TaskDoc>('tasks').createIndex({ id: 1 }, { unique: true, name: 'uq_tasks_id' }),
    db.collection<TaskDoc>('tasks').createIndex({ eventId: 1, createdAt: -1 }, { name: 'idx_tasks_event_created' }),
    db.collection<TaskDoc>('tasks').createIndex({ ownerId: 1 }, { name: 'idx_tasks_owner' }),

    db.collection<GuestDoc>('guests').createIndex({ id: 1 }, { unique: true, name: 'uq_guests_id' }),
    db.collection<GuestDoc>('guests').createIndex({ inviteToken: 1 }, { unique: true, name: 'uq_guests_inviteToken' }),
    db.collection<GuestDoc>('guests').createIndex({ eventId: 1, createdAt: -1 }, { name: 'idx_guests_event_created' }),
    db.collection<GuestDoc>('guests').createIndex({ ownerId: 1 }, { name: 'idx_guests_owner' }),

    db.collection<ReviewDoc>('reviews').createIndex({ id: 1 }, { unique: true, name: 'uq_reviews_id' }),
    db.collection<ReviewDoc>('reviews').createIndex({ eventId: 1, createdAt: -1 }, { name: 'idx_reviews_event_created' }),

    db.collection<SentimentSummary>('sentiments').createIndex({ eventId: 1 }, { unique: true, name: 'uq_sentiments_eventId' }),

    db.collection<EmergencyPlanDoc>('emergencyPlans').createIndex({ id: 1 }, { unique: true, name: 'uq_emergencyPlans_id' }),
    db.collection<EmergencyPlanDoc>('emergencyPlans').createIndex({ eventId: 1, createdAt: -1 }, { name: 'idx_emergencyPlans_event' }),

    db.collection<SavedIdeaDoc>('savedIdeas').createIndex({ id: 1 }, { unique: true, name: 'uq_savedIdeas_id' }),
    db.collection<SavedIdeaDoc>('savedIdeas').createIndex({ ownerId: 1, createdAt: -1 }, { name: 'idx_savedIdeas_owner' }),

    db.collection<ActivityLogDoc>('activityLog').createIndex({ id: 1 }, { unique: true, name: 'uq_activityLog_id' }),
    db.collection<ActivityLogDoc>('activityLog').createIndex({ ownerId: 1, createdAt: -1 }, { name: 'idx_activityLog_owner_created' }),

    db.collection<DreamspaceEventDoc>('dreamspaceEvents').createIndex({ id: 1 }, { unique: true, name: 'uq_ds_events_id' }),
    db.collection<DreamspaceEventDoc>('dreamspaceEvents').createIndex({ ownerId: 1, createdAt: -1 }, { name: 'idx_ds_events_owner' }),

    db.collection<DreamspaceConceptDoc>('dreamspaceConcepts').createIndex({ conceptId: 1 }, { unique: true, name: 'uq_ds_concepts_id' }),
    db.collection<DreamspaceConceptDoc>('dreamspaceConcepts').createIndex({ dreamspaceEventId: 1, orderIndex: 1 }, { name: 'idx_ds_concepts_event' }),
    db.collection<DreamspaceConceptDoc>('dreamspaceConcepts').createIndex({ ownerId: 1 }, { name: 'idx_ds_concepts_owner' }),

    db.collection<DreamspaceVersionDoc>('dreamspaceVersions').createIndex({ id: 1 }, { unique: true, name: 'uq_ds_versions_id' }),
    db.collection<DreamspaceVersionDoc>('dreamspaceVersions').createIndex({ conceptId: 1, versionNumber: 1 }, { name: 'idx_ds_versions_concept' }),

    db.collection<DreamspaceJobDoc>('dreamspaceJobs').createIndex({ id: 1 }, { unique: true, name: 'uq_ds_jobs_id' }),
    db.collection<DreamspaceJobDoc>('dreamspaceJobs').createIndex({ ownerId: 1, createdAt: -1 }, { name: 'idx_ds_jobs_owner' }),
    db.collection<DreamspaceJobDoc>('dreamspaceJobs').createIndex({ dreamspaceEventId: 1 }, { name: 'idx_ds_jobs_event' }),
  ];

  await Promise.all(tasks);
  indexesEnsured = true;
}

async function upsertCollectionDocs<T extends Record<string, unknown>>(
  collection: Collection<T>,
  docs: T[],
  getFilter: (doc: T) => Record<string, unknown>
): Promise<{ inserted: number; matched: number }> {
  if (!Array.isArray(docs) || docs.length === 0) {
    return { inserted: 0, matched: 0 };
  }
  const ops: AnyBulkWriteOperation<T>[] = docs.map((raw) => {
    const clean = stripMongoId(raw) as T;
    return {
      updateOne: {
        filter: getFilter(clean) as never,
        update: { $setOnInsert: clean } as never,
        upsert: true,
      },
    };
  });
  try {
    const res = await collection.bulkWrite(ops, { ordered: false });
    return {
      inserted: res.upsertedCount,
      matched: res.matchedCount,
    };
  } catch (err: unknown) {
    // Handle partial duplicate-key errors (code 11000) cleanly so migration remains idempotent
    const bulkResult = (err as { result?: { upsertedCount?: number; matchedCount?: number } })?.result;
    const writeErrors = (err as { writeErrors?: Array<{ code?: number }> })?.writeErrors;
    if (Array.isArray(writeErrors) && writeErrors.every((e) => e.code === 11000)) {
      return {
        inserted: bulkResult?.upsertedCount ?? 0,
        matched: bulkResult?.matchedCount ?? 0,
      };
    }
    throw err;
  }
}

export async function migrateJsonBackupToMongo(db: Db): Promise<MigrationSummary> {
  if (!fs.existsSync(JSON_BACKUP_PATH)) {
    return {
      skipped: true,
      reason: 'No existing data/store.json backup file found.',
      backupPath: JSON_BACKUP_PATH,
      inserted: {},
      matchedExisting: {},
    };
  }

  const raw = fs.readFileSync(JSON_BACKUP_PATH, 'utf-8');
  const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
  const inserted: Record<string, number> = {};
  const matchedExisting: Record<string, number> = {};

  const record = (name: string, r: { inserted: number; matched: number }) => {
    inserted[name] = r.inserted;
    matchedExisting[name] = r.matched;
  };

  if (Array.isArray(parsed.users) && parsed.users.length > 0) {
    const normalizedUsers = parsed.users
      .filter((u) => u && typeof u.id === 'string' && typeof u.email === 'string')
      .map((u) => ({ ...u, email: u.email.toLowerCase().trim() }));
    record(
      'users',
      await upsertCollectionDocs(
        db.collection<UserDoc>('users') as unknown as Collection<Record<string, unknown>>,
        normalizedUsers as unknown as Record<string, unknown>[],
        (d) => ({ email: String(d.email) })
      )
    );
  }

  record(
    'events',
    await upsertCollectionDocs(
      db.collection<EventDoc>('events') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.events) ? parsed.events : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );
  record(
    'budgets',
    await upsertCollectionDocs(
      db.collection<BudgetPlanDoc>('budgets') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.budgets) ? parsed.budgets : []) as unknown as Record<string, unknown>[],
      (d) => ({ eventId: String(d.eventId) })
    )
  );
  record(
    'tasks',
    await upsertCollectionDocs(
      db.collection<TaskDoc>('tasks') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.tasks) ? parsed.tasks : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );
  record(
    'guests',
    await upsertCollectionDocs(
      db.collection<GuestDoc>('guests') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.guests) ? parsed.guests : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );
  record(
    'reviews',
    await upsertCollectionDocs(
      db.collection<ReviewDoc>('reviews') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.reviews) ? parsed.reviews : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );
  record(
    'sentiments',
    await upsertCollectionDocs(
      db.collection<SentimentSummary>('sentiments') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.sentiments) ? parsed.sentiments : []) as unknown as Record<string, unknown>[],
      (d) => ({ eventId: String(d.eventId) })
    )
  );
  record(
    'emergencyPlans',
    await upsertCollectionDocs(
      db.collection<EmergencyPlanDoc>('emergencyPlans') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.emergencyPlans) ? parsed.emergencyPlans : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );
  record(
    'savedIdeas',
    await upsertCollectionDocs(
      db.collection<SavedIdeaDoc>('savedIdeas') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.savedIdeas) ? parsed.savedIdeas : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );
  record(
    'activityLog',
    await upsertCollectionDocs(
      db.collection<ActivityLogDoc>('activityLog') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.activityLog) ? parsed.activityLog : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );
  record(
    'dreamspaceEvents',
    await upsertCollectionDocs(
      db.collection<DreamspaceEventDoc>('dreamspaceEvents') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.dreamspaceEvents) ? parsed.dreamspaceEvents : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );
  record(
    'dreamspaceConcepts',
    await upsertCollectionDocs(
      db.collection<DreamspaceConceptDoc>('dreamspaceConcepts') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.dreamspaceConcepts) ? parsed.dreamspaceConcepts : []) as unknown as Record<string, unknown>[],
      (d) => ({ conceptId: String(d.conceptId) })
    )
  );
  record(
    'dreamspaceVersions',
    await upsertCollectionDocs(
      db.collection<DreamspaceVersionDoc>('dreamspaceVersions') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.dreamspaceVersions) ? parsed.dreamspaceVersions : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );
  record(
    'dreamspaceJobs',
    await upsertCollectionDocs(
      db.collection<DreamspaceJobDoc>('dreamspaceJobs') as unknown as Collection<Record<string, unknown>>,
      (Array.isArray(parsed.dreamspaceJobs) ? parsed.dreamspaceJobs : []) as unknown as Record<string, unknown>[],
      (d) => ({ id: String(d.id) })
    )
  );

  if (parsed.adminConfig && typeof parsed.adminConfig === 'object' && parsed.adminConfig.claimed) {
    const cleanAdmin = stripMongoId(parsed.adminConfig) as AdminConfigDoc;
    const adminRes = await db.collection<StoredAdminConfigDoc>('adminConfig').updateOne(
      { _id: 'primary' },
      { $setOnInsert: { _id: 'primary', ...cleanAdmin } },
      { upsert: true }
    );
    inserted.adminConfig = adminRes.upsertedCount;
    matchedExisting.adminConfig = adminRes.matchedCount;
  }

  return {
    skipped: false,
    backupPath: JSON_BACKUP_PATH,
    inserted,
    matchedExisting,
  };
}

export async function connectDb(): Promise<Db> {
  if (mongoDb) return mongoDb;
  if (connectPromise) return connectPromise;

  const uri = getConfiguredUri();
  if (!uri) {
    lastError = 'MONGODB_URI is not configured in Settings > Secrets.';
    throw new DatabaseUnavailableError(lastError);
  }
  if (!/^mongodb(\+srv)?:\/\//i.test(uri)) {
    lastError = 'MONGODB_URI must start with mongodb:// or mongodb+srv://.';
    throw new DatabaseUnavailableError(lastError);
  }

  connectPromise = (async () => {
    let client: MongoClient | null = null;
    try {
      const clientOptions: MongoClientOptions = {
        maxPoolSize: 20,
        minPoolSize: 1,
        serverSelectionTimeoutMS: 10_000,
        connectTimeoutMS: 10_000,
        socketTimeoutMS: 30_000,
      };
      if (shouldUseTls(uri)) {
        // Node 22 / OpenSSL 3.5 enables hybrid post-quantum curves by default; restrict
        // to standard strong ECDHE groups while preserving full certificate verification.
        clientOptions.secureContext = tls.createSecureContext({
          minVersion: 'TLSv1.2',
          ecdhCurve: 'X25519:prime256v1:secp384r1',
        });
      }
      let effectiveUri = uri;
      try {
        client = new MongoClient(effectiveUri, clientOptions);
      } catch (parseErr) {
        const msg = sanitizeErrorMessage(parseErr);
        const normalizedUri = /contains unescaped characters/i.test(msg)
          ? encodeUnescapedPasswordInUri(uri)
          : null;
        if (!normalizedUri) {
          throw parseErr;
        }
        effectiveUri = normalizedUri;
        client = new MongoClient(effectiveUri, clientOptions);
      }
      await client.connect();
      const dbName = resolveDbName(effectiveUri);
      const db = client.db(dbName);
      await db.command({ ping: 1 });
      await ensureIndexes(db);

      if (!migratedFromJson) {
        try {
          lastMigration = await migrateJsonBackupToMongo(db);
          migratedFromJson = true;
          if (!lastMigration.skipped) {
            const totalInserted = Object.values(lastMigration.inserted).reduce((a, b) => a + b, 0);
            console.log(`[db] Migrated JSON backup (${totalInserted} new records inserted, backup kept at data/store.json)`);
          }
        } catch (migErr) {
          console.warn('[db] JSON backup migration warning:', sanitizeErrorMessage(migErr));
        }
      }

      mongoClient = client;
      mongoDb = db;
      lastError = null;
      console.log(`[db] Connected to MongoDB Atlas database "${dbName}"`);
      return db;
    } catch (err) {
      if (client) {
        await client.close().catch(() => {});
      }
      lastError = formatConnectionError(err);
      throw new DatabaseUnavailableError(lastError);
    } finally {
      connectPromise = null;
    }
  })();

  return connectPromise;
}

export async function closeDb(): Promise<void> {
  if (mongoClient) {
    const client = mongoClient;
    mongoClient = null;
    mongoDb = null;
    indexesEnsured = false;
    await client.close().catch(() => {});
  }
}

export function getDatabaseStatus(): DatabaseStatus {
  const uri = getConfiguredUri();
  return {
    provider: 'mongodb',
    configured: Boolean(uri),
    connected: Boolean(mongoDb),
    dbName: mongoDb ? mongoDb.databaseName : uri ? resolveDbName(uri) : null,
    migratedFromJson,
    lastError,
    lastMigration,
  };
}

export async function pingDb(): Promise<boolean> {
  if (!mongoDb) {
    if (!getConfiguredUri()) return false;
    try {
      await connectDb();
      return Boolean(mongoDb);
    } catch {
      return false;
    }
  }
  try {
    await mongoDb.command({ ping: 1 });
    lastError = null;
    return true;
  } catch (err) {
    lastError = `MongoDB ping failed: ${sanitizeErrorMessage(err)}`;
    return false;
  }
}

export async function getCollections(): Promise<MongoCollections> {
  const db = await connectDb();
  return {
    users: db.collection<UserDoc>('users'),
    events: db.collection<EventDoc>('events'),
    budgets: db.collection<BudgetPlanDoc>('budgets'),
    tasks: db.collection<TaskDoc>('tasks'),
    guests: db.collection<GuestDoc>('guests'),
    reviews: db.collection<ReviewDoc>('reviews'),
    sentiments: db.collection<SentimentSummary>('sentiments'),
    emergencyPlans: db.collection<EmergencyPlanDoc>('emergencyPlans'),
    savedIdeas: db.collection<SavedIdeaDoc>('savedIdeas'),
    activityLog: db.collection<ActivityLogDoc>('activityLog'),
    adminConfig: db.collection<StoredAdminConfigDoc>('adminConfig'),
    dreamspaceEvents: db.collection<DreamspaceEventDoc>('dreamspaceEvents'),
    dreamspaceConcepts: db.collection<DreamspaceConceptDoc>('dreamspaceConcepts'),
    dreamspaceVersions: db.collection<DreamspaceVersionDoc>('dreamspaceVersions'),
    dreamspaceJobs: db.collection<DreamspaceJobDoc>('dreamspaceJobs'),
  };
}

export async function getAdminConfig(): Promise<AdminConfigDoc | null> {
  const cols = await getCollections();
  const doc = await cols.adminConfig.findOne({ _id: 'primary' });
  if (!doc) return null;
  const { _id: _omit, ...rest } = doc;
  return rest;
}

export async function saveAdminConfig(config: AdminConfigDoc): Promise<void> {
  const cols = await getCollections();
  await cols.adminConfig.updateOne(
    { _id: 'primary' },
    { $set: config },
    { upsert: true }
  );
}

/**
 * Loads a full snapshot matching DatabaseSchema directly from MongoDB.
 * Prefer targeted collection operations via getCollections() for mutations.
 */
export async function getDb(): Promise<DatabaseSchema> {
  const cols = await getCollections();
  const projection = { _id: 0 };
  const [
    users,
    events,
    budgets,
    tasks,
    guests,
    reviews,
    sentiments,
    emergencyPlans,
    savedIdeas,
    activityLog,
    adminDoc,
    dreamspaceEvents,
    dreamspaceConcepts,
    dreamspaceVersions,
    dreamspaceJobs,
  ] = await Promise.all([
    cols.users.find({}, { projection }).toArray(),
    cols.events.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
    cols.budgets.find({}, { projection }).toArray(),
    cols.tasks.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
    cols.guests.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
    cols.reviews.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
    cols.sentiments.find({}, { projection }).toArray(),
    cols.emergencyPlans.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
    cols.savedIdeas.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
    cols.activityLog.find({}, { projection }).sort({ createdAt: -1 }).limit(300).toArray(),
    cols.adminConfig.findOne({ _id: 'primary' }, { projection }),
    cols.dreamspaceEvents.find({}, { projection }).sort({ createdAt: -1 }).toArray(),
    cols.dreamspaceConcepts.find({}, { projection }).sort({ orderIndex: 1 }).toArray(),
    cols.dreamspaceVersions.find({}, { projection }).sort({ versionNumber: 1 }).toArray(),
    cols.dreamspaceJobs.find({}, { projection }).sort({ createdAt: -1 }).limit(200).toArray(),
  ]);

  return {
    users,
    events,
    budgets,
    tasks,
    guests,
    reviews,
    sentiments,
    emergencyPlans,
    savedIdeas,
    activityLog,
    adminConfig: adminDoc ? (stripMongoId(adminDoc) as AdminConfigDoc) : undefined,
    dreamspaceEvents,
    dreamspaceConcepts,
    dreamspaceVersions,
    dreamspaceJobs,
  };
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

export async function recordActivity(
  ownerId: string,
  actor: string,
  action: string,
  detail: string,
  eventId?: string
): Promise<ActivityLogDoc> {
  const cols = await getCollections();
  const entry: ActivityLogDoc = {
    id: makeId('act'),
    ownerId,
    eventId,
    actor,
    action,
    detail,
    createdAt: new Date().toISOString(),
  };
  await cols.activityLog.insertOne({ ...entry });

  // Keep recent activity bounded to 300 entries per deployment
  const overflow = await cols.activityLog
    .find({}, { projection: { _id: 0, id: 1 } })
    .sort({ createdAt: -1 })
    .skip(300)
    .limit(50)
    .toArray();
  if (overflow.length > 0) {
    await cols.activityLog.deleteMany({ id: { $in: overflow.map((o) => o.id) } });
  }
  return entry;
}
