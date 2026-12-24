import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { ReelScene } from '../lib/media';
import { MediaImage } from './MediaImage';

interface CinematicReelProps {
  scenes: ReelScene[];
  activeIndex?: number;
  onIndexChange?: (index: number) => void;
  intervalMs?: number;
  playing?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  className?: string;
  scrimClassName?: string;
  showControls?: boolean;
  controlsPlacement?: 'bottom-right' | 'bottom-center' | 'top-right';
  children?: React.ReactNode;
}

export function CinematicReel({
  scenes,
  activeIndex,
  onIndexChange,
  intervalMs = 6200,
  playing: controlledPlaying,
  onPlayingChange,
  className = '',
  scrimClassName = 'bg-gradient-to-t from-[#14100F]/82 via-[#1F1B19]/28 to-[#14100F]/35',
  showControls = true,
  controlsPlacement = 'bottom-right',
  children,
}: CinematicReelProps) {
  const prefersReducedMotion = useReducedMotion();
  const [internalIndex, setInternalIndex] = useState(0);
  const [internalPlaying, setInternalPlaying] = useState(true);
  const [videoFailedId, setVideoFailedId] = useState<string | null>(null);

  const index = activeIndex !== undefined ? activeIndex % scenes.length : internalIndex % scenes.length;
  const isPlaying = (controlledPlaying ?? internalPlaying) && !prefersReducedMotion;
  const scene = scenes[index];

  function goTo(next: number) {
    const normalized = ((next % scenes.length) + scenes.length) % scenes.length;
    if (onIndexChange) onIndexChange(normalized);
    else setInternalIndex(normalized);
  }

  function togglePlay() {
    const next = !(controlledPlaying ?? internalPlaying);
    if (onPlayingChange) onPlayingChange(next);
    else setInternalPlaying(next);
  }

  useEffect(() => {
    if (!isPlaying || scenes.length <= 1) return;
    const timer = window.setInterval(() => {
      const next = (index + 1) % scenes.length;
      if (onIndexChange) onIndexChange(next);
      else setInternalIndex(next);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, index, intervalMs, scenes.length, onIndexChange]);

  const useRealVideo = Boolean(scene.videoSrc && videoFailedId !== scene.id);

  const controlsPositionClass =
    controlsPlacement === 'top-right'
      ? 'top-4 right-4'
      : controlsPlacement === 'bottom-center'
      ? 'bottom-5 left-1/2 -translate-x-1/2'
      : 'bottom-6 right-6';

  const hasExplicitPosition = /\b(absolute|fixed|sticky)\b/.test(className);

  return (
    <div className={`${hasExplicitPosition ? '' : 'relative '}overflow-hidden bg-[#14100F] ${className}`}>
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          key={scene.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: prefersReducedMotion ? 0.1 : 1.05, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 w-full h-full"
        >
          {useRealVideo ? (
            <video
              key={scene.videoSrc}
              src={scene.videoSrc}
              poster={scene.image}
              autoPlay={isPlaying}
              muted
              loop
              playsInline
              onError={() => setVideoFailedId(scene.id)}
              className="w-full h-full object-cover object-center"
            />
          ) : (
            <motion.div
              className="w-full h-full"
              initial={
                prefersReducedMotion
                  ? { scale: 1, x: '0%', y: '0%' }
                  : scene.motionFrom
              }
              animate={
                prefersReducedMotion || !isPlaying
                  ? { scale: 1, x: '0%', y: '0%' }
                  : scene.motionTo
              }
              transition={{ duration: intervalMs / 1000 + 1.1, ease: 'linear' }}
            >
              <MediaImage
                src={scene.image}
                alt={scene.title}
                className={`w-full h-full object-cover ${scene.objectPosition ?? 'object-center'} select-none`}
                fallbackLabel={scene.title}
              />
            </motion.div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Measured contrast scrim */}
      <div className={`absolute inset-0 pointer-events-none ${scrimClassName}`} aria-hidden="true" />

      {children}

      {showControls && scenes.length > 1 && (
        <div
          className={`absolute z-20 flex items-center gap-1.5 ${controlsPositionClass}`}
        >
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            aria-label="Previous scene"
            className="w-9 h-9 rounded-full bg-[#14100F]/55 backdrop-blur-md border border-[#FAF6F0]/22 text-[#FFFFFF] hover:bg-[#14100F]/80 transition-colors flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause showcase reel' : 'Play showcase reel'}
            className="w-9 h-9 rounded-full bg-[#14100F]/55 backdrop-blur-md border border-[#FAF6F0]/22 text-[#FFFFFF] hover:bg-[#14100F]/80 transition-colors flex items-center justify-center cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            aria-label="Next scene"
            className="w-9 h-9 rounded-full bg-[#14100F]/55 backdrop-blur-md border border-[#FAF6F0]/22 text-[#FFFFFF] hover:bg-[#14100F]/80 transition-colors flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
