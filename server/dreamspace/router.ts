import fs from 'node:fs';
import { Router, type Request, type Response } from 'express';
import { requireAuth } from '../auth.ts';
import { getDb, recordActivity, saveDb } from '../db.ts';
import { getGroqModel, isGroqConfigured } from '../groq.ts';
import type { DreamspaceEditArea, DreamspaceEventType, DreamspaceVenueType } from '../types.ts';
import { calculateDecorBudgetPlan } from './BudgetCalculationService.ts';
import {
  generateThreeDecorConcepts,
  listConceptsForEvent,
  selectConcept,
} from './DecorConceptGenerationService.ts';
import { applyDecorEdit, previewDecorEdit } from './DecorEditingService.ts';
import { listVersionsForConcept, restoreConceptVersion } from './DesignVersionService.ts';
import {
  addVenueImages,
  createDreamspaceEvent,
  findOwnedDreamspaceEvent,
  hydrateEventUrls,
  listDreamspaceEventsForUser,
  removeVenueImage,
} from './EventDetailsService.ts';
import { getActiveImageModelLabel, startConceptImagesJob } from './ImageGenerationService.ts';
import { getJobForUser } from './jobs.ts';
import {
  getMimeFromFilename,
  resolveMediaFilePath,
  verifyMediaSignature,
} from './storage.ts';
import { startComparisonVideoJob, startConceptVideoJob, VIDEO_MODEL } from './VideoGenerationService.ts';

const VALID_EDIT_AREAS: DreamspaceEditArea[] = [
  'stage',
  'entrance',
  'seating',
  'dining',
  'lighting',
  'floral',
  'backdrop',
];

export const dreamspaceRouter = Router();

// Capabilities (no secrets exposed)
dreamspaceRouter.get('/capabilities', requireAuth, (_req: Request, res: Response) => {
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
  const hfConfigured = Boolean(process.env.HF_TOKEN?.trim());
  const groqConfigured = isGroqConfigured();
  const imageModel = getActiveImageModelLabel();
  const textModel = groqConfigured ? getGroqModel() : 'gemini-helium';
  res.json({
    aiConfigured: geminiConfigured || hfConfigured || groqConfigured,
    hfConfigured,
    textModel,
    imageModel,
    videoModel: VIDEO_MODEL,
    mediaStorage: 'Local server disk (ephemeral in container environments)',
    paidMediaNote: hfConfigured
      ? groqConfigured
        ? `Groq (${textModel}) + Hugging Face (${imageModel}) are connected for live concept planning & custom decor images. Walkthroughs use animated Storyboard Previews unless a paid Gemini video key is attached.`
        : `Hugging Face (${imageModel}) is connected for custom decor image generation. Walkthroughs use animated Storyboard Previews unless a paid Gemini video key is attached.`
      : geminiConfigured || groqConfigured
      ? 'Text planning AI connected. Add HF_TOKEN in Settings > Secrets for free-tier Hugging Face FLUX images.'
      : 'Add HF_TOKEN and GROQ_API_KEY in Settings > Secrets for live AI concept planning and custom decor images.',
  });
});

// Serve stored venue photos & generated images/videos securely via signed URLs
dreamspaceRouter.get('/media/:eventId/:filename', (req: Request, res: Response) => {
  const { eventId, filename } = req.params;
  const exp = typeof req.query.exp === 'string' ? req.query.exp : '';
  const uid = typeof req.query.uid === 'string' ? req.query.uid : '';
  const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

  if (!verifyMediaSignature(eventId, filename, uid, exp, sig)) {
    res.status(403).json({ error: 'Invalid or expired media access signature.' });
    return;
  }

  const fullPath = resolveMediaFilePath(eventId, filename);
  if (!fullPath || !fs.existsSync(fullPath)) {
    res.status(404).json({ error: 'Media asset not found.' });
    return;
  }

  const mime = getMimeFromFilename(filename);
  res.setHeader('Content-Type', mime);
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(fullPath);
});

// List user's DreamSpace events
dreamspaceRouter.get('/events', requireAuth, (req: Request, res: Response) => {
  const events = listDreamspaceEventsForUser(req.user!.sub, req.user!.role);
  res.json({ events });
});

// Create DreamSpace event & calculate backend budget plan
dreamspaceRouter.post('/events', requireAuth, (req: Request, res: Response) => {
  try {
    const event = createDreamspaceEvent(req.user!.sub, (req.body || {}) as Record<string, unknown>);
    recordActivity(
      req.user!.sub,
      req.user!.name,
      'Created DreamSpace Project',
      `${event.eventName} (${event.eventType}, ₹${event.totalBudget.toLocaleString('en-IN')})`,
      event.linkedEventId
    );
    res.status(201).json({ event, budgetPlan: event.budgetPlan });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to create DreamSpace project.' });
  }
});

// Preview live budget calculation before saving
dreamspaceRouter.post('/budget-preview', requireAuth, (req: Request, res: Response) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const plan = calculateDecorBudgetPlan({
    eventType: (typeof body.eventType === 'string' ? body.eventType : 'Wedding') as DreamspaceEventType,
    expectedGuests: Math.max(10, Math.round(Number(body.expectedGuests) || 150)),
    totalBudget: Math.max(10000, Math.round(Number(body.totalBudget) || 300000)),
    venueType: (typeof body.venueType === 'string' ? body.venueType : 'Convention hall') as DreamspaceVenueType,
    indoorOutdoor:
      body.indoorOutdoor === 'Indoor' || body.indoorOutdoor === 'Outdoor' || body.indoorOutdoor === 'Hybrid'
        ? body.indoorOutdoor
        : 'Indoor',
    venueDimensions:
      body.venueDimensions && typeof body.venueDimensions === 'object'
        ? (body.venueDimensions as { lengthFt?: number; widthFt?: number; heightFt?: number })
        : undefined,
    categoryLimits:
      body.categoryLimits && typeof body.categoryLimits === 'object'
        ? (body.categoryLimits as Record<string, number>)
        : undefined,
    styleDirection:
      body.styleDirection === 'Traditional' || body.styleDirection === 'Modern' || body.styleDirection === 'Fusion'
        ? body.styleDirection
        : 'Fusion',
  });
  res.json({ budgetPlan: plan });
});

// Get single DreamSpace event
dreamspaceRouter.get('/events/:eventId', requireAuth, (req: Request, res: Response) => {
  const event = findOwnedDreamspaceEvent(req.params.eventId, req.user!.sub, req.user!.role);
  if (!event) {
    res.status(404).json({ error: 'DreamSpace event not found.' });
    return;
  }
  const concepts = listConceptsForEvent(event.id, req.user!.sub, req.user!.role);
  res.json({ event: hydrateEventUrls(event), concepts });
});

// Upload multiple venue reference photographs
dreamspaceRouter.post('/events/:eventId/venue-images', requireAuth, (req: Request, res: Response) => {
  try {
    const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];
    if (rawImages.length === 0) {
      res.status(400).json({ error: 'Provide at least one venue photograph to upload.' });
      return;
    }
    const uploads = rawImages
      .slice(0, 8)
      .filter((item: unknown) => item && typeof item === 'object' && typeof (item as { dataUrl?: unknown }).dataUrl === 'string')
      .map((item: { dataUrl: string; originalName?: string; angleLabel?: string }) => ({
        dataUrl: item.dataUrl,
        originalName: item.originalName,
        angleLabel: item.angleLabel,
      }));
    if (uploads.length === 0) {
      res.status(400).json({ error: 'No valid image payloads received.' });
      return;
    }
    const event = addVenueImages(req.params.eventId, req.user!.sub, req.user!.role, uploads);
    res.status(201).json({ event, venueImages: event.venueImages });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to upload venue images.' });
  }
});

// Delete a venue photo
dreamspaceRouter.delete('/events/:eventId/venue-images/:imageId', requireAuth, (req: Request, res: Response) => {
  try {
    const event = removeVenueImage(req.params.eventId, req.params.imageId, req.user!.sub, req.user!.role);
    res.json({ event, venueImages: event.venueImages });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Venue image not found.' });
  }
});

// Generate exactly 3 distinct decor concepts strictly respecting budget
dreamspaceRouter.post('/events/:eventId/generate-concepts', requireAuth, async (req: Request, res: Response) => {
  try {
    const event = findOwnedDreamspaceEvent(req.params.eventId, req.user!.sub, req.user!.role);
    if (!event) {
      res.status(404).json({ error: 'DreamSpace event not found.' });
      return;
    }
    const result = await generateThreeDecorConcepts(event);
    recordActivity(
      req.user!.sub,
      req.user!.name,
      'Generated 3 DreamSpace Concepts',
      `${event.eventName} (${result.mode === 'live' ? 'Live AI' : 'Smart Template'})`,
      event.linkedEventId
    );
    res.status(201).json(result);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to generate decor concepts.' });
  }
});

// Get concepts for event
dreamspaceRouter.get('/events/:eventId/concepts', requireAuth, (req: Request, res: Response) => {
  try {
    const concepts = listConceptsForEvent(req.params.eventId, req.user!.sub, req.user!.role);
    res.json({ concepts });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'DreamSpace event not found.' });
  }
});

// Generate 5 consistent area visualizations for a concept (async job)
dreamspaceRouter.post('/concepts/:conceptId/generate-images', requireAuth, (req: Request, res: Response) => {
  try {
    const job = startConceptImagesJob(req.params.conceptId, req.user!.sub, req.user!.role);
    res.status(202).json({ jobId: job.id, job });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Concept not found.' });
  }
});

// Generate individual cinematic walkthrough video for a concept (async job)
dreamspaceRouter.post('/concepts/:conceptId/generate-video', requireAuth, (req: Request, res: Response) => {
  try {
    const job = startConceptVideoJob(req.params.conceptId, req.user!.sub, req.user!.role);
    res.status(202).json({ jobId: job.id, job });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Concept not found.' });
  }
});

// Generate 3-concept comparison walkthrough video (async job)
dreamspaceRouter.post('/events/:eventId/comparison-video', requireAuth, (req: Request, res: Response) => {
  try {
    const job = startComparisonVideoJob(req.params.eventId, req.user!.sub, req.user!.role);
    res.status(202).json({ jobId: job.id, job });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to start comparison walkthrough.' });
  }
});

// Interactive area editor (preview cost impact or apply & regenerate area image)
dreamspaceRouter.post('/concepts/:conceptId/edit', requireAuth, async (req: Request, res: Response) => {
  const area = req.body?.area as DreamspaceEditArea;
  const instruction = typeof req.body?.instruction === 'string' ? req.body.instruction.trim() : '';
  const previewOnly = Boolean(req.body?.previewOnly);

  if (!VALID_EDIT_AREAS.includes(area)) {
    res.status(400).json({ error: 'Select a valid decoration area to edit.' });
    return;
  }
  if (instruction.length < 4) {
    res.status(400).json({ error: 'Describe the change you would like (at least 4 characters).' });
    return;
  }

  try {
    if (previewOnly) {
      const proposal = await previewDecorEdit(req.params.conceptId, area, instruction, req.user!.sub, req.user!.role);
      res.json({ proposal });
      return;
    }

    const result = await applyDecorEdit({
      conceptId: req.params.conceptId,
      area,
      instruction,
      approveOverBudget: Boolean(req.body?.approveOverBudget),
      rebalanceToBudget: Boolean(req.body?.rebalanceToBudget),
      regenerateImage: req.body?.regenerateImage !== false,
      userId: req.user!.sub,
      role: req.user!.role,
    });
    res.json(result);
  } catch (err) {
    const status = (err as { status?: number })?.status || 400;
    const proposal = (err as { proposal?: unknown })?.proposal;
    res.status(status).json({
      error: err instanceof Error ? err.message : 'Unable to apply decoration edit.',
      proposal,
    });
  }
});

// Design version history
dreamspaceRouter.get('/concepts/:conceptId/versions', requireAuth, (req: Request, res: Response) => {
  try {
    const result = listVersionsForConcept(req.params.conceptId, req.user!.sub, req.user!.role);
    res.json(result);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Concept not found.' });
  }
});

// Restore / Undo / Redo to a specific version
dreamspaceRouter.post('/concepts/:conceptId/versions/:versionId/restore', requireAuth, (req: Request, res: Response) => {
  try {
    const result = restoreConceptVersion(
      req.params.conceptId,
      req.params.versionId,
      req.user!.sub,
      req.user!.role
    );
    res.json(result);
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Version not found.' });
  }
});

// Mark concept as favourite / selected
dreamspaceRouter.post('/concepts/:conceptId/select', requireAuth, (req: Request, res: Response) => {
  try {
    const concept = selectConcept(req.params.conceptId, req.user!.sub, req.user!.role);
    res.json({ concept });
  } catch (err) {
    res.status(404).json({ error: err instanceof Error ? err.message : 'Concept not found.' });
  }
});

// Poll background job progress
dreamspaceRouter.get('/jobs/:jobId', requireAuth, (req: Request, res: Response) => {
  const job = getJobForUser(req.params.jobId, req.user!.sub, req.user!.role);
  if (!job) {
    res.status(404).json({ error: 'Job not found.' });
    return;
  }
  res.json({ job });
});

// Optional delete DreamSpace event
dreamspaceRouter.delete('/events/:eventId', requireAuth, (req: Request, res: Response) => {
  const event = findOwnedDreamspaceEvent(req.params.eventId, req.user!.sub, req.user!.role);
  if (!event) {
    res.status(404).json({ error: 'DreamSpace event not found.' });
    return;
  }
  const db = getDb();
  const conceptIds = new Set(
    db.dreamspaceConcepts.filter((c) => c.dreamspaceEventId === event.id).map((c) => c.conceptId)
  );
  db.dreamspaceEvents = db.dreamspaceEvents.filter((e) => e.id !== event.id);
  db.dreamspaceConcepts = db.dreamspaceConcepts.filter((c) => c.dreamspaceEventId !== event.id);
  db.dreamspaceVersions = db.dreamspaceVersions.filter((v) => !conceptIds.has(v.conceptId));
  db.dreamspaceJobs = db.dreamspaceJobs.filter((j) => j.dreamspaceEventId !== event.id);
  saveDb(db);
  res.json({ deleted: true, id: event.id });
});
