import { getCollections, makeId } from '../db.ts';
import type { DreamspaceAreaKey, DreamspaceJobDoc } from '../types.ts';

const activeJobKeys = new Map<string, string>();

function jobDedupeKey(
  type: DreamspaceJobDoc['type'],
  dreamspaceEventId: string,
  conceptId?: string,
  targetArea?: DreamspaceAreaKey
): string {
  return `${type}:${dreamspaceEventId}:${conceptId || 'event'}:${targetArea || 'all'}`;
}

export async function findActiveJob(
  type: DreamspaceJobDoc['type'],
  dreamspaceEventId: string,
  conceptId?: string,
  targetArea?: DreamspaceAreaKey
): Promise<DreamspaceJobDoc | null> {
  const key = jobDedupeKey(type, dreamspaceEventId, conceptId, targetArea);
  const jobId = activeJobKeys.get(key);
  if (!jobId) return null;
  const { dreamspaceJobs } = await getCollections();
  const job = await dreamspaceJobs.findOne({ id: jobId }, { projection: { _id: 0 } });
  if (!job || job.status === 'completed' || job.status === 'failed') {
    activeJobKeys.delete(key);
    return null;
  }
  return job;
}

export async function createJob(params: {
  ownerId: string;
  dreamspaceEventId: string;
  conceptId?: string;
  type: DreamspaceJobDoc['type'];
  stageMessage: string;
  targetArea?: DreamspaceAreaKey;
}): Promise<DreamspaceJobDoc> {
  const now = new Date().toISOString();
  const job: DreamspaceJobDoc = {
    id: makeId('dsjob'),
    ownerId: params.ownerId,
    dreamspaceEventId: params.dreamspaceEventId,
    conceptId: params.conceptId,
    type: params.type,
    status: 'queued',
    progressPct: 5,
    stageMessage: params.stageMessage,
    targetArea: params.targetArea,
    createdAt: now,
    updatedAt: now,
  };
  const { dreamspaceJobs } = await getCollections();
  await dreamspaceJobs.insertOne({ ...job });

  // Trim jobs beyond 200 most recent
  const overflow = await dreamspaceJobs
    .find({}, { projection: { _id: 0, id: 1 } })
    .sort({ createdAt: -1 })
    .skip(200)
    .limit(50)
    .toArray();
  if (overflow.length > 0) {
    await dreamspaceJobs.deleteMany({ id: { $in: overflow.map((o) => o.id) } });
  }

  const key = jobDedupeKey(params.type, params.dreamspaceEventId, params.conceptId, params.targetArea);
  activeJobKeys.set(key, job.id);
  return job;
}

export async function updateJob(
  jobId: string,
  patch: Partial<Pick<DreamspaceJobDoc, 'status' | 'progressPct' | 'stageMessage' | 'mode' | 'error'>>
): Promise<DreamspaceJobDoc | null> {
  const { dreamspaceJobs } = await getCollections();
  const updatedAt = new Date().toISOString();
  const job = await dreamspaceJobs.findOneAndUpdate(
    { id: jobId },
    { $set: { ...patch, updatedAt } },
    { returnDocument: 'after', projection: { _id: 0 } }
  );
  if (!job) return null;

  if (job.status === 'completed' || job.status === 'failed') {
    const key = jobDedupeKey(job.type, job.dreamspaceEventId, job.conceptId, job.targetArea);
    if (activeJobKeys.get(key) === job.id) {
      activeJobKeys.delete(key);
    }
  }
  return job;
}

export async function getJobForUser(jobId: string, userId: string, role: string): Promise<DreamspaceJobDoc | null> {
  const { dreamspaceJobs } = await getCollections();
  const job = await dreamspaceJobs.findOne({ id: jobId }, { projection: { _id: 0 } });
  if (!job) return null;
  if (job.ownerId !== userId && role !== 'admin') return null;
  return job;
}
