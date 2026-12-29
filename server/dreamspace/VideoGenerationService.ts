import { GoogleGenAI } from '@google/genai';
import { getCollections } from '../db.ts';
import { AREA_ORDER, generateSingleAreaImage } from './ImageGenerationService.ts';
import type { DreamspaceConceptDoc, DreamspaceEventDoc, DreamspaceVideoAsset } from '../types.ts';
import { createJob, findActiveJob, updateJob } from './jobs.ts';
import { readMediaAsBase64, saveGeneratedBinary, signMediaUrl } from './storage.ts';

export const VIDEO_MODEL = 'gemini-omni-1.2-flash';

function getVideoClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

async function extractVideoBuffer(outputVideo: { data?: string; uri?: string } | undefined): Promise<Buffer> {
  if (!outputVideo) {
    throw new Error('Video model returned no video payload.');
  }
  if (outputVideo.data) {
    return Buffer.from(outputVideo.data, 'base64');
  }
  if (outputVideo.uri) {
    let parsed: URL;
    try {
      parsed = new URL(outputVideo.uri);
    } catch {
      throw new Error('Video download URI was invalid.');
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'generativelanguage.googleapis.com') {
      throw new Error('Refused video download from untrusted host.');
    }
    const resp = await fetch(parsed.toString(), {
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
    });
    if (!resp.ok) {
      throw new Error(`Failed to fetch generated video (${resp.status}).`);
    }
    return Buffer.from(await resp.arrayBuffer());
  }
  throw new Error('Video payload contained neither inline bytes nor download URI.');
}

function buildStoryboardFallbackVideo(reason: string): DreamspaceVideoAsset {
  return {
    status: 'storyboard_preview',
    mode: 'storyboard_preview',
    labelText: 'Animated Storyboard Preview (Not an AI-Generated MP4)',
    notice: reason,
    updatedAt: new Date().toISOString(),
  };
}

function getConciseVideoNotice(kind: 'concept' | 'comparison', hfConfigured: boolean): string {
  if (kind === 'comparison') {
    return hfConfigured
      ? 'MP4 comparison video requires a paid Gemini video key. Showing your interactive 3-concept storyboard comparison below.'
      : 'MP4 comparison video requires a paid Gemini video key. Showing your 3-concept storyboard comparison preview below.';
  }
  return hfConfigured
    ? 'MP4 export requires a paid Gemini video key. Playing your animated 7-scene storyboard with custom Hugging Face decor visuals instead.'
    : 'MP4 export requires a paid Gemini video key. Showing your animated 7-scene storyboard preview instead.';
}

async function ensureHfStoryboardImages(jobId: string, eventId: string, conceptId: string): Promise<number> {
  if (!process.env.HF_TOKEN?.trim()) return 0;
  let generated = 0;
  for (let i = 0; i < AREA_ORDER.length; i++) {
    const area = AREA_ORDER[i];
    const cols = await getCollections();
    const liveConcept = await cols.dreamspaceConcepts.findOne({ conceptId }, { projection: { _id: 0 } });
    const liveEvent = await cols.dreamspaceEvents.findOne({ id: eventId }, { projection: { _id: 0 } });
    if (!liveConcept || !liveEvent) break;
    if (liveConcept.images[area]?.mode === 'live' && liveConcept.images[area]?.url) continue;

    await updateJob(jobId, {
      status: 'running',
      progressPct: 35 + Math.round(((i + 1) / AREA_ORDER.length) * 55),
      stageMessage: `Preparing custom Hugging Face scene ${i + 1}/${AREA_ORDER.length} for storyboard walkthrough...`,
    });
    try {
      const asset = await generateSingleAreaImage(null, liveEvent, liveConcept, area);
      if (asset.mode === 'live') {
        await cols.dreamspaceConcepts.updateOne(
          { conceptId },
          { $set: { [`images.${area}`]: asset, updatedAt: new Date().toISOString() } }
        );
        generated++;
      }
    } catch {
      // Keep existing image for this scene if HF fails transiently
    }
  }
  return generated;
}

function pickReferenceFrame(event: DreamspaceEventDoc, concept: DreamspaceConceptDoc) {
  // Prefer live stage image, then entrance, then lighting, then first uploaded venue photo
  for (const key of ['stage', 'lighting_overall', 'entrance'] as const) {
    const img = concept.images[key];
    if (img?.mode === 'live' && img.filename) {
      const loaded = readMediaAsBase64(event.id, img.filename);
      if (loaded) return loaded;
    }
  }
  const firstVenue = event.venueImages[0];
  if (firstVenue) {
    const loaded = readMediaAsBase64(event.id, firstVenue.filename);
    if (loaded) return loaded;
  }
  return null;
}

export async function startConceptVideoJob(conceptId: string, userId: string, role: string) {
  const { dreamspaceConcepts, dreamspaceEvents } = await getCollections();
  const concept = await dreamspaceConcepts.findOne({ conceptId }, { projection: { _id: 0 } });
  if (!concept || (concept.ownerId !== userId && role !== 'admin')) {
    throw new Error('Concept not found.');
  }
  const event = await dreamspaceEvents.findOne({ id: concept.dreamspaceEventId }, { projection: { _id: 0 } });
  if (!event) {
    throw new Error('Parent DreamSpace event not found.');
  }

  const existing = await findActiveJob('concept_video', event.id, concept.conceptId);
  if (existing) return existing;

  const job = await createJob({
    ownerId: concept.ownerId,
    dreamspaceEventId: event.id,
    conceptId: concept.conceptId,
    type: 'concept_video',
    stageMessage: 'Preparing 7-scene cinematic walkthrough storyboard...',
  });

  const generatingVideo: DreamspaceVideoAsset = {
    status: 'generating',
    mode: 'none',
    labelText: 'Generating walkthrough video...',
    updatedAt: new Date().toISOString(),
  };
  await dreamspaceConcepts.updateOne(
    { conceptId },
    { $set: { video: generatingVideo, updatedAt: generatingVideo.updatedAt } }
  );

  void (async () => {
    try {
      const client = getVideoClient();
      const hfConfigured = Boolean(process.env.HF_TOKEN?.trim());
      if (!client) {
        await ensureHfStoryboardImages(job.id, event.id, conceptId);
        const cols = await getCollections();
        const fallbackVideo = buildStoryboardFallbackVideo(getConciseVideoNotice('concept', hfConfigured));
        await cols.dreamspaceConcepts.updateOne(
          { conceptId },
          { $set: { video: fallbackVideo, updatedAt: new Date().toISOString() } }
        );
        await updateJob(job.id, {
          status: 'completed',
          progressPct: 100,
          mode: 'storyboard_preview',
          stageMessage: hfConfigured
            ? 'Animated storyboard preview ready with custom Hugging Face decor visuals.'
            : 'Animated storyboard preview ready.',
        });
        return;
      }

      await updateJob(job.id, {
        status: 'running',
        progressPct: 20,
        stageMessage: `Requesting cinematic walkthrough video from ${VIDEO_MODEL}...`,
      });

      try {
        const refFrame = pickReferenceFrame(event, concept);
        const storyboardText = concept.videoStoryboard
          .map((s) => `${s.sceneNumber}. ${s.title} (${s.cameraMovement}): ${s.prompt}`)
          .join(' ');
        const videoPrompt = `Cinematic realistic architectural event walkthrough video for "${concept.conceptName}" (${event.eventType} for ${event.expectedGuests} guests, budget ₹${event.totalBudget.toLocaleString('en-IN')}). Smooth stabilized camera glide, warm photorealistic lighting, no text overlays, no watermarks. Storyboard sequence: ${storyboardText}`;

        const input = refFrame
          ? [
              { type: 'image' as const, mime_type: refFrame.mimeType, data: refFrame.base64 },
              { type: 'text' as const, text: videoPrompt },
            ]
          : videoPrompt;

        const interaction = await client.interactions.create(
          {
            model: VIDEO_MODEL,
            input,
            background: false,
            store: false,
            stream: false,
            response_format: {
              type: 'video',
              aspect_ratio: '16:9',
              duration: '10s',
              resolution: '720p',
            },
          },
          { timeout: 300_000 }
        );

        await updateJob(job.id, { progressPct: 80, stageMessage: 'Saving generated walkthrough video...' });
        const buffer = await extractVideoBuffer(interaction.output_video);
        const saved = saveGeneratedBinary(
          event.id,
          buffer,
          interaction.output_video?.mime_type || 'video/mp4',
          `${concept.conceptId}_walkthrough`
        );

        const cols = await getCollections();
        const readyVideo: DreamspaceVideoAsset = {
          status: 'ready',
          mode: 'live',
          filename: saved.filename,
          url: signMediaUrl(event.id, saved.filename, concept.ownerId),
          durationSec: 10,
          labelText: `AI-Generated Walkthrough Video (${VIDEO_MODEL})`,
          updatedAt: new Date().toISOString(),
        };
        await cols.dreamspaceConcepts.updateOne(
          { conceptId },
          { $set: { video: readyVideo, updatedAt: readyVideo.updatedAt } }
        );

        await updateJob(job.id, {
          status: 'completed',
          progressPct: 100,
          mode: 'live',
          stageMessage: 'Cinematic AI walkthrough video ready.',
        });
      } catch {
        await ensureHfStoryboardImages(job.id, event.id, conceptId);
        const cols = await getCollections();
        const fallbackVideo = buildStoryboardFallbackVideo(getConciseVideoNotice('concept', hfConfigured));
        await cols.dreamspaceConcepts.updateOne(
          { conceptId },
          { $set: { video: fallbackVideo, updatedAt: fallbackVideo.updatedAt } }
        );
        await updateJob(job.id, {
          status: 'completed',
          progressPct: 100,
          mode: 'storyboard_preview',
          stageMessage: hfConfigured
            ? 'Animated storyboard preview ready with custom Hugging Face decor visuals.'
            : 'Animated storyboard preview ready.',
        });
      }
    } catch (err) {
      await updateJob(job.id, {
        status: 'failed',
        progressPct: 100,
        stageMessage: 'Walkthrough video job failed.',
        error: err instanceof Error ? err.message : 'Unexpected job error',
      }).catch(() => {});
    }
  })();

  return job;
}

export async function startComparisonVideoJob(eventId: string, userId: string, role: string) {
  const { dreamspaceEvents, dreamspaceConcepts } = await getCollections();
  const event = await dreamspaceEvents.findOne({ id: eventId }, { projection: { _id: 0 } });
  if (!event || (event.ownerId !== userId && role !== 'admin')) {
    throw new Error('DreamSpace event not found.');
  }
  const concepts = await dreamspaceConcepts
    .find({ dreamspaceEventId: eventId }, { projection: { _id: 0 } })
    .sort({ orderIndex: 1 })
    .toArray();
  if (concepts.length < 3) {
    throw new Error('Generate all 3 concepts before creating the comparison walkthrough.');
  }

  const existing = await findActiveJob('comparison_video', event.id);
  if (existing) return existing;

  const job = await createJob({
    ownerId: event.ownerId,
    dreamspaceEventId: event.id,
    type: 'comparison_video',
    stageMessage: 'Preparing 3-concept visual comparison walkthrough...',
  });

  const generatingVideo: DreamspaceVideoAsset = {
    status: 'generating',
    mode: 'none',
    labelText: 'Generating 3-concept comparison video...',
    updatedAt: new Date().toISOString(),
  };
  await dreamspaceEvents.updateOne(
    { id: eventId },
    { $set: { comparisonVideo: generatingVideo, updatedAt: generatingVideo.updatedAt } }
  );

  void (async () => {
    try {
      const client = getVideoClient();
      const hfConfigured = Boolean(process.env.HF_TOKEN?.trim());
      if (!client) {
        const cols = await getCollections();
        const fallbackVideo = buildStoryboardFallbackVideo(
          getConciseVideoNotice('comparison', hfConfigured)
        );
        await cols.dreamspaceEvents.updateOne(
          { id: eventId },
          { $set: { comparisonVideo: fallbackVideo, updatedAt: fallbackVideo.updatedAt } }
        );
        await updateJob(job.id, {
          status: 'completed',
          progressPct: 100,
          mode: 'storyboard_preview',
          stageMessage: '3-concept storyboard comparison preview ready.',
        });
        return;
      }

      await updateJob(job.id, {
        status: 'running',
        progressPct: 25,
        stageMessage: `Generating 3-concept comparison video via ${VIDEO_MODEL}...`,
      });

      try {
        const summaryLines = concepts.map(
          (c, i) => `Concept ${i + 1}: "${c.conceptName}" (${c.styleTier}) — ₹${c.budgetTotal.toLocaleString('en-IN')}. ${c.tagline}`
        );
        const refFrame = pickReferenceFrame(event, concepts[0]);
        const prompt = `Smooth cinematic comparison showcase transitioning gracefully through three distinct event decoration moods for the same ${event.venueType.toLowerCase()} venue (${event.eventName}, budget ₹${event.totalBudget.toLocaleString('en-IN')}): ${summaryLines.join(' ')} Same venue architecture across transitions, warm realistic lighting, no text overlays, no watermarks.`;

        const input = refFrame
          ? [
              { type: 'image' as const, mime_type: refFrame.mimeType, data: refFrame.base64 },
              { type: 'text' as const, text: prompt },
            ]
          : prompt;

        const interaction = await client.interactions.create(
          {
            model: VIDEO_MODEL,
            input,
            background: false,
            store: false,
            stream: false,
            response_format: {
              type: 'video',
              aspect_ratio: '16:9',
              duration: '10s',
              resolution: '720p',
            },
          },
          { timeout: 300_000 }
        );

        const buffer = await extractVideoBuffer(interaction.output_video);
        const saved = saveGeneratedBinary(
          event.id,
          buffer,
          interaction.output_video?.mime_type || 'video/mp4',
          'comparison_walkthrough'
        );

        const cols = await getCollections();
        const readyVideo: DreamspaceVideoAsset = {
          status: 'ready',
          mode: 'live',
          filename: saved.filename,
          url: signMediaUrl(event.id, saved.filename, event.ownerId),
          durationSec: 10,
          labelText: `AI-Generated 3-Concept Comparison Video (${VIDEO_MODEL})`,
          updatedAt: new Date().toISOString(),
        };
        await cols.dreamspaceEvents.updateOne(
          { id: eventId },
          { $set: { comparisonVideo: readyVideo, updatedAt: readyVideo.updatedAt } }
        );

        await updateJob(job.id, {
          status: 'completed',
          progressPct: 100,
          mode: 'live',
          stageMessage: '3-concept comparison AI video ready.',
        });
      } catch {
        const cols = await getCollections();
        const fallbackVideo = buildStoryboardFallbackVideo(
          getConciseVideoNotice('comparison', hfConfigured)
        );
        await cols.dreamspaceEvents.updateOne(
          { id: eventId },
          { $set: { comparisonVideo: fallbackVideo, updatedAt: fallbackVideo.updatedAt } }
        );
        await updateJob(job.id, {
          status: 'completed',
          progressPct: 100,
          mode: 'storyboard_preview',
          stageMessage: '3-concept storyboard comparison preview ready.',
        });
      }
    } catch (err) {
      await updateJob(job.id, {
        status: 'failed',
        progressPct: 100,
        stageMessage: 'Comparison video job failed.',
        error: err instanceof Error ? err.message : 'Unexpected job error',
      }).catch(() => {});
    }
  })();

  return job;
}
