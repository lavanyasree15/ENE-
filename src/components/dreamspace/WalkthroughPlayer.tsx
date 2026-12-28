import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  Film,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { DreamspaceConceptDoc, DreamspaceEventDoc } from '../../lib/types';

interface WalkthroughPlayerProps {
  event: DreamspaceEventDoc;
  concepts: DreamspaceConceptDoc[];
  activeConcept: DreamspaceConceptDoc | null;
  hfConfigured?: boolean;
  generatingVideoForId: string | null;
  generatingComparison: boolean;
  onGenerateConceptVideo: (conceptId: string) => void;
  onGenerateComparisonVideo: () => void;
  onGenerateVisuals?: (conceptId: string) => void;
}

export function WalkthroughPlayer({
  event,
  concepts,
  activeConcept,
  hfConfigured = false,
  generatingVideoForId,
  generatingComparison,
  onGenerateConceptVideo,
  onGenerateComparisonVideo,
  onGenerateVisuals,
}: WalkthroughPlayerProps) {
  const [mode, setMode] = useState<'concept' | 'comparison'>('concept');
  const [sceneIdx, setSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const selected = activeConcept || concepts[0] || null;
  const storyboard = selected?.videoStoryboard || [];
  const isLiveConceptVideo = selected?.video?.mode === 'live' && Boolean(selected?.video?.url);
  const isLiveComparisonVideo = event.comparisonVideo?.mode === 'live' && Boolean(event.comparisonVideo?.url);

  useEffect(() => {
    setSceneIdx(0);
    setPlaying(false);
  }, [selected?.conceptId, mode]);

  useEffect(() => {
    if (!playing) return;
    if (mode === 'concept' && isLiveConceptVideo) return;
    if (mode === 'comparison' && isLiveComparisonVideo) return;

    const totalFrames = mode === 'concept' ? storyboard.length : concepts.length;
    if (totalFrames === 0) return;
    const timer = window.setInterval(() => {
      setSceneIdx((prev) => (prev + 1) % totalFrames);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [playing, mode, isLiveConceptVideo, isLiveComparisonVideo, storyboard.length, concepts.length]);

  const currentScene = storyboard[sceneIdx] || storyboard[0];

  const resolveSceneImage = (): string | null => {
    if (!selected || !currentScene) return null;
    if (currentScene.areaKey === 'venue_original') {
      return event.venueImages[0]?.url || selected.images.lighting_overall?.url || selected.images.stage?.url || null;
    }
    if (currentScene.areaKey === 'hero_reveal') {
      return selected.images.lighting_overall?.url || selected.images.stage?.url || null;
    }
    return selected.images[currentScene.areaKey]?.url || selected.images.stage?.url || null;
  };

  const handleToggleFullscreen = () => {
    if (videoRef.current && videoRef.current.requestFullscreen) {
      void videoRef.current.requestFullscreen();
    }
  };

  if (!selected) {
    return (
      <div className="rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] p-10 text-center text-sm text-[#1A1614]/70">
        Generate your 3 decoration concepts first to explore walkthrough videos and storyboards.
      </div>
    );
  }

  const conceptImg = resolveSceneImage();
  const isBusy = generatingVideoForId === selected.conceptId || generatingComparison;

  return (
    <div className="space-y-6">
      {/* Mode switch & generators */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('concept')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              mode === 'concept'
                ? 'bg-[#1A1614] text-[#FFFCF4]'
                : 'bg-white border border-[#1A1614]/15 text-[#1A1614]'
            }`}
          >
            Concept Walkthrough ({selected.conceptName})
          </button>
          <button
            type="button"
            onClick={() => setMode('comparison')}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              mode === 'comparison'
                ? 'bg-[#1A1614] text-[#FFFCF4]'
                : 'bg-white border border-[#1A1614]/15 text-[#1A1614]'
            }`}
          >
            3-Concept Comparison
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {((mode === 'concept' && !isLiveConceptVideo) ||
            (mode === 'comparison' && !isLiveComparisonVideo)) && (
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="flex items-center gap-1.5 rounded-xl bg-[#C59E5B] px-4 py-2 text-xs font-bold text-[#1A1614] hover:bg-[#D6B06E]"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing
                ? 'Pause Walkthrough'
                : mode === 'comparison'
                ? 'Play Comparison Preview'
                : 'Play Animated Walkthrough'}
            </button>
          )}
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onGenerateConceptVideo(selected.conceptId)}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:opacity-60 ${
              isLiveConceptVideo
                ? 'bg-[#C59E5B] font-bold text-[#1A1614] hover:bg-[#D6B06E]'
                : 'border border-[#1A1614]/20 bg-white text-[#1A1614] hover:bg-[#FFFCF4]'
            }`}
          >
            <Film className="w-3.5 h-3.5 text-[#941C50]" />
            {generatingVideoForId === selected.conceptId
              ? 'Preparing...'
              : isLiveConceptVideo
              ? 'Regenerate MP4 Video'
              : 'Generate MP4 (Paid Key)'}
          </button>
          <button
            type="button"
            disabled={isBusy || concepts.length < 3}
            onClick={onGenerateComparisonVideo}
            className="flex items-center gap-1.5 rounded-xl border border-[#1A1614]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#1A1614] hover:bg-[#FFFCF4] disabled:opacity-60"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#941C50]" />
            {generatingComparison
              ? 'Preparing...'
              : isLiveComparisonVideo
              ? 'Regenerate Comparison'
              : 'Compare MP4 (Paid Key)'}
          </button>
        </div>
      </div>

      {/* Single calm honesty notice when NOT live AI MP4 */}
      {((mode === 'concept' && !isLiveConceptVideo) || (mode === 'comparison' && !isLiveComparisonVideo)) && (() => {
        const rawNotice = mode === 'concept' ? selected.video.notice : event.comparisonVideo?.notice;
        const cleanNotice =
          rawNotice && !/401\/403|rejected|GEMINI_API_KEY/i.test(rawNotice)
            ? rawNotice
            : hfConfigured
            ? 'Press "Play Animated Walkthrough" to step through your custom Hugging Face decor scenes. MP4 video export requires a paid Gemini video key.'
            : 'Press "Play Animated Walkthrough" to step through the 7-scene storyboard preview. MP4 video export requires a paid Gemini video key.';
        return (
          <div className="flex items-start gap-2.5 rounded-xl border border-[#C59E5B]/45 bg-[#C59E5B]/10 px-4 py-2.5 text-xs text-[#1A1614]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#9E7434]" />
            <div>
              <span className="font-bold">Animated Storyboard Preview (Not an AI-Generated MP4).</span>{' '}
              <span>{cleanNotice}</span>
            </div>
          </div>
        );
      })()}

      {/* Player Canvas */}
      <div className="rounded-2xl overflow-hidden bg-[#1A1614] border border-[#1A1614]/20 shadow-md">
        {mode === 'concept' && isLiveConceptVideo ? (
          <div>
            <video
              ref={videoRef}
              src={selected.video.url}
              controls
              muted={muted}
              playsInline
              className="w-full aspect-video bg-black"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs text-[#FFFCF4]">
              <span className="font-semibold text-[#E6C792]">{selected.video.labelText}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="rounded-lg bg-white/10 px-2.5 py-1.5 hover:bg-white/20"
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  className="rounded-lg bg-white/10 px-2.5 py-1.5 hover:bg-white/20"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <a
                  href={selected.video.url}
                  download={`${selected.conceptName.replace(/\s+/g, '_')}_walkthrough.mp4`}
                  className="flex items-center gap-1 rounded-lg bg-[#C59E5B] px-3 py-1.5 font-bold text-[#1A1614]"
                >
                  <Download className="w-3.5 h-3.5" /> Download MP4
                </a>
              </div>
            </div>
          </div>
        ) : mode === 'comparison' && isLiveComparisonVideo ? (
          <div>
            <video
              ref={videoRef}
              src={event.comparisonVideo?.url}
              controls
              muted={muted}
              playsInline
              className="w-full aspect-video bg-black"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs text-[#FFFCF4]">
              <span className="font-semibold text-[#E6C792]">{event.comparisonVideo?.labelText}</span>
              <a
                href={event.comparisonVideo?.url}
                download={`${event.eventName.replace(/\s+/g, '_')}_comparison.mp4`}
                className="flex items-center gap-1 rounded-lg bg-[#C59E5B] px-3 py-1.5 font-bold text-[#1A1614]"
              >
                <Download className="w-3.5 h-3.5" /> Download MP4
              </a>
            </div>
          </div>
        ) : mode === 'concept' ? (
          /* Honest 7-scene storyboard preview */
          <div>
            <div className="relative aspect-video bg-[#14100F] overflow-hidden">
              {conceptImg ? (
                <img
                  key={conceptImg + '-' + sceneIdx}
                  src={conceptImg}
                  alt={currentScene?.title || selected.conceptName}
                  className={`w-full h-full object-cover opacity-95 transition-transform duration-[3200ms] ease-out ${
                    playing ? 'scale-105' : 'scale-100'
                  }`}
                />
              ) : (
                <div className="flex flex-col items-center justify-center h-full text-[#FFFCF4]/75 px-6 text-center gap-3">
                  <Film className="w-10 h-10 text-[#E6C792]" />
                  <p className="text-sm font-medium max-w-md">
                    Generate your 5 decor images first to populate this animated walkthrough preview.
                  </p>
                  {onGenerateVisuals && (
                    <button
                      type="button"
                      onClick={() => onGenerateVisuals(selected.conceptId)}
                      className="rounded-xl bg-[#C59E5B] px-4 py-2 text-xs font-bold text-[#1A1614] hover:bg-[#D6B06E] cursor-pointer"
                    >
                      Generate 5 Visuals
                    </button>
                  )}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#1A1614]/95 via-[#1A1614]/25 to-transparent pointer-events-none" />
              <div className="absolute top-4 left-4 rounded-lg bg-[#1A1614]/85 border border-[#E6C792]/40 px-3 py-1 text-[11px] font-semibold text-[#E6C792]">
                Storyboard Preview · Scene {currentScene?.sceneNumber || 1} of {storyboard.length}
              </div>
              <div className="absolute bottom-4 left-4 right-4 text-[#FFFCF4]">
                <p className="text-[11px] uppercase tracking-wider text-[#C59E5B] font-semibold">
                  Camera: {currentScene?.cameraMovement}
                </p>
                <h4 className="font-display text-2xl mt-0.5">{currentScene?.title}</h4>
                <p className="text-xs text-[#FFFCF4]/85 mt-1 max-w-2xl">{currentScene?.narration}</p>
                <div className="mt-3 h-1 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#C59E5B] transition-all duration-300"
                    style={{
                      width: `${Math.round(((sceneIdx + 1) / Math.max(1, storyboard.length)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-white/10">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="flex items-center gap-1.5 rounded-lg bg-[#C59E5B] px-3.5 py-1.5 text-xs font-bold text-[#1A1614]"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {playing ? 'Pause Preview' : 'Step Through Scenes'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setSceneIdx(0);
                  }}
                  className="rounded-lg bg-white/10 p-1.5 text-[#FFFCF4] hover:bg-white/20"
                  aria-label="Replay storyboard"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {storyboard.map((sc, i) => (
                  <button
                    key={sc.sceneNumber}
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setSceneIdx(i);
                    }}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold transition ${
                      i === sceneIdx
                        ? 'bg-[#E6C792] text-[#1A1614]'
                        : 'bg-white/10 text-[#FFFCF4]/75 hover:bg-white/20'
                    }`}
                  >
                    {sc.sceneNumber}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Honest 3-concept comparison storyboard */
          <div className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {concepts.map((c, idx) => {
                const img = c.images.stage?.url || c.images.lighting_overall?.url;
                const active = idx === sceneIdx % Math.max(1, concepts.length);
                return (
                  <button
                    key={c.conceptId}
                    type="button"
                    onClick={() => setSceneIdx(idx)}
                    className={`text-left rounded-xl overflow-hidden border transition ${
                      active ? 'border-[#C59E5B] ring-2 ring-[#C59E5B]/40' : 'border-white/15 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <div className="aspect-video bg-[#14100F] relative">
                      {img ? (
                        <img src={img} alt={c.conceptName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="flex items-center justify-center h-full text-xs text-[#FFFCF4]/50">
                          No image yet
                        </div>
                      )}
                      <span className="absolute top-2 left-2 rounded bg-[#1A1614]/85 px-2 py-0.5 text-[10px] font-bold text-[#C59E5B]">
                        Concept {idx + 1}
                      </span>
                    </div>
                    <div className="bg-white/5 p-3 text-[#FFFCF4]">
                      <div className="font-display text-base">{c.conceptName}</div>
                      <div className="text-[11px] text-[#E6C792] mt-0.5">
                        ₹{c.budgetTotal.toLocaleString('en-IN')} est. · {c.styleTier}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between text-xs text-[#FFFCF4]/75">
              <span>Storyboard Comparison Preview — click any concept card to highlight.</span>
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="flex items-center gap-1.5 rounded-lg bg-[#C59E5B] px-3 py-1.5 font-bold text-[#1A1614]"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {playing ? 'Pause' : 'Auto-Highlight'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 7-scene storyboard breakdown */}
      {mode === 'concept' && (
        <div className="rounded-2xl border border-[#1A1614]/12 bg-[#FFFFFF] p-5">
          <h4 className="font-display text-lg text-[#1A1614] mb-3">7-Scene Walkthrough Storyboard</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {storyboard.map((sc, i) => (
              <button
                key={sc.sceneNumber}
                type="button"
                onClick={() => {
                  setPlaying(false);
                  setSceneIdx(i);
                }}
                className={`text-left rounded-xl border p-3 transition ${
                  i === sceneIdx && !isLiveConceptVideo
                    ? 'border-[#1A1614] bg-[#1A1614] text-[#FFFCF4]'
                    : 'border-[#1A1614]/10 bg-white text-[#1A1614] hover:border-[#941C50]'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#C59E5B]">
                  Scene {sc.sceneNumber} · {sc.durationSec}s
                </div>
                <div className="text-xs font-bold mt-1">{sc.title}</div>
                <div className={`text-[11px] mt-1 ${i === sceneIdx && !isLiveConceptVideo ? 'text-[#FFFCF4]/75' : 'text-[#1A1614]/65'}`}>
                  {sc.cameraMovement}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
