import { getCollections, makeId } from '../db.ts';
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

export async function createInitialVersionIfMissing(concept: DreamspaceConceptDoc): Promise<DreamspaceVersionDoc> {
  const { dreamspaceVersions, dreamspaceConcepts } = await getCollections();
  const existing = await dreamspaceVersions
    .find({ conceptId: concept.conceptId }, { projection: { _id: 0 } })
    .sort({ versionNumber: 1 })
    .limit(1)
    .toArray();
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
  await dreamspaceVersions.insertOne({ ...version });
  concept.activeVersionIndex = 0;
  await dreamspaceConcepts.updateOne(
    { conceptId: concept.conceptId },
    { $set: { activeVersionIndex: 0 } }
  );
  return version;
}

export async function saveNewVersion(
  concept: DreamspaceConceptDoc,
  params: { label: string; instruction?: string; editedArea?: DreamspaceEditArea; costDeltaINR: number }
): Promise<DreamspaceVersionDoc> {
  const { dreamspaceVersions, dreamspaceConcepts } = await getCollections();
  await createInitialVersionIfMissing(concept);
  const existing = await dreamspaceVersions
    .find({ conceptId: concept.conceptId }, { projection: { _id: 0 } })
    .sort({ versionNumber: 1 })
    .toArray();

  // If user previously undid, trim redo branch cleanly before appending new edit
  if (concept.activeVersionIndex < existing.length - 1) {
    const deleteIds = existing.slice(concept.activeVersionIndex + 1).map((v) => v.id);
    if (deleteIds.length > 0) {
      await dreamspaceVersions.deleteMany({ conceptId: concept.conceptId, id: { $in: deleteIds } });
    }
  }

  const remaining = await dreamspaceVersions
    .find({ conceptId: concept.conceptId }, { projection: { _id: 0 } })
    .sort({ versionNumber: 1 })
    .toArray();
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
  await dreamspaceVersions.insertOne({ ...version });
  concept.activeVersionIndex = remaining.length; // 0-indexed index of appended version
  concept.updatedAt = new Date().toISOString();
  await dreamspaceConcepts.updateOne(
    { conceptId: concept.conceptId },
    { $set: { activeVersionIndex: concept.activeVersionIndex, updatedAt: concept.updatedAt } }
  );
  return version;
}

export async function listVersionsForConcept(conceptId: string, userId: string, role: string): Promise<{
  versions: Array<Omit<DreamspaceVersionDoc, 'snapshot'>>;
  activeVersionIndex: number;
}> {
  const { dreamspaceConcepts, dreamspaceVersions } = await getCollections();
  const concept = await dreamspaceConcepts.findOne({ conceptId }, { projection: { _id: 0 } });
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const versions = await dreamspaceVersions
    .find({ conceptId }, { projection: { _id: 0, snapshot: 0 } })
    .sort({ versionNumber: 1 })
    .toArray();
  return { versions, activeVersionIndex: concept.activeVersionIndex };
}

export async function restoreConceptVersion(
  conceptId: string,
  versionId: string,
  userId: string,
  role: string
): Promise<{ concept: DreamspaceConceptDoc; activeVersionIndex: number }> {
  const { dreamspaceConcepts, dreamspaceVersions } = await getCollections();
  const concept = await dreamspaceConcepts.findOne({ conceptId }, { projection: { _id: 0 } });
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const sorted = await dreamspaceVersions
    .find({ conceptId }, { projection: { _id: 0 } })
    .sort({ versionNumber: 1 })
    .toArray();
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

  await dreamspaceConcepts.updateOne(
    { conceptId },
    {
      $set: {
        conceptName: concept.conceptName,
        themeDescription: concept.themeDescription,
        colorPalette: concept.colorPalette,
        decorationSections: concept.decorationSections,
        estimatedCosts: concept.estimatedCosts,
        budgetTotal: concept.budgetTotal,
        remainingBudget: concept.remainingBudget,
        images: concept.images,
        activeVersionIndex: concept.activeVersionIndex,
        updatedAt: concept.updatedAt,
      },
    }
  );
  return { concept: hydrateConceptUrls(concept), activeVersionIndex: idx };
}
