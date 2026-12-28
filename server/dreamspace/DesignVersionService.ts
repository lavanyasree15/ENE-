import { getDb, makeId, saveDb } from '../db.ts';
import type {
  DreamspaceConceptDoc,
  DreamspaceEditArea,
  DreamspaceVersionDoc,
  DreamspaceVersionSnapshot,
} from '../types.ts';
import { hydrateConceptUrls } from './EventDetailsService.ts';

function captureSnapshot(concept: DreamspaceConceptDoc): DreamspaceVersionSnapshot {
  return JSON.parse(
    JSON.stringify({
      conceptName: concept.conceptName,
      themeDescription: concept.themeDescription,
      colorPalette: concept.colorPalette,
      decorationSections: concept.decorationSections,
      estimatedCosts: concept.estimatedCosts,
      budgetTotal: concept.budgetTotal,
      remainingBudget: concept.remainingBudget,
      images: concept.images,
    })
  ) as DreamspaceVersionSnapshot;
}

export function createInitialVersionIfMissing(concept: DreamspaceConceptDoc): DreamspaceVersionDoc {
  const db = getDb();
  const existing = db.dreamspaceVersions.filter((v) => v.conceptId === concept.conceptId);
  if (existing.length > 0) return existing[0];
  const version: DreamspaceVersionDoc = {
    id: makeId('dsver'),
    conceptId: concept.conceptId,
    dreamspaceEventId: concept.dreamspaceEventId,
    ownerId: concept.ownerId,
    versionNumber: 1,
    label: 'Original Generated Design',
    costDeltaINR: 0,
    snapshot: captureSnapshot(concept),
    createdAt: new Date().toISOString(),
  };
  db.dreamspaceVersions.push(version);
  concept.activeVersionIndex = 0;
  saveDb(db);
  return version;
}

export function saveNewVersion(
  concept: DreamspaceConceptDoc,
  params: { label: string; instruction?: string; editedArea?: DreamspaceEditArea; costDeltaINR: number }
): DreamspaceVersionDoc {
  const db = getDb();
  createInitialVersionIfMissing(concept);
  const existing = db.dreamspaceVersions
    .filter((v) => v.conceptId === concept.conceptId)
    .sort((a, b) => a.versionNumber - b.versionNumber);

  // If user previously undid, trim redo branch cleanly before appending new edit
  if (concept.activeVersionIndex < existing.length - 1) {
    const keepIds = new Set(existing.slice(0, concept.activeVersionIndex + 1).map((v) => v.id));
    db.dreamspaceVersions = db.dreamspaceVersions.filter(
      (v) => v.conceptId !== concept.conceptId || keepIds.has(v.id)
    );
  }

  const remaining = db.dreamspaceVersions
    .filter((v) => v.conceptId === concept.conceptId)
    .sort((a, b) => a.versionNumber - b.versionNumber);
  const nextNumber = (remaining[remaining.length - 1]?.versionNumber || 0) + 1;

  const version: DreamspaceVersionDoc = {
    id: makeId('dsver'),
    conceptId: concept.conceptId,
    dreamspaceEventId: concept.dreamspaceEventId,
    ownerId: concept.ownerId,
    versionNumber: nextNumber,
    label: params.label,
    instruction: params.instruction,
    editedArea: params.editedArea,
    costDeltaINR: params.costDeltaINR,
    snapshot: captureSnapshot(concept),
    createdAt: new Date().toISOString(),
  };
  db.dreamspaceVersions.push(version);
  concept.activeVersionIndex = remaining.length; // 0-indexed index of appended version
  concept.updatedAt = new Date().toISOString();
  saveDb(db);
  return version;
}

export function listVersionsForConcept(conceptId: string, userId: string, role: string): {
  versions: Array<Omit<DreamspaceVersionDoc, 'snapshot'>>;
  activeVersionIndex: number;
} {
  const db = getDb();
  const concept = db.dreamspaceConcepts.find((c) => c.conceptId === conceptId);
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const versions = db.dreamspaceVersions
    .filter((v) => v.conceptId === conceptId)
    .sort((a, b) => a.versionNumber - b.versionNumber)
    .map(({ snapshot: _snap, ...rest }) => rest);
  return { versions, activeVersionIndex: concept.activeVersionIndex };
}

export function restoreConceptVersion(
  conceptId: string,
  versionId: string,
  userId: string,
  role: string
): { concept: DreamspaceConceptDoc; activeVersionIndex: number } {
  const db = getDb();
  const concept = db.dreamspaceConcepts.find((c) => c.conceptId === conceptId);
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const sorted = db.dreamspaceVersions
    .filter((v) => v.conceptId === conceptId)
    .sort((a, b) => a.versionNumber - b.versionNumber);
  const idx = sorted.findIndex((v) => v.id === versionId);
  if (idx < 0) {
    throw new Error('Design version not found.');
  }
  const snap = JSON.parse(JSON.stringify(sorted[idx].snapshot)) as DreamspaceVersionSnapshot;
  concept.conceptName = snap.conceptName;
  concept.themeDescription = snap.themeDescription;
  concept.colorPalette = snap.colorPalette;
  concept.decorationSections = snap.decorationSections;
  concept.estimatedCosts = snap.estimatedCosts;
  concept.budgetTotal = snap.budgetTotal;
  concept.remainingBudget = snap.remainingBudget;
  concept.images = snap.images;
  concept.activeVersionIndex = idx;
  concept.updatedAt = new Date().toISOString();
  saveDb(db);
  return { concept: hydrateConceptUrls(concept), activeVersionIndex: idx };
}
