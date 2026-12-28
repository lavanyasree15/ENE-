import { getDb, makeId, saveDb } from '../db.ts';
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

export function findActiveJob(
  type: DreamspaceJobDoc['type'],
  dreamspaceEventId: string,
  conceptId?: string,
  targetArea?: DreamspaceAreaKey
): DreamspaceJobDoc | null {
  const key = jobDedupeKey(type, dreamspaceEventId, conceptId, targetArea);
  const jobId = activeJobKeys.get(key);
  if (!jobId) return null;
  const db = getDb();
  const job = db.dreamspaceJobs.find((j) => j.id === jobId);
  if (!job || job.status === 'completed' || job.status === 'failed') {
    activeJobKeys.delete(key);
    return null;
  }
  return job;
}

export function createJob(params: {
  ownerId: string;
  dreamspaceEventId: string;
  conceptId?: string;
  type: DreamspaceJobDoc['type'];
  stageMessage: string;
  targetArea?: DreamspaceAreaKey;
}): DreamspaceJobDoc {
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
  const db = getDb();
  db.dreamspaceJobs.unshift(job);
  if (db.dreamspaceJobs.length > 200) {
    db.dreamspaceJobs = db.dreamspaceJobs.slice(0, 200);
  }
  saveDb(db);

  const key = jobDedupeKey(params.type, params.dreamspaceEventId, params.conceptId, params.targetArea);
  activeJobKeys.set(key, job.id);
  return job;
}

export function updateJob(
  jobId: string,
  patch: Partial<Pick<DreamspaceJobDoc, 'status' | 'progressPct' | 'stageMessage' | 'mode' | 'error'>>
): DreamspaceJobDoc | null {
  const db = getDb();
  const job = db.dreamspaceJobs.find((j) => j.id === jobId);
  if (!job) return null;
  Object.assign(job, patch, { updatedAt: new Date().toISOString() });
  saveDb(db);

  if (job.status === 'completed' || job.status === 'failed') {
    const key = jobDedupeKey(job.type, job.dreamspaceEventId, job.conceptId, job.targetArea);
    if (activeJobKeys.get(key) === job.id) {
      activeJobKeys.delete(key);
    }
  }
  return job;
}

export function getJobForUser(jobId: string, userId: string, role: string): DreamspaceJobDoc | null {
  const db = getDb();
  const job = db.dreamspaceJobs.find((j) => j.id === jobId);
  if (!job) return null;
  if (job.ownerId !== userId && role !== 'admin') return null;
  return job;
}
