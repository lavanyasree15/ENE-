import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Film,
  IndianRupee,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  getDecorPresetForEvent,
  mapCategoryToDreamspace,
  resolveDecorBudget,
} from '../../lib/decorPresets';
import type {
  BudgetPlanDoc,
  DreamspaceCapabilities,
  DreamspaceConceptDoc,
  DreamspaceEventDoc,
  DreamspaceJobDoc,
  EventDoc,
} from '../../lib/types';
import { BudgetValidationPanel } from './BudgetValidationPanel';
import { ConceptComparisonGrid } from './ConceptComparisonGrid';
import { DecorEditorPanel } from './DecorEditorPanel';
import { IntakeWizard, type IntakeSubmitPayload } from './IntakeWizard';
import { WalkthroughPlayer } from './WalkthroughPlayer';

interface DreamSpaceStudioProps {
  linkedEvent?: EventDoc | null;
  linkedBudget?: BudgetPlanDoc | null;
  autoFocusLinked?: boolean;
  onConsumeAutoFocus?: () => void;
}

type StudioTab = 'intake' | 'budget' | 'concepts' | 'walkthrough' | 'editor';

export function DreamSpaceStudio({
  linkedEvent,
  linkedBudget,
  autoFocusLinked = false,
  onConsumeAutoFocus,
}: DreamSpaceStudioProps) {
  const [capabilities, setCapabilities] = useState<DreamspaceCapabilities | null>(null);
  const [projects, setProjects] = useState<DreamspaceEventDoc[]>([]);
  const [activeEvent, setActiveEvent] = useState<DreamspaceEventDoc | null>(null);
  const [concepts, setConcepts] = useState<DreamspaceConceptDoc[]>([]);
  const [selectedConceptId, setSelectedConceptId] = useState('');
  const [tab, setTab] = useState<StudioTab>('intake');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [generatingConcepts, setGeneratingConcepts] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Active background jobs keyed by conceptId or 'comparison'
  const [jobsByKey, setJobsByKey] = useState<Record<string, DreamspaceJobDoc>>({});
  const pollTimersRef = useRef<Record<string, number>>({});
  const autoFocusRunningRef = useRef(false);
  const tabRef = useRef<StudioTab>(tab);
  tabRef.current = tab;

  const clearAllTimers = () => {
    Object.values(pollTimersRef.current).forEach((id) => window.clearInterval(id));
    pollTimersRef.current = {};
  };

  useEffect(() => {
    return () => clearAllTimers();
  }, []);

  const refreshEventAndConcepts = async (eventId: string) => {
    const res = await apiRequest<{ event: DreamspaceEventDoc; concepts: DreamspaceConceptDoc[] }>(
      `/api/dreamspace/events/${eventId}`
    );
    setActiveEvent(res.event);
    setProjects((prev) =>
      prev.some((p) => p.id === res.event.id)
        ? prev.map((p) => (p.id === res.event.id ? res.event : p))
        : [res.event, ...prev]
    );
    setConcepts(res.concepts);
    if (res.concepts.length > 0) {
      setSelectedConceptId((prev) =>
        prev && res.concepts.some((c) => c.conceptId === prev)
          ? prev
          : res.event.selectedConceptId || res.concepts[0].conceptId
      );
    }
    return res;
  };

  const focusAndMatchLinkedEvent = async (
    evt: EventDoc,
    budget: BudgetPlanDoc | null | undefined,
    existingProjects: DreamspaceEventDoc[]
  ) => {
    if (autoFocusRunningRef.current) return;
    autoFocusRunningRef.current = true;
    setError('');
    setNotice('');
    try {
      const existing = existingProjects.find((p) => p.linkedEventId === evt.id);
      if (existing) {
        const res = await refreshEventAndConcepts(existing.id);
        if (res.concepts.length > 0) {
          setTab('concepts');
          setNotice(
            `Opened decor concepts matched to "${evt.name}" (${evt.themePreferences || evt.category}).`
          );
          return;
        }
        setGeneratingConcepts(true);
        const gen = await apiRequest<{
          concepts: DreamspaceConceptDoc[];
          notice?: string;
        }>(`/api/dreamspace/events/${existing.id}/generate-concepts`, { method: 'POST' });
        setConcepts(gen.concepts);
        setSelectedConceptId(gen.concepts[0]?.conceptId || '');
        setTab('concepts');
        setNotice(
          gen.notice ||
            `Generated 3 decor concepts matched to "${evt.name}" (${evt.themePreferences || evt.category}).`
        );
        return;
      }

      const preset = getDecorPresetForEvent(evt.category, evt.themePreferences);
      const decorBudget = resolveDecorBudget(evt, budget);
      const created = await apiRequest<{ event: DreamspaceEventDoc }>('/api/dreamspace/events', {
        method: 'POST',
        body: {
          linkedEventId: evt.id,
          eventName: evt.name,
          eventType: mapCategoryToDreamspace(evt.category),
          eventDate: evt.date,
          location: evt.location || 'India',
          expectedGuests: Math.max(10, Number(evt.expectedGuests) || 150),
          totalBudget: decorBudget,
          categoryLimits: {},
          venueType: preset.indoorOutdoor === 'Outdoor' ? 'Outdoor garden' : 'Convention hall',
          indoorOutdoor: preset.indoorOutdoor,
          preferences: {
            theme: evt.themePreferences || preset.theme,
            colors: preset.colors,
            floralPreferences: preset.floralPreferences,
            lightingStyle: preset.lightingStyle,
            stageBackdrop: preset.stageBackdrop,
            styleDirection: preset.styleDirection,
            additionalInstructions: evt.purpose || '',
          },
        },
      });
      const savedEvent = created.event;
      setProjects((prev) => [savedEvent, ...prev.filter((p) => p.id !== savedEvent.id)]);
      setActiveEvent(savedEvent);
      setConcepts([]);
      setSelectedConceptId('');
      setGeneratingConcepts(true);
      setNotice(
        `Matching 3 decor concepts to "${evt.name}" · ${evt.themePreferences || preset.theme} (₹${decorBudget.toLocaleString('en-IN')})...`
      );

      const gen = await apiRequest<{
        concepts: DreamspaceConceptDoc[];
        notice?: string;
      }>(`/api/dreamspace/events/${savedEvent.id}/generate-concepts`, { method: 'POST' });
      setConcepts(gen.concepts);
      setSelectedConceptId(gen.concepts[0]?.conceptId || '');
      setTab('concepts');
      setNotice(
        `3 decor concepts created for ${evt.category} · ${evt.themePreferences || preset.theme} within ₹${decorBudget.toLocaleString('en-IN')}.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to auto-match decor concepts for this event.'
      );
      setTab('intake');
    } finally {
      setGeneratingConcepts(false);
      autoFocusRunningRef.current = false;
      onConsumeAutoFocus?.();
    }
  };

  const loadInitial = async () => {
    setLoading(true);
    try {
      const [capRes, listRes] = await Promise.all([
        apiRequest<DreamspaceCapabilities>('/api/dreamspace/capabilities'),
        apiRequest<{ events: DreamspaceEventDoc[] }>('/api/dreamspace/events'),
      ]);
      setCapabilities(capRes);
      setProjects(listRes.events);

      if (autoFocusLinked && linkedEvent) {
        await focusAndMatchLinkedEvent(linkedEvent, linkedBudget, listRes.events);
      } else if (listRes.events.length > 0) {
        const linkedMatch = linkedEvent
          ? listRes.events.find((p) => p.linkedEventId === linkedEvent.id)
          : undefined;
        const target = linkedMatch || listRes.events[0];
        await refreshEventAndConcepts(target.id);
        setTab('concepts');
      } else {
        setTab('intake');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load DreamSpace AI.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading && autoFocusLinked && linkedEvent) {
      void focusAndMatchLinkedEvent(linkedEvent, linkedBudget, projects);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoFocusLinked, linkedEvent?.id]);

  const startPollingJob = (jobKey: string, job: DreamspaceJobDoc, eventId: string) => {
    setJobsByKey((prev) => ({ ...prev, [jobKey]: job }));
    if (pollTimersRef.current[jobKey]) {
      window.clearInterval(pollTimersRef.current[jobKey]);
    }
    const timerId = window.setInterval(async () => {
      try {
        const res = await apiRequest<{ job: DreamspaceJobDoc }>(`/api/dreamspace/jobs/${job.id}`);
        setJobsByKey((prev) => ({ ...prev, [jobKey]: res.job }));
        if (res.job.status === 'completed' || res.job.status === 'failed') {
          window.clearInterval(pollTimersRef.current[jobKey]);
          delete pollTimersRef.current[jobKey];
          await refreshEventAndConcepts(eventId);
          if (res.job.status === 'failed' && res.job.error) {
            setError(res.job.error);
          } else if (res.job.status === 'completed' && res.job.error && res.job.mode === 'demo') {
            setError(res.job.error);
            if (res.job.stageMessage) setNotice(res.job.stageMessage);
          } else if (res.job.mode === 'storyboard_preview' && tabRef.current === 'walkthrough') {
            // WalkthroughPlayer already displays a single calm storyboard preview banner
            setError('');
            setNotice('');
          } else if (res.job.stageMessage) {
            setNotice(res.job.stageMessage);
          }
        }
      } catch {
        window.clearInterval(pollTimersRef.current[jobKey]);
        delete pollTimersRef.current[jobKey];
      }
    }, 1800);
    pollTimersRef.current[jobKey] = timerId;
  };

  const handleCreateProject = async (payload: IntakeSubmitPayload) => {
    setSubmitting(true);
    setError('');
    setNotice('');
    try {
      const { pendingPhotos, ...eventBody } = payload;
      const created = await apiRequest<{ event: DreamspaceEventDoc }>('/api/dreamspace/events', {
        method: 'POST',
        body: eventBody,
      });
      let savedEvent = created.event;

      if (pendingPhotos.length > 0) {
        const uploaded = await apiRequest<{ event: DreamspaceEventDoc }>(
          `/api/dreamspace/events/${savedEvent.id}/venue-images`,
          {
            method: 'POST',
            body: {
              images: pendingPhotos.map((p) => ({
                dataUrl: p.dataUrl,
                originalName: p.originalName,
                angleLabel: p.angleLabel,
              })),
            },
          }
        );
        savedEvent = uploaded.event;
      }

      setProjects((prev) => [savedEvent, ...prev]);
      setActiveEvent(savedEvent);
      setConcepts([]);
      setSelectedConceptId('');
      setTab('budget');
      setNotice('Project created and budget validated across all 10 categories.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save DreamSpace project.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGenerateConcepts = async () => {
    if (!activeEvent) return;
    setGeneratingConcepts(true);
    setError('');
    setNotice('');
    try {
      const res = await apiRequest<{
        concepts: DreamspaceConceptDoc[];
        mode: 'live' | 'demo';
        notice?: string;
      }>(`/api/dreamspace/events/${activeEvent.id}/generate-concepts`, { method: 'POST' });
      setConcepts(res.concepts);
      setSelectedConceptId(res.concepts[0]?.conceptId || '');
      setTab('concepts');
      setNotice(
        res.notice || 'Generated 3 distinct decoration concepts strictly inside your budget.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate 3 concepts.');
    } finally {
      setGeneratingConcepts(false);
    }
  };

  const handleGenerateImages = async (conceptId: string) => {
    if (!activeEvent) return;
    setError('');
    try {
      const res = await apiRequest<{ job: DreamspaceJobDoc }>(
        `/api/dreamspace/concepts/${conceptId}/generate-images`,
        { method: 'POST' }
      );
      startPollingJob(conceptId, res.job, activeEvent.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start image generation.');
    }
  };

  const handleGenerateVideo = async (conceptId: string) => {
    if (!activeEvent) return;
    setError('');
    try {
      const res = await apiRequest<{ job: DreamspaceJobDoc }>(
        `/api/dreamspace/concepts/${conceptId}/generate-video`,
        { method: 'POST' }
      );
      startPollingJob(conceptId, res.job, activeEvent.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start walkthrough generation.');
    }
  };

  const handleGenerateComparisonVideo = async () => {
    if (!activeEvent) return;
    setError('');
    try {
      const res = await apiRequest<{ job: DreamspaceJobDoc }>(
        `/api/dreamspace/events/${activeEvent.id}/comparison-video`,
        { method: 'POST' }
      );
      startPollingJob('comparison', res.job, activeEvent.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start comparison walkthrough.');
    }
  };

  const handleSelectConcept = async (conceptId: string) => {
    try {
      await apiRequest(`/api/dreamspace/concepts/${conceptId}/select`, { method: 'POST' });
      setSelectedConceptId(conceptId);
      setConcepts((prev) =>
        prev.map((c) => ({ ...c, selected: c.conceptId === conceptId }))
      );
    } catch {
      // Ignore
    }
  };

  const handleDeleteProject = async (eventId: string) => {
    try {
      await apiRequest(`/api/dreamspace/events/${eventId}`, { method: 'DELETE' });
      const remaining = projects.filter((p) => p.id !== eventId);
      setProjects(remaining);
      if (activeEvent?.id === eventId) {
        if (remaining[0]) {
          await refreshEventAndConcepts(remaining[0].id);
        } else {
          setActiveEvent(null);
          setConcepts([]);
          setTab('intake');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete project.');
    }
  };

  const activeConcept =
    concepts.find((c) => c.conceptId === selectedConceptId) || concepts[0] || null;
  const comparisonJob = jobsByKey.comparison;
  const isGeneratingComparison = Boolean(
    comparisonJob && (comparisonJob.status === 'queued' || comparisonJob.status === 'running')
  );
  const generatingVideoForId =
    Object.values(jobsByKey).find(
      (j) =>
        j.type === 'concept_video' &&
        (j.status === 'queued' || j.status === 'running')
    )?.conceptId || null;

  return (
    <div className="space-y-6">
      {/* Brand Hero */}
      <div className="rounded-3xl bg-[#1A1614] px-6 py-7 md:px-8 md:py-8 text-[#FFFCF4] shadow-md overflow-hidden relative">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#E6C792]/15 border border-[#E6C792]/35 px-3 py-1 text-[11px] font-semibold text-[#E6C792]">
              <Layers className="w-3.5 h-3.5" /> ENE-Repeat · DreamSpace AI
            </div>
            <h2 className="font-display text-3xl md:text-4xl mt-3 tracking-tight">
              See Your Event Before It Happens.
            </h2>
            <p className="text-sm text-[#FFFCF4]/75 mt-2 max-w-2xl">
              Generate three distinct decoration concepts strictly matched to your INR budget, explore venue-aware visuals & storyboards, and fine-tune every zone with server-verified budget safety.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {projects.length > 0 && (
              <select
                value={activeEvent?.id || ''}
                onChange={async (e) => {
                  const id = e.target.value;
                  if (id) {
                    await refreshEventAndConcepts(id);
                    setTab('concepts');
                  }
                }}
                aria-label="Switch DreamSpace project"
                className="rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-medium text-[#FFFCF4] focus:outline-none"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id} className="text-[#1A1614]">
                    {p.eventName} · ₹{p.totalBudget.toLocaleString('en-IN')}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setTab('intake')}
              className="flex items-center gap-1.5 rounded-xl bg-[#C59E5B] px-4 py-2.5 text-xs font-bold text-[#1A1614] hover:bg-[#D6B06E]"
            >
              <Plus className="w-4 h-4" /> New Visualization
            </button>
          </div>
        </div>

        {/* Saved venue thumbnail strip if active */}
        {activeEvent && activeEvent.venueImages.length > 0 && (
          <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[#E6C792]">
              <Camera className="w-3.5 h-3.5" /> {activeEvent.venueImages.length} Venue Reference Photo
              {activeEvent.venueImages.length > 1 ? 's' : ''} Attached
            </span>
            <div className="flex gap-2">
              {activeEvent.venueImages.slice(0, 5).map((img) => (
                <img
                  key={img.id}
                  src={img.url}
                  alt={img.angleLabel}
                  title={img.angleLabel}
                  className="w-10 h-10 rounded-lg object-cover border border-white/25"
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Mode / capability notice */}
      {capabilities && capabilities.hfConfigured ? (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-4 py-2.5 text-xs text-emerald-950">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
          <span>
            <span className="font-bold">Hugging Face Image AI Connected:</span> {capabilities.paidMediaNote}
          </span>
        </div>
      ) : (
        capabilities && (
          <div className="rounded-xl border border-[#C59E5B]/40 bg-[#C59E5B]/12 px-4 py-2.5 text-xs text-[#1A1614]">
            <span className="font-bold">Image Setup:</span> {capabilities.paidMediaNote}
          </div>
        )
      )}

      {/* Stage tabs */}
      {activeEvent && (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 min-w-0">
            {(
              [
                { id: 'budget', label: 'Budget Engine', icon: IndianRupee },
                { id: 'concepts', label: `3 Concepts (${concepts.length})`, icon: Sparkles },
                { id: 'walkthrough', label: 'Walkthrough', icon: Film },
                { id: 'editor', label: 'AI Area Editor', icon: Wand2 },
                { id: 'intake', label: 'New Project', icon: Plus },
              ] as Array<{ id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }>
            ).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setNotice('');
                    setError('');
                  }}
                  className={`flex items-center gap-1.5 shrink-0 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#1A1614] text-[#FFFCF4]'
                      : 'bg-[#FFFFFF] border border-[#1A1614]/12 text-[#1A1614] hover:border-[#941C50]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" /> {item.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => handleDeleteProject(activeEvent.id)}
            title="Delete project"
            aria-label="Delete project"
            className="flex items-center gap-1 shrink-0 whitespace-nowrap rounded-lg px-2 py-2 text-[11px] font-medium text-[#1A1614]/55 hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden lg:inline">Delete project</span>
          </button>
        </div>
      )}

      {/* Notifications */}
      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-[#C59E5B]/45 bg-[#FDF7E4] px-4 py-2.5 text-xs font-medium text-[#1A1614]">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice('')}
            aria-label="Dismiss notice"
            className="p-0.5 text-[#1A1614]/55 hover:text-[#1A1614] shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-800">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
            className="p-0.5 text-red-700/70 hover:text-red-900 shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-[#1A1614]/10 bg-[#FFFFFF] py-20 text-sm text-[#1A1614]/70 gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-[#941C50]" />
          {autoFocusLinked && linkedEvent
            ? `Matching decor concepts for ${linkedEvent.name}…`
            : 'Loading DreamSpace AI...'}
        </div>
      ) : tab === 'intake' || !activeEvent ? (
        <IntakeWizard
          key={linkedEvent?.id || 'new'}
          linkedEvent={linkedEvent}
          linkedBudget={linkedBudget}
          submitting={submitting}
          onSubmit={handleCreateProject}
          onCancel={activeEvent ? () => setTab('concepts') : undefined}
        />
      ) : tab === 'budget' ? (
        <BudgetValidationPanel
          plan={activeEvent.budgetPlan}
          eventName={activeEvent.eventName}
          expectedGuests={activeEvent.expectedGuests}
          generatingConcepts={generatingConcepts}
          hasConcepts={concepts.length > 0}
          onGenerateConcepts={handleGenerateConcepts}
        />
      ) : tab === 'concepts' ? (
        concepts.length === 0 ? (
          <div className="rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] p-10 text-center space-y-4">
            <Sparkles className="w-9 h-9 text-[#C59E5B] mx-auto" />
            <h3 className="font-display text-2xl text-[#1A1614]">Ready to generate 3 distinct decor concepts</h3>
            <p className="text-sm text-[#1A1614]/70 max-w-lg mx-auto">
              Every concept will stay strictly inside ₹{activeEvent.totalBudget.toLocaleString('en-IN')} for{' '}
              {activeEvent.expectedGuests} guests at your {activeEvent.venueType.toLowerCase()}.
            </p>
            <button
              type="button"
              disabled={generatingConcepts}
              onClick={handleGenerateConcepts}
              className="inline-flex items-center gap-2 rounded-xl bg-[#C59E5B] px-6 py-3 text-xs font-bold text-[#1A1614] hover:bg-[#D6B06E] disabled:opacity-60"
            >
              {generatingConcepts ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {generatingConcepts ? 'Generating 3 Concepts...' : 'Generate 3 Decor Concepts'}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#1A1614]/70">
                Showing 3 concepts capped at{' '}
                <span className="font-bold text-[#1A1614]">
                  ₹{activeEvent.totalBudget.toLocaleString('en-IN')}
                </span>
                . Estimates are not guaranteed vendor quotes.
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={generatingConcepts}
                  onClick={handleGenerateConcepts}
                  className="rounded-xl border border-[#1A1614]/15 bg-white px-3.5 py-2 text-xs font-semibold text-[#1A1614] hover:bg-[#FFFCF4]"
                >
                  {generatingConcepts ? 'Regenerating...' : 'Regenerate 3 Concepts'}
                </button>
                <button
                  type="button"
                  disabled={isGeneratingComparison}
                  onClick={() => {
                    void handleGenerateComparisonVideo();
                    setTab('walkthrough');
                  }}
                  className="flex items-center gap-1.5 rounded-xl bg-[#1A1614] px-4 py-2 text-xs font-semibold text-[#FFFCF4] hover:bg-[#941C50]"
                >
                  <Film className="w-3.5 h-3.5 text-[#E6C792]" /> Compare Walkthrough
                </button>
              </div>
            </div>

            <ConceptComparisonGrid
              concepts={concepts}
              totalBudget={activeEvent.totalBudget}
              selectedConceptId={selectedConceptId}
              activeJobsByConcept={jobsByKey}
              onSelectConcept={handleSelectConcept}
              onGenerateImages={handleGenerateImages}
              onGenerateVideo={handleGenerateVideo}
              onOpenEditor={(cid) => {
                setSelectedConceptId(cid);
                setTab('editor');
              }}
              onOpenWalkthrough={(cid) => {
                setSelectedConceptId(cid);
                setTab('walkthrough');
              }}
            />
          </div>
        )
      ) : tab === 'walkthrough' ? (
        <WalkthroughPlayer
          event={activeEvent}
          concepts={concepts}
          activeConcept={activeConcept}
          hfConfigured={Boolean(capabilities?.hfConfigured)}
          generatingVideoForId={generatingVideoForId}
          generatingComparison={isGeneratingComparison}
          onGenerateConceptVideo={handleGenerateVideo}
          onGenerateComparisonVideo={handleGenerateComparisonVideo}
          onGenerateVisuals={(cid) => {
            void handleGenerateImages(cid);
            setTab('concepts');
          }}
        />
      ) : (
        activeConcept && (
          <DecorEditorPanel
            concept={activeConcept}
            originalBudget={activeEvent.totalBudget}
            onConceptUpdated={(updated) => {
              setConcepts((prev) =>
                prev.map((c) => (c.conceptId === updated.conceptId ? updated : c))
              );
            }}
          />
        )
      )}
    </div>
  );
}
