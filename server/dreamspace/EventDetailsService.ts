import { getCollections, makeId } from '../db.ts';
import type {
  DreamspaceCategoryCapMap,
  DreamspaceConceptDoc,
  DreamspaceEventDoc,
  DreamspaceEventType,
  DreamspaceVenueImage,
  DreamspaceVenueType,
} from '../types.ts';
import { BUDGET_CATEGORIES, calculateDecorBudgetPlan } from './BudgetCalculationService.ts';
import { deleteMediaFile, saveVenueImageFile, signMediaUrl } from './storage.ts';

const VALID_EVENT_TYPES: DreamspaceEventType[] = [
  'Wedding',
  'Engagement',
  'Birthday',
  'College Fest',
  'Farewell',
  'Corporate Event',
  'Conference',
  'Other',
];

const VALID_VENUE_TYPES: DreamspaceVenueType[] = [
  'Outdoor garden',
  'Convention hall',
  'Hotel ballroom',
  'Open ground',
  'Home',
  'Other',
];

function asStr(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback;
}

function asPositiveNum(v: unknown): number | undefined {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function sanitizeCategoryLimits(raw: unknown): DreamspaceCategoryCapMap {
  if (!raw || typeof raw !== 'object') return {};
  const result: DreamspaceCategoryCapMap = {};
  const record = raw as Record<string, unknown>;
  for (const cat of BUDGET_CATEGORIES) {
    const val = Number(record[cat]);
    if (Number.isFinite(val) && val > 0) {
      result[cat] = Math.round(val);
    }
  }
  return result;
}

export function hydrateEventUrls(event: DreamspaceEventDoc): DreamspaceEventDoc {
  return {
    ...event,
    venueImages: event.venueImages.map((img) => ({
      ...img,
      url: signMediaUrl(event.id, img.filename, event.ownerId),
    })),
    comparisonVideo: event.comparisonVideo?.filename
      ? {
          ...event.comparisonVideo,
          url: signMediaUrl(event.id, event.comparisonVideo.filename, event.ownerId),
        }
      : event.comparisonVideo,
  };
}

export function hydrateConceptUrls(concept: DreamspaceConceptDoc): DreamspaceConceptDoc {
  const nextImages = { ...concept.images };
  (Object.keys(nextImages) as Array<keyof typeof nextImages>).forEach((area) => {
    const img = nextImages[area];
    if (img?.filename) {
      nextImages[area] = {
        ...img,
        url: signMediaUrl(concept.dreamspaceEventId, img.filename, concept.ownerId),
      };
    }
  });
  const nextVideo = concept.video?.filename
    ? {
        ...concept.video,
        url: signMediaUrl(concept.dreamspaceEventId, concept.video.filename, concept.ownerId),
      }
    : concept.video;

  return {
    ...concept,
    images: nextImages,
    video: nextVideo,
  };
}

export async function createDreamspaceEvent(ownerId: string, body: Record<string, unknown>): Promise<DreamspaceEventDoc> {
  const eventName = asStr(body.eventName);
  if (eventName.length < 2) {
    throw new Error('Event name is required (at least 2 characters).');
  }
  const eventDate = asStr(body.eventDate);
  if (!eventDate) {
    throw new Error('Event date is required.');
  }
  const eventType: DreamspaceEventType = VALID_EVENT_TYPES.includes(body.eventType as DreamspaceEventType)
    ? (body.eventType as DreamspaceEventType)
    : 'Wedding';
  const venueType: DreamspaceVenueType = VALID_VENUE_TYPES.includes(body.venueType as DreamspaceVenueType)
    ? (body.venueType as DreamspaceVenueType)
    : 'Convention hall';
  const indoorOutdoor =
    body.indoorOutdoor === 'Indoor' || body.indoorOutdoor === 'Outdoor' || body.indoorOutdoor === 'Hybrid'
      ? body.indoorOutdoor
      : venueType === 'Outdoor garden' || venueType === 'Open ground'
      ? 'Outdoor'
      : 'Indoor';

  const expectedGuests = Math.max(10, Math.min(20000, Math.round(Number(body.expectedGuests) || 150)));
  const totalBudget = Math.max(10000, Math.min(50000000, Math.round(Number(body.totalBudget) || 300000)));
  const location = asStr(body.location, 'India');
  const categoryLimits = sanitizeCategoryLimits(body.categoryLimits);

  const dimsRaw = (body.venueDimensions && typeof body.venueDimensions === 'object')
    ? (body.venueDimensions as Record<string, unknown>)
    : {};
  const lengthFt = asPositiveNum(dimsRaw.lengthFt);
  const widthFt = asPositiveNum(dimsRaw.widthFt);
  const heightFt = asPositiveNum(dimsRaw.heightFt);
  const venueDimensions = lengthFt || widthFt || heightFt ? { lengthFt, widthFt, heightFt } : undefined;

  const prefsRaw = (body.preferences && typeof body.preferences === 'object')
    ? (body.preferences as Record<string, unknown>)
    : {};
  const styleDirection =
    prefsRaw.styleDirection === 'Traditional' || prefsRaw.styleDirection === 'Modern' || prefsRaw.styleDirection === 'Fusion'
      ? prefsRaw.styleDirection
      : 'Fusion';

  const budgetPlan = calculateDecorBudgetPlan({
    eventType,
    expectedGuests,
    totalBudget,
    venueType,
    indoorOutdoor,
    venueDimensions,
    categoryLimits,
    styleDirection,
  });

  const now = new Date().toISOString();
  const doc: DreamspaceEventDoc = {
    id: makeId('ds'),
    ownerId,
    linkedEventId: asStr(body.linkedEventId) || undefined,
    eventName: eventName.slice(0, 120),
    eventType,
    eventDate,
    location: location.slice(0, 120),
    expectedGuests,
    totalBudget,
    currency: 'INR',
    categoryLimits,
    venueType,
    venueDimensions,
    indoorOutdoor,
    venueImages: [],
    preferences: {
      theme: asStr(prefsRaw.theme).slice(0, 120),
      colors: asStr(prefsRaw.colors).slice(0, 160),
      floralPreferences: asStr(prefsRaw.floralPreferences).slice(0, 160),
      lightingStyle: asStr(prefsRaw.lightingStyle).slice(0, 120),
      stageBackdrop: asStr(prefsRaw.stageBackdrop).slice(0, 160),
      styleDirection,
      additionalInstructions: asStr(prefsRaw.additionalInstructions).slice(0, 500),
    },
    budgetPlan,
    createdAt: now,
    updatedAt: now,
  };

  const { dreamspaceEvents } = await getCollections();
  await dreamspaceEvents.insertOne({ ...doc });
  return hydrateEventUrls(doc);
}

export async function listDreamspaceEventsForUser(userId: string, role: string): Promise<DreamspaceEventDoc[]> {
  const { dreamspaceEvents } = await getCollections();
  const filter = role === 'admin' ? {} : { ownerId: userId };
  const rows = await dreamspaceEvents
    .find(filter, { projection: { _id: 0 } })
    .sort({ createdAt: -1 })
    .toArray();
  return rows.map(hydrateEventUrls);
}

export async function findOwnedDreamspaceEvent(
  eventId: string,
  userId: string,
  role: string
): Promise<DreamspaceEventDoc | null> {
  const { dreamspaceEvents } = await getCollections();
  const event = await dreamspaceEvents.findOne({ id: eventId }, { projection: { _id: 0 } });
  if (!event) return null;
  if (event.ownerId !== userId && role !== 'admin') return null;
  return event;
}

export async function addVenueImages(
  eventId: string,
  userId: string,
  role: string,
  uploads: Array<{ dataUrl: string; originalName?: string; angleLabel?: string }>
): Promise<DreamspaceEventDoc> {
  const { dreamspaceEvents } = await getCollections();
  const event = await dreamspaceEvents.findOne({ id: eventId }, { projection: { _id: 0 } });
  if (!event || (event.ownerId !== userId && role !== 'admin')) {
    throw new Error('DreamSpace event not found.');
  }
  const maxTotal = 8;
  if (event.venueImages.length + uploads.length > maxTotal) {
    throw new Error(`You can upload up to ${maxTotal} venue reference photographs per event.`);
  }
  const added: DreamspaceVenueImage[] = [];
  for (const item of uploads) {
    const saved = saveVenueImageFile(event.id, item.dataUrl, 'venue');
    const img: DreamspaceVenueImage = {
      id: makeId('vimg'),
      filename: saved.filename,
      originalName: asStr(item.originalName, saved.filename).slice(0, 120),
      mimeType: saved.mimeType,
      sizeBytes: saved.sizeBytes,
      angleLabel: asStr(item.angleLabel, 'Venue angle').slice(0, 60),
      url: signMediaUrl(event.id, saved.filename, event.ownerId),
      uploadedAt: new Date().toISOString(),
    };
    event.venueImages.push(img);
    added.push(img);
  }
  event.updatedAt = new Date().toISOString();
  await dreamspaceEvents.updateOne(
    { id: event.id },
    { $set: { venueImages: event.venueImages, updatedAt: event.updatedAt } }
  );
  return hydrateEventUrls(event);
}

export async function removeVenueImage(
  eventId: string,
  imageId: string,
  userId: string,
  role: string
): Promise<DreamspaceEventDoc> {
  const { dreamspaceEvents } = await getCollections();
  const event = await dreamspaceEvents.findOne({ id: eventId }, { projection: { _id: 0 } });
  if (!event || (event.ownerId !== userId && role !== 'admin')) {
    throw new Error('DreamSpace event not found.');
  }
  const target = event.venueImages.find((img) => img.id === imageId);
  if (!target) {
    throw new Error('Venue image not found.');
  }
  deleteMediaFile(event.id, target.filename);
  event.venueImages = event.venueImages.filter((img) => img.id !== imageId);
  event.updatedAt = new Date().toISOString();
  await dreamspaceEvents.updateOne(
    { id: event.id },
    { $set: { venueImages: event.venueImages, updatedAt: event.updatedAt } }
  );
  return hydrateEventUrls(event);
}
